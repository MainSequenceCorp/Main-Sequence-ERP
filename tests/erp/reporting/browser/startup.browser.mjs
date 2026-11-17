import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {assertCommandCenterApplicationShell} from '@dev-mainsequence/command-center-sdk/navigation/testing';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({headless:true,executablePath:'/opt/google/chrome/chrome'});
try {
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  let finish;
  const held=new Promise(resolve=>{finish=resolve;});
  await page.route('**/api/reporting/v1/ready/',async route=>{await held;await route.continue();});
  await page.goto('http://127.0.0.1:5175/reporting/definitions');
  await page.getByText('Opening Reporting and automation',{exact:true}).waitFor();
  assert.equal(await page.getByRole('link',{name:'CRM',exact:true}).count(),0,'First startup must not expose shell prematurely');
  finish();
  await page.getByRole('heading',{name:'Saved reports',exact:true}).waitFor();
  await page.unroute('**/api/reporting/v1/ready/');
  await assertCommandCenterApplicationShell(page,{navigationDepth:2,phase:'ready'});
  await page.route('**/api/reporting/v1/ready/',route=>route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:{code:'unavailable',message:'Reporting and automation test readiness unavailable'}})}));
  await page.reload();
  await page.getByText('Reporting and automation is unavailable',{exact:true}).waitFor();
  assert.equal(await page.getByRole('button',{name:'New report',exact:true}).count(),0);
  await page.unroute('**/api/reporting/v1/ready/');
  await page.getByRole('button',{name:'Retry',exact:true}).click();
  await page.getByRole('heading',{name:'Saved reports',exact:true}).waitFor();
  await assertCommandCenterApplicationShell(page,{navigationDepth:2,phase:'ready'});
  for(const [resource,label] of [['definitions','Saved reports'],['runs','Report runs'],['schedules','Schedules']]){
    await page.goto(`http://127.0.0.1:5175/reporting/${resource}`);
    await page.getByRole('heading',{name:label,exact:true}).waitFor();
    await page.getByRole('button',{name:'Help',exact:true}).click();
    await page.waitForURL(`**/docs/reporting/${resource}/`);
    await page.getByRole('heading',{name:label,level:1,exact:true}).waitFor();
    await page.getByRole('link',{name:'Back to application',exact:true}).click();
    await page.getByRole('link',{name:'CRM',exact:true}).waitFor();
  }
  console.log('PASS: held/failed Reporting and automation readiness keeps first startup gated; explicit Retry recovers against the real API; Reporting and automation feature Help link and return-to-application work');
} finally {await browser.close();}
