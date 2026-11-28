#!/usr/bin/env node
/**
 * Isolated staging smoke test for the Mesa do Mestre auth boundary.
 * Intentionally refuses any URL other than loopback.
 * Creates test users in the staging SQLite. NEVER run against production.
 */
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import path from "node:path";

const base = process.env.MDM_TEST_BASE_URL || "http://127.0.0.1:3100";
const parsed = new URL(base);
if (!["127.0.0.1", "localhost", "::1"].includes(parsed.hostname) || parsed.protocol !== "http:") {
  throw new Error("Auth smoke test accepts loopback HTTP only.");
}
if (process.env.NODE_ENV === "production") throw new Error("Do not run smoke tests in production environment.");
const generated = randomBytes(7).toString("hex");
const unique = (name) => `v6-${name}-${generated}@invalid.example`;
const strongPassword = randomBytes(24).toString("base64url");

class Client {
  constructor() { this.cookies = new Map(); }
  async request(endpoint, opts={}) {
    const headers = new Headers(opts.headers);
    if (!headers.has("Origin")) headers.set("Origin", base);
    if (this.cookies.size) headers.set("Cookie", [...this.cookies].map(([k,v])=>`${k}=${v}`).join("; "));
    const res = await fetch(base+endpoint,{...opts,headers,redirect:"manual"});
    for(const raw of res.headers.getSetCookie()){
      const match=raw.match(/^([^=;]+)=([^;]*)/);
      if(match) this.cookies.set(match[1],match[2]);
    }
    return res;
  }
  async register(email,preference){
    return this.request("/api/auth/register",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:"Conta de Teste",email,password:strongPassword,preference})});
  }
  async signIn(email, suppliedPassword = strongPassword){
    const csrf=await this.request("/api/auth/csrf");
    assert.equal(csrf.status,200);
    const token=(await csrf.json()).csrfToken;
    const form=new URLSearchParams({csrfToken:token,email,password:suppliedPassword,callbackUrl:base+"/",json:"true"});
    return this.request("/api/auth/callback/credentials",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:form});
  }
}

const baseUrl = new URL(base);
assert.equal(baseUrl.origin, "http://127.0.0.1:3163");
const master = new Client(), player = new Client(), outsider = new Client();
for (const [client, label] of [[master,"master"],[player,"player"],[outsider,"outsider"]]) {
  const email = unique(label);
  assert.equal((await client.register(email, label === "player" ? "player" : "gm")).status, 201);
  await client.signIn(email);
}
const post = (client, url, body) => client.request(url, {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(body)});
const root = "/api/campaigns";
const created = await post(master, root, {name:"Campanha de teste"});
assert.equal(created.status,201);
const {campaign} = await created.json();
const endpoint = root + "/" + campaign.id;
assert.equal((await outsider.request(endpoint)).status,404);
const invite = await post(master, endpoint, {action:"invite"});
assert.equal(invite.status,201);
const {token} = await invite.json();
assert.equal((await post(player, root + "/join", {action:"accept",token})).status,200);
assert.equal((await post(outsider, root + "/join", {action:"accept",token})).status,404);
const resource = {action:"resource",id:"pv",name:"PV",value:6,max:10};
assert.equal((await post(player, endpoint, resource)).status,404);
const abort = new AbortController();
try {
  const live = await player.request(endpoint, {headers:{Accept:"text/event-stream"},signal:abort.signal});
  assert.equal(live.status,200);
  const reader = live.body.getReader();
  const decoder = new TextDecoder();
  const read = async () => decoder.decode((await reader.read()).value);
  assert.match(await read(), /"resources":\[\]/);
  assert.equal((await post(master, endpoint, resource)).status,200);
  assert.match(await read(), /"value":6/);
  const state = await (await master.request(endpoint)).json();
  assert.equal((await post(master, endpoint, {action:"revoke",playerId:state.players[0].id})).status,200);
  assert.match(await read(), /event: revoked/);
  assert.equal((await player.request(endpoint)).status,404);
} finally { abort.abort(); }
console.log("PASS: convite único, isolamento, recurso ao vivo e revogação");
