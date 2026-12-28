import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import { createHash } from 'node:crypto';
import { basename } from 'node:path';
import {readFileSync,writeFileSync} from 'node:fs';
import {assertCommandCenterApplicationShell} from '@dev-mainsequence/command-center-sdk/navigation/testing';
import {assertCommandCenterPageLayout,COMMAND_CENTER_LAYOUT_VIEWPORTS} from '@dev-mainsequence/command-center-sdk/layout/testing';
const {chromium}=createRequire(import.meta.url)('playwright');
const fixture=JSON.parse(readFileSync(process.env.FINANCE_BROWSER_FIXTURE,'utf8'));
const owned=[],errors=[],origin=process.env.FINANCE_BROWSER_ORIGIN??'http://127.0.0.1:5175';
const browser=await chromium.launch({headless:true,executablePath:'/opt/google/chrome/chrome'});
const context=await browser.newContext({viewport:{width:1280,height:900}}),page=await context.newPage();
page.on('pageerror',error=>errors.push(error.message));
page.on('request',request=>{
 if(request.method()==='POST'&&/\/api\/finance\/v1\/(invoices\/(from-sales\/)?|payments\/)$/.test(request.url())){
  owned.push([request.url().includes('/payments/')?'payments':'invoices',request.postDataJSON().request_uid]);
  writeFileSync(process.env.FINANCE_BROWSER_OWNED,JSON.stringify(owned));
 }
});
async function choose(label,name){await page.getByRole('button',{name:label,exact:true}).click();await page.getByRole('option',{name,exact:false}).click();}
async function common(name){
 await page.getByRole('textbox',{name:'Reference',exact:true}).fill(name);
 await choose('Customer / vendor',fixture.party_name);await choose('Operating company',fixture.company_name);await choose('Currency',fixture.currency_name);
}
async function save(resource,suffix=''){
 const waiting=page.waitForResponse(r=>r.url().endsWith(`/api/finance/v1/${resource}/${suffix}`)&&r.request().method()==='POST');
 await page.getByRole('button',{name:'Save record',exact:true}).click();
 const response=await waiting;assert.equal(response.status(),201,await response.text());const row=await response.json();
 await page.waitForURL(`**/finance/${resource}/${row.uid}`);await page.getByRole('textbox',{name:'Reference',exact:true}).waitFor();return row;
}
async function action(button,endpoint,status=200){
 await page.getByRole('button',{name:button,exact:true}).click();
 const waiting=page.waitForResponse(r=>r.url().endsWith(endpoint)&&r.request().method()==='POST');
 await page.getByRole('button',{name:button === 'Post invoice manually' ? 'Post invoice' : 'Continue',exact:true}).click();
 const response=await waiting;assert.equal(response.status(),status,await response.text());const result=await response.json();
 await page.getByRole('dialog').waitFor({state:'hidden'});return result;
}
function reversalLabel(allocation,currency){
 return `Reverse allocation of ${allocation.amount} ${currency} between ${allocation.payment_reference} and ${allocation.invoice_reference}`;
}
try {
 let otherCalls=0;
 await page.route(/\/api\/(crm|sales|catalog)\//,route=>{otherCalls++;return route.abort();});
 await page.goto(origin+'/finance/invoices');await page.getByRole('heading',{name:'Invoices and bills',exact:true}).waitFor();
 await assertCommandCenterApplicationShell(page,{navigationDepth:2,phase:'ready'});
 await page.getByRole('link',{name:'Sales',exact:true}).click();assert.equal(new URL(page.url()).pathname,'/finance/invoices');
 await page.getByRole('link',{name:'Finance',exact:true}).click();
 await page.getByRole('button',{name:'New invoice or bill',exact:true}).click();
 const invoiceName='INV-'+crypto.randomUUID().slice(0,8).toUpperCase();await common(invoiceName);
 await page.getByRole('button',{name:'Add line',exact:true}).click();
 await page.getByRole('textbox',{name:'Description 1',exact:true}).fill('Browser consulting');
 await page.getByRole('textbox',{name:'Quantity 1',exact:true}).fill('2');
 await page.getByRole('textbox',{name:'Unit price 1',exact:true}).fill('50');
 await page.getByRole('textbox',{name:'Tax (%) 1',exact:true}).fill('20');
 await page.getByRole('link',{name:'Documentation',exact:true}).click();await page.getByRole('button',{name:'Cancel',exact:true}).click();
 let invoice=await save('invoices');assert.equal(invoice.total,'120.00');
 const concurrent=await context.request.put(`${origin}/api/finance/v1/invoices/${invoice.uid}/`,{data:{...fixture.payload,name:invoice.name,notes:'Concurrent financial terms',due_date:fixture.payload.document_date,lines:[{description:'Browser consulting',quantity:'2',unit_price:'50',tax_rate:'20'}],expected_version:invoice.version}});
 assert.equal(concurrent.status(),200,await concurrent.text());
 await page.getByRole('textbox',{name:'Notes',exact:true}).fill('Stale financial edit');await page.getByRole('button',{name:'Save record',exact:true}).click();
 await page.getByRole('button',{name:'Reload saved record',exact:true}).click();await page.waitForFunction(()=>document.querySelector('textarea')?.value==='Concurrent financial terms');
 invoice=await action('Post invoice manually',`/invoices/${invoice.uid}/post/`);assert.equal(invoice.state,'posted');const savedTerms = page.getByRole('region', {name:'Saved financial terms'});
 await savedTerms.getByRole('table', {name:/Invoice lines/}).waitFor();
 assert.equal(await savedTerms.getByRole('textbox').count(),0);
 assert.ok((await savedTerms.innerText()).includes('Unit price 50'));
 assert.equal(await page.getByRole('button',{name:'Save record'}).count(),0);
 await page.getByRole('link',{name:'Payments',exact:true}).click();await page.getByRole('button',{name:'Record payment',exact:true}).click();
 await common('PAY-'+crypto.randomUUID().slice(0,8).toUpperCase());await page.getByRole('textbox',{name:'Amount',exact:true}).fill('120');await page.getByRole('textbox',{name:'External reference',exact:true}).fill('Local observed payment');
 let payment=await save('payments');payment=await action('Post record',`/payments/${payment.uid}/post/`);
 const allocations=[];
 for(const amount of ['40','80']){
  await choose('Invoice or bill',invoiceName);await page.getByRole('textbox',{name:'Allocation amount',exact:true}).fill(amount);
  const result=await action('Allocate payment','/allocations/',201);allocations.push(result.allocation_uid);payment=result.payment;invoice=result.invoice;
 }
 assert.equal(invoice.payment_status,'paid');assert.equal(payment.remaining,'0.00');
 for(const uid of allocations){
  const allocation=payment.allocations.find(row=>row.uid===uid);
  const result=await action(reversalLabel(allocation,payment.currency_code),`/allocations/${uid}/reverse/`);invoice=result.invoice;payment=result.payment;
 }
 assert.equal(invoice.remaining,'120.00');assert.equal(payment.remaining,'120.00');
 await page.getByRole('button',{name:'Open '+invoiceName,exact:true}).first().click();await savedTerms.waitFor();
 for(const viewport of COMMAND_CENTER_LAYOUT_VIEWPORTS){
  const ctx=await browser.newContext({viewport:{width:viewport.width,height:viewport.height},hasTouch:viewport.pointer==='coarse',isMobile:viewport.pointer==='coarse'}),responsive=await ctx.newPage();
  await responsive.goto(`${origin}/finance/invoices/${invoice.uid}`);await responsive.getByRole('region',{name:'Saved financial terms'}).waitFor();
  for(const mode of ['light','dark']){await responsive.evaluate(async({mode,path})=>(await import(path)).applyBaseTestTheme(mode),{mode,path:'/@fs/'+process.cwd()+'/tests/erp/base/support/theme.ts'});await assertCommandCenterPageLayout(responsive,{viewports:[viewport]});}
  await responsive.screenshot({path:`/tmp/finance-${viewport.width}.png`,fullPage:true});await ctx.close();
 }
 await page.getByRole('button',{name:'Void invoice',exact:true}).click();await page.getByRole('textbox',{name:'Reason',exact:true}).fill('Fixture reversal after allocation test');
 const voidResponse=page.waitForResponse(r=>r.url().endsWith(`/invoices/${invoice.uid}/void/`)&&r.request().method()==='POST');await page.getByRole('button',{name:'Continue',exact:true}).click();
 const reversed=await (await voidResponse).json();assert.equal(reversed.state,'void');assert.equal(Number(reversed.remaining),0);
 await page.getByRole('dialog').waitFor({state:'hidden'});
 await page.getByRole('button',{name:'Back to list',exact:true}).click();await page.getByRole('button',{name:'Invoice Sales order',exact:true}).click();
 await page.getByRole('textbox',{name:'Reference',exact:true}).fill('SO-INV-'+crypto.randomUUID().slice(0,8).toUpperCase());await choose('Sales order',fixture.order.name);
 await page.getByRole('textbox',{name:'Tax (%)',exact:true}).fill('20');
 const linked=await save('invoices','from-sales/');assert.equal(linked.source_order_uid,fixture.order.uid);assert.equal(linked.net_total,fixture.order.net_total);
 assert.equal(await page.getByRole('textbox',{name:'Quantity 1',exact:true}).isDisabled(),true);
 assert.equal(await page.getByRole('textbox',{name:'Tax (%) 1',exact:true}).isDisabled(),false);
 const historyPath=`/payments/${fixture.history.payment_uid}`;
 const historyPayment=page.waitForResponse(response=>new URL(response.url()).pathname===`/api/finance/v1${historyPath}/`);
 await page.goto(`${origin}/finance${historyPath}`);
 const historyPage=page.waitForResponse(response=>new URL(response.url()).pathname.endsWith(`/payments/${fixture.history.payment_uid}/allocations/`));
 await page.getByRole('button',{name:'Next allocations',exact:true}).click();
 await page.getByText('Allocation history page 2',{exact:true}).waitFor();
 const {items}=await (await historyPage).json();
 const {currency_code:historyCurrency}=await (await historyPayment).json();
 const historyAllocation=items.find(row=>row.uid===fixture.history.allocation_uid);
 const older=await action(reversalLabel(historyAllocation,historyCurrency),`/allocations/${fixture.history.allocation_uid}/reverse/`);
 assert.equal(older.payment.remaining,'120.00');
 // Commit a real creation but drop the response, then reconcile by the original UUID.
 await page.goto(origin+'/finance/payments/new');await common('UNCERTAIN-'+crypto.randomUUID().slice(0,8).toUpperCase());
 await page.getByRole('textbox',{name:'Amount',exact:true}).fill('12');
 let attempts=0,committed;
 await page.route('**/api/finance/v1/payments/',async route=>{
  if(route.request().method()!=='POST')return route.continue();
  attempts++;const response=await route.fetch();assert.equal(response.status(),201);committed=await response.json();await route.abort('failed');
 });
 await page.getByRole('button',{name:'Save record',exact:true}).click();
 await page.getByRole('button',{name:'Check saved record',exact:true}).click();
 await page.waitForURL(`**/finance/payments/${committed.uid}`);
 assert.equal(attempts,1);await page.unroute('**/api/finance/v1/payments/');
 for (const [index, original] of fixture.originals.entries()) {
  await page.goto(origin+'/finance/invoices/new');
  await common('FILE-'+crypto.randomUUID().slice(0,8).toUpperCase());
  await choose('Kind', 'Vendor bill');
  const dueDate = page.getByLabel('Due date', {exact:true});
  assert.equal(await dueDate.inputValue(), '');
  assert.equal(await dueDate.getAttribute('required'), null);
  const bill = await save('invoices');
  assert.equal(bill.due_date, null);
  let mobile;
  const originalPage = index === 0 ? page : await (mobile = await browser.newContext({
   viewport:{width:360,height:760},hasTouch:true,isMobile:true,
  })).newPage();
  try {
   if (mobile) await originalPage.goto(origin+'/finance/invoices/'+bill.uid);
   const filesPath = `/api/finance/v1/invoices/${bill.uid}/documents/`;
   const request = (method, path = filesPath) => originalPage.waitForResponse(response =>
    new URL(response.url()).pathname === path && response.request().method() === method
   );
   await originalPage.getByRole('button',{name:'Add document',exact:true}).click();
   const help = originalPage.getByRole('button',{name:'Help for Supporting document'});
   if (mobile) await help.tap(); else await help.hover();
   const tooltip = originalPage.getByRole('tooltip').filter({hasText:'Choose a PDF, PNG or JPEG'});
   await tooltip.waitFor();
   const input = originalPage.getByLabel(/^Supporting document/);
   assert.ok(await input.isEnabled());
   await originalPage.keyboard.press('Escape');
   await tooltip.waitFor({state:'hidden'});
   await input.setInputFiles(original);
   const attached = request('POST');
   await originalPage.getByRole('button',{name:'Upload document',exact:true}).click();
   const attachedResponse = await attached;
   assert.equal(attachedResponse.status(),201,await attachedResponse.text());
   const invoiceAfterUpload = await attachedResponse.json();
   assert.equal(invoiceAfterUpload.due_date, null);
   const digest = bytes => createHash('sha256').update(bytes).digest('hex');
   const sourceDigest = digest(readFileSync(original));
   const firstName = basename(original);
   const [firstDocument] = (await (await originalPage.request.get(origin + filesPath)).json()).items;
   assert.equal(firstDocument.sha256, sourceDigest);
   const download = originalPage.waitForEvent('download');
   await originalPage.getByRole('button',{name:`Download ${firstName}`,exact:true}).click();
   const downloaded = await download;
   assert.equal(downloaded.suggestedFilename(),firstName);
   assert.equal(digest(readFileSync(await downloaded.path())), sourceDigest);
   const extra = fixture.originals[1-index];
   await originalPage.getByRole('button',{name:'Add document',exact:true}).click();
   await input.setInputFiles(extra);
   const secondUpload = request('POST');
   await originalPage.getByRole('button',{name:'Upload document',exact:true}).click();
   assert.equal((await secondUpload).status(),201);
   await originalPage.getByRole('heading',{name:basename(extra),exact:true}).waitFor();
   await originalPage.getByRole('button',{name:`Replace ${firstName}`,exact:true}).click();
   const mediaType = firstName.endsWith('.pdf') ? 'application/pdf' : 'image/png';
   const corrected = 'Corrected ' + firstName;
   await originalPage.getByLabel(/^Replacement file/).setInputFiles({
    name:corrected, mimeType:mediaType, buffer:readFileSync(original),
   });
   const firstPath = filesPath + firstDocument.uid + '/';
   const replacement = request('PUT', firstPath);
   await originalPage.getByRole('button',{name:'Save replacement',exact:true}).click();
   assert.equal((await replacement).status(),200);
   await originalPage.getByRole('heading',{name:corrected,exact:true}).waitFor();
   await originalPage.getByRole('button',{name:`Remove ${corrected}`,exact:true}).click();
   const removal = request('DELETE', firstPath);
   await originalPage.getByRole('dialog',{name:'Remove supporting document?'}).getByRole('button',{name:'Remove document',exact:true}).click();
   const removed = await removal;
   assert.equal(removed.status(),200,await removed.text());
   assert.equal((await removed.json()).total,invoiceAfterUpload.total);
   await originalPage.getByRole('heading',{name:corrected,exact:true}).waitFor({state:'hidden'});
   assert.equal((await originalPage.request.get(origin+firstPath)).status(),404);
   assert.ok(await originalPage.getByRole('heading',{name:basename(extra),exact:true}).isVisible());
  } finally {
   await mobile?.close();
  }
 }
 assert.equal(otherCalls,0);assert.deepEqual(errors,[]);
 console.log('PASS: local Finance invoice/payment creation, posting, allocation and reversal, Sales invoice trace, supporting document add/download/replace/remove on desktop and phone, and responsive layout');
}finally{await browser.close();}
