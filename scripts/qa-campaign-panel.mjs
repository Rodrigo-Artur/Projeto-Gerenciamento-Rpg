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

const browserApi = await import("/home/mooniserver/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs");
const master = new Client();
const email = unique("browser");
assert.equal((await master.register(email,"gm")).status,201);
await master.signIn(email);
const browser = await browserApi.chromium.launch();
try {
  const context = await browser.newContext();
  await context.addCookies([...master.cookies].filter(([,value])=>value).map(([name,value])=>({name,value,url:base})));
  const page = await context.newPage();
  await page.goto(base+"/campaigns");
  await page.getByLabel("Nome da campanha").fill("Mesa QA");
  await page.getByRole("button",{name:"Criar campanha"}).click();
  await page.getByRole("heading",{name:"Mesa QA"}).waitFor();
  await page.getByLabel("Recurso",{exact:true}).fill("PV");
  await page.getByLabel("Atual",{exact:true}).fill("6");
  await page.getByLabel("Máximo",{exact:true}).fill("10");
  await page.getByRole("button",{name:"Adicionar recurso"}).click();
  await page.getByRole("meter",{name:"PV"}).waitFor();
  await page.getByRole("button",{name:"Gerar convite"}).click();
  await page.getByLabel(/Código de uso único/).waitFor();
  console.log("PASS: painel Chromium, criação, medidor e convite");
} finally { await browser.close(); }
