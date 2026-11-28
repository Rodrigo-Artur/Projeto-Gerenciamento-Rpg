import {readFileSync} from "node:fs";
const master={cookies:JSON.parse(readFileSync("qa-cookies.json","utf8"))};
const base="http://127.0.0.1:3161";
const { chromium } = await import("/home/mooniserver/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs");
const browser = await chromium.launch();
try {
  const context = await browser.newContext({viewport:{width:1440,height:1000}});
  await context.addCookies([...master.cookies].filter(([,value])=>value).map(([name,value])=>({name,value,url:base})));
  const page = await context.newPage();
  await page.goto(base);
  await page.getByRole("button",{name:"Sessões",exact:true}).first().click({timeout:10000});
  await page.getByRole("button",{name:"Quadro de sessões"}).press("Enter");
  await page.getByText(/Quadro de consulta/).waitFor();
  await page.screenshot({path:"kanban-leitura.png"});
  await page.getByRole("button",{name:"Edição",exact:true}).click();
  await page.getByRole("button",{name:"Preparar sessão"}).click();
  const board = page.getByRole("button",{name:"Quadro de sessões"});
  if (await board.count()) await board.click();
  await page.getByText(/Arraste os cartões/).waitFor();
  await page.screenshot({path:"kanban-edicao.png"});
  console.log(await page.getByRole("button").allTextContents());
} finally { await browser.close(); }
