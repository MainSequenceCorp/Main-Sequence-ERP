import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFileSync} from "node:fs";
import {createServer} from "vite";
import react from "@vitejs/plugin-react";

const { chromium } = createRequire(import.meta.url)("playwright");
const fixture = JSON.parse(readFileSync(process.env.ACCOUNTING_TEST_FIXTURE,"utf8"));
const target=process.env.ACCOUNTING_TEST_API;
assert.equal(target,"http://127.0.0.1:39650");
const server=await createServer({configFile:false,envDir:false,publicDir:"assets/erp/crm/public",plugins:[react()],
  cacheDir:"node_modules/.vite-accounting-shell",optimizeDeps:{entries:["index.html"]},
  server:{host:"127.0.0.1",port:0,watch:null,hmr:false,proxy:{"/api/":{target,changeOrigin:true}},
    fs:{allow:["index.html","src","assets/erp/crm/public","node_modules"]}}});
let browser;
let page;
try {
  await server.listen();
  browser=await chromium.launch({executablePath:process.env.ERP_TEST_CHROME || "/opt/google/chrome/chrome"});
  page=await browser.newPage({viewport:{width:1280,height:940}});
  page.setDefaultTimeout(30000);
  const ready = await (await page.request.get(server.resolvedUrls.local[0] + "api/finance/v1/ready/")).json();
  assert.ok(ready.local && ready.data_source_uid === fixture.source && ready.contracts.includes("finance.accounting@v1"));
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  page.on("response",response=>{
    if(response.status()>=400) errors.push([response.status(),new URL(response.url()).pathname.split("/").at(-2)]);
  });
  const button = name => page.getByRole("button",{name,exact:true});
  const visible = text => page.getByText(text,{exact:true}).first().waitFor();
  const open = async path => {
    await page.goto(new URL(path, server.resolvedUrls.local[0]).toString());
  };
  const path = area => "/finance/accounting/"+area+"/"+fixture.company;
  const choose = async (label,pattern,index=0) => {
    await page.getByLabel(label,{exact:true}).nth(index).click();
    await page.getByRole("option",{name:pattern}).click();
  };
  try {
    await open(path("accounts"));
    await button("New account").click();
    await page.getByPlaceholder("e.g. 0042").fill("0042");
    await page.getByPlaceholder("e.g. Equipment").fill("Lab equipment");
    await button("Save account").click();
    await visible("0042 · Lab equipment");
    await page.reload();
    await visible("0042 · Lab equipment");
    console.log("Verified account creation and reload");
    await open("/finance/invoices/"+fixture.bill);
    await button("Review accounting").click();
    await choose("Line account",/0042 · Lab equipment/);
    await page.getByPlaceholder("e.g. 18.25").fill("15.00");
    await button("Save assignments").click();
    await button("Preview journal").click();
    await visible("105.00");
    await visible("15.00");
    await visible("120.00");
    await button("Confirm posting").click();
    await visible("Posted by");
    await page.reload();
    await visible("105.00");
    await page.getByRole("button",{name:/^Open F-/}).click();
    await button("View journal entries").waitFor();
    console.log("Verified real bill assignment, split, preview, post and source link");
    await open(path("journals"));
    await button("New journal entry").click();
    await page.getByPlaceholder("e.g. December accrual").fill("Temporary accrual");
    await choose("Account",/EXPENSE · Purchases/);
    await choose("Account",/^PAYABLE · Supplier/,1);
    await page.getByPlaceholder("e.g. 125.50").fill("37.25");
    await page.getByPlaceholder("e.g. -125.50").fill("-37.25");
    await button("Preview journal").click();
    await button("Confirm posting").click();
    await button("Reverse entry").click();
    await page.getByPlaceholder("e.g. Duplicate accrual").fill("Correction");
    await button("Preview journal").click();
    await button("Confirm posting").click();
    await button("Original · Temporary accrual").waitFor();
    await page.reload();
    await button("Original · Temporary accrual").click();
    await button("View reversal · Temporary accrual").waitFor();
    console.log("Verified manual entry and linked reversal after reload");
    await page.setViewportSize({width:375,height:812});
    await open(path("trial"));
    await button("0042 · Lab equipment").click();
    await page.getByRole("button",{name:/^F-/}).first().click();
    await visible("105.00");
    await open(path("payables"));
    await visible("120.00");
    await open(path("exceptions"));
    await visible("No integrity issues were reported.");
    assert.deepEqual(errors,[]);
    console.log("Verified phone trial balance, ledger drill-down, aging and integrity");
  } catch (error) {
    console.error(errors, await page.getByRole("alert").allTextContents());
    throw error;
  }
} finally {
  await browser?.close();
  await server.close();
}
