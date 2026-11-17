import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync} from 'node:fs';
import {assertCommandCenterApplicationShell} from '@dev-mainsequence/command-center-sdk/navigation/testing';
import {assertCommandCenterPageLayout,COMMAND_CENTER_LAYOUT_VIEWPORTS} from '@dev-mainsequence/command-center-sdk/layout/testing';
const {chromium}=createRequire(import.meta.url)('playwright');
const fixture=JSON.parse(readFileSync(process.env.SALES_BROWSER_FIXTURE,'utf8'));
const owned=[];
const browser=await chromium.launch({headless:true,executablePath:'/opt/google/chrome/chrome'});
const context=await browser.newContext({viewport:{width:1280,height:900}});
const page=await context.newPage();
const origin='http://127.0.0.1:5175',errors=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('request',r=>{
  if(r.method()==='POST'&&r.url().endsWith('/api/sales/v1/orders/')) {
    owned.push(r.postDataJSON().request_uid);
    writeFileSync(process.env.SALES_BROWSER_OWNED,JSON.stringify(owned));
  }
});
async function choose(label,name) {
  await page.getByRole('button',{name:label,exact:true}).click();
  await page.getByRole('option',{name,exact:false}).click();
}
async function action(name,state) {
  await page.getByRole('button',{name,exact:true}).click();
  const response=page.waitForResponse(r=>/\/api\/sales\/v1\/orders\/[^/]+\/[^/]+\/$/.test(r.url())&&r.request().method()==='POST');
  await page.getByRole('button',{name:'Continue',exact:true}).click();
  const result=await response;assert.equal(result.status(),200,await result.text());
  const row=await result.json();assert.equal(row.state,state);
  await page.getByRole('dialog').waitFor({state:'hidden'});
  return row;
}
try {
  let crmRequests=0;
  await page.route('**/api/crm/**',route=>{crmRequests++;return route.abort();});
  await page.goto(origin+'/sales/orders');
  await page.getByRole('heading',{name:'Quotations and orders',exact:true}).waitFor();
  await assertCommandCenterApplicationShell(page,{navigationDepth:2,phase:'ready'});
  await page.getByRole('link',{name:'Catalog',exact:true}).click();
  assert.equal(new URL(page.url()).pathname,'/sales/orders');
  await page.getByRole('link',{name:'Sales',exact:true}).click();
  await page.getByRole('button',{name:'New quotation',exact:true}).click();
  await page.getByRole('textbox',{name:'Reference',exact:true}).fill(fixture.payload.name);
  await choose('Customer',fixture.customer_name);
  await choose('Operating company',fixture.company_name);
  await choose('Currency',fixture.currency_name);
  await page.getByRole('button',{name:'Add line',exact:true}).click();
  await choose('Item 1',fixture.item_name);
  await page.getByRole('textbox',{name:'Quantity 1',exact:true}).fill('3');
  await page.getByRole('textbox',{name:'Unit price 1',exact:true}).fill('12.50');
  await page.getByRole('textbox',{name:'Discount (%) 1',exact:true}).fill('10');
  await page.getByRole('link',{name:'Documentation',exact:true}).click();
  await page.getByRole('button',{name:'Cancel',exact:true}).click();
  const created=page.waitForResponse(r=>r.url().endsWith('/api/sales/v1/orders/')&&r.request().method()==='POST');
  await page.getByRole('button',{name:'Save quotation',exact:true}).click();
  const response=await created;assert.equal(response.status(),201,await response.text());
  let row=await response.json();
  await page.waitForURL(`**/sales/orders/${row.uid}`);
  await page.getByRole('textbox',{name:'Reference',exact:true}).waitFor();
  assert.equal(row.net_total,fixture.expected_total);
  assert.equal(crmRequests,0);
  const concurrent=await context.request.put(`${origin}/api/sales/v1/orders/${row.uid}/`,{data:{...fixture.payload,notes:'Concurrent terms',expected_version:row.version}});
  assert.equal(concurrent.status(),200,await concurrent.text());
  await page.getByRole('textbox',{name:'Terms and notes',exact:true}).fill('Stale terms');
  await page.getByRole('button',{name:'Save quotation',exact:true}).click();
  await page.getByRole('button',{name:'Reload saved quotation',exact:true}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Save quotation',exact:true}).isDisabled(),true);
  await page.getByRole('button',{name:'Reload saved quotation',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('textarea')?.value==='Concurrent terms');
  row=await action('Mark quoted','quoted');
  assert.equal(await page.getByRole('textbox',{name:'Unit price 1',exact:true}).isDisabled(),true);
  row=await action('Return to draft','draft');
  row=await action('Confirm order','confirmed');
  assert.equal(await page.getByRole('textbox',{name:'Reference',exact:true}).isDisabled(),true);
  assert.equal(await page.getByRole('button',{name:'Save quotation',exact:true}).count(),0);
  for(const viewport of COMMAND_CENTER_LAYOUT_VIEWPORTS) {
    const ctx=await browser.newContext({viewport:{width:viewport.width,height:viewport.height},hasTouch:viewport.pointer==='coarse',isMobile:viewport.pointer==='coarse'});
    const responsive=await ctx.newPage();
    await responsive.goto(`${origin}/sales/orders/${row.uid}`);
    await responsive.getByRole('textbox',{name:'Reference',exact:true}).waitFor();
    for(const mode of ['light','dark']) {
      await responsive.evaluate(async({mode,path})=>(await import(path)).applyBaseTestTheme(mode),{mode,path:'/@fs/'+process.cwd()+'/tests/erp/base/support/theme.ts'});
      await assertCommandCenterPageLayout(responsive,{viewports:[viewport]});
    }
    await responsive.screenshot({path:`/tmp/sales-${viewport.width}.png`,fullPage:true});
    await ctx.close();
  }
  await action('Cancel order','cancelled');
  await action('Return to draft','draft');
  await page.getByRole('textbox',{name:'Terms and notes',exact:true}).fill('Unsaved terms');
  await page.getByRole('button',{name:'Back to list',exact:true}).click();
  await page.getByRole('button',{name:'Discard and leave',exact:true}).click();
  await page.getByRole('heading',{name:'Quotations and orders',exact:true}).waitFor();
  // Commit the real creation, then lose its response. The UI must reconcile,
  // not repeat the mutation or invent a successful result.
  await page.getByRole('button',{name:'New quotation',exact:true}).click();
  await page.getByRole('textbox',{name:'Reference',exact:true}).fill(fixture.payload.name+'-UNCERTAIN');
  await choose('Customer',fixture.customer_name);
  await choose('Operating company',fixture.company_name);
  await choose('Currency',fixture.currency_name);
  let committedUid;
  await page.route('**/api/sales/v1/orders/',async route=>{
    if(route.request().method()!=='POST')return route.continue();
    const saved=await route.fetch({maxRetries:0});
    assert.equal(saved.status(),201,await saved.text());
    committedUid=(await saved.json()).uid;
    await route.abort();
  });
  await page.getByRole('button',{name:'Save quotation',exact:true}).click();
  await page.getByRole('button',{name:'Check saved quotation',exact:true}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Save quotation',exact:true}).isDisabled(),true);
  await page.unroute('**/api/sales/v1/orders/');
  await page.getByRole('button',{name:'Check saved quotation',exact:true}).click();
  await page.waitForURL(`**/sales/orders/${committedUid}`);
  assert.equal(owned.length,2,'Exactly two intentional creations, with no mutation replay');
  assert.deepEqual(errors,[]);
  console.log('PASS: real Sales quotation creation, exact amounts, dirty guard, conflict/reload, quoted/reopen/confirm/cancel, immutable terms, uncertain creation reconciliation, CRM-independent startup and six viewports in both themes');
} finally {await browser.close();}
