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

const a=new Client(), b=new Client(), guest=new Client();
assert.equal((await guest.request('/api/campaigns')).status,401);
for(const [client,label] of [[a,"a"],[b,"b"]]){
 const email=unique(label);
 assert.equal((await client.register(email,"gm")).status,201);
 await client.signIn(email);
}
const create=async (c,name)=>c.request('/api/campaigns',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name})});
const ra=await create(a,'Campanha A'), rb=await create(b,'Campanha B');
assert.equal(ra.status,201);
assert.equal(rb.status,201);
for(const [client,name] of [[a,'Campanha A'],[b,'Campanha B']]){
 const result=await client.request('/api/campaigns');
 assert.equal(result.status,200);
 assert.deepEqual((await result.json()).campaigns.map(x=>x.name),[name]);
 assert.equal((await client.request('/api/rulebook')).status,403);
}
console.log('PASS: criação, listagem isolada entre dois mestres e gate legado');
