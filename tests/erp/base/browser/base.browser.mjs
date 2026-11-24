import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const {chromium} = createRequire(import.meta.url)('playwright');
import { assertCommandCenterApplicationShell } from '@dev-mainsequence/command-center-sdk/navigation/testing';
import { assertCommandCenterPageLayout, COMMAND_CENTER_LAYOUT_VIEWPORTS } from '@dev-mainsequence/command-center-sdk/layout/testing';
const origin=process.env.BASE_TEST_ORIGIN ?? 'http://127.0.0.1:5175';
const browser=await chromium.launch({headless:true,executablePath:process.env.BASE_TEST_CHROME || '/opt/google/chrome/chrome'});
const errors=[];
let fixtureUid;
const context=await browser.newContext({viewport:{width:1280,height:800}});
const page=await context.newPage();
page.on('pageerror',error=>errors.push(error.message));
try {
  // Hold only readiness to prove no application navigation is mounted before it.
  let releaseReadiness;
  const readinessGate=new Promise(resolve=>{releaseReadiness=resolve;});
  await page.route('**/api/base/v1/ready/',async route=>{await readinessGate;await route.continue();});
  await page.goto(`${origin}/directory/people`);
  await page.getByText('Opening ERP',{exact:true}).waitFor();
  await assertCommandCenterApplicationShell(page,{navigationDepth:2,phase:'startup'});
  releaseReadiness();
  await page.getByRole('button',{name:'New person',exact:true}).waitFor();
  await page.unroute('**/api/base/v1/ready/');
  await assertCommandCenterApplicationShell(page,{navigationDepth:2,phase:'ready'});
  // Failure of readiness removes navigation; retry then uses the real API.
  await page.route('**/api/base/v1/ready/',route=>route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:{message:'Local readiness temporarily unavailable'}})}));
  await page.reload();
  await page.getByRole('button',{name:'Retry',exact:true}).waitFor();
  await assertCommandCenterApplicationShell(page,{navigationDepth:2,phase:'startup'});
  await page.unroute('**/api/base/v1/ready/');
  await page.getByRole('button',{name:'Retry',exact:true}).click();
  await page.getByRole('button',{name:'New person',exact:true}).waitFor();
  const fixtureName=`Browser test person ${crypto.randomUUID().slice(0,8)}`;
  await page.getByRole('button',{name:'New person',exact:true}).click();
  await page.getByRole('textbox',{name:/^Name/}).fill(fixtureName);
  await page.getByRole('textbox',{name:'Emails',exact:true}).fill('local-base@example.com\nsecond@example.com');
  const saved=page.waitForResponse(response=>response.url().endsWith('/parties/')&&response.request().method()==='POST')
    .then(async response=>{
      assert.equal(response.status(),201,await response.text());
      const row=await response.json();
      fixtureUid=row.uid;
      return row;
    });
  let row;
  try {
    [row]=await Promise.all([saved,page.getByRole('button',{name:'Save record',exact:true}).click()]);
  } catch (error) {
    await saved.catch(()=>{});
    throw error;
  }
  assert.equal(row.kind,'person');
  assert.equal(row.emails.length,2);
  await page.getByRole('searchbox').fill(fixtureName);
  await page.getByText(fixtureName,{exact:true}).click();
  await page.getByRole('textbox',{name:/^Name/}).waitFor();
  await page.getByRole('textbox',{name:/^Name/}).fill(fixtureName+' edited');
  await page.getByRole('button',{name:'Save record',exact:true}).click();
  await page.getByRole('searchbox').fill(fixtureName);
  await page.getByText(fixtureName+' edited',{exact:true}).click();
  await page.getByRole('textbox',{name:/^Name/}).waitFor();
  const concurrent=await context.request.put(`${origin}/api/base/v1/parties/${fixtureUid}/`,{data:{name:fixtureName+' concurrent',kind:'person',emails:[],phones:[],expected_version:2}});
  assert.equal(concurrent.status(),200,await concurrent.text());
  await page.getByRole('button',{name:'Save record',exact:true}).click();
  await page.getByRole('alert').filter({hasText:'changed'}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Save record',exact:true}).isDisabled(),true);
  await page.getByRole('button',{name:'Reload saved record',exact:true}).click();
  await page.waitForFunction(name=>document.querySelector('input')?.value===name,fixtureName+' concurrent');
  await page.getByRole('button',{name:'Archive record',exact:true}).click();
  await page.getByRole('button',{name:'Restore record',exact:true}).waitFor();
  await page.getByRole('button',{name:'Restore record',exact:true}).click();
  await page.getByRole('button',{name:'Archive record',exact:true}).waitFor();
  for (const theme of ['light','dark']) {
    await page.evaluate(async ({mode, modulePath})=>{const helper=await import(modulePath);helper.applyBaseTestTheme(mode);}, {mode:theme,modulePath:'/@fs/'+process.cwd()+'/tests/erp/base/support/theme.ts'});
    await assertCommandCenterPageLayout(page,{viewports:[{width:1280,height:800,pointer:"fine"}]});
  }
  await page.getByRole('textbox',{name:/^Name/}).scrollIntoViewIfNeeded();
  await page.screenshot({path:'/tmp/erp-base-verified-desktop.png',fullPage:true});
  for (const viewport of COMMAND_CENTER_LAYOUT_VIEWPORTS) {
    const mobile=await browser.newContext({viewport:{width:viewport.width,height:viewport.height},hasTouch:viewport.pointer==='coarse',isMobile:viewport.pointer==='coarse'});
    const small=await mobile.newPage();await small.goto(`${origin}/directory/people/${fixtureUid}`);
    await small.getByRole("textbox",{name:/^Name/}).waitFor();
    for(const theme of ['light','dark']) { await small.evaluate(async ({mode,modulePath})=>{const helper=await import(modulePath);helper.applyBaseTestTheme(mode);},{mode:theme,modulePath:'/@fs/'+process.cwd()+'/tests/erp/base/support/theme.ts'}); await assertCommandCenterPageLayout(small,{viewports:[viewport]}); }
    await small.goto(`${origin}/directory/countries`);
    await small.getByRole('button',{name:'New record',exact:true}).waitFor();
    await small.getByText('Austria',{exact:true}).waitFor();
    await assertCommandCenterApplicationShell(small,{navigationDepth:2,phase:'ready'});
    await assertCommandCenterPageLayout(small,{viewports:[viewport]});
    if(viewport.width===375) await small.screenshot({path:'/tmp/erp-base-verified-mobile.png',fullPage:true});
    await mobile.close();
  }
  // Visit every actual resource screen, allowing its discovery/list requests to finish.
  const catalog=await context.request.get(`${origin}/api/base/v1/catalog/`).then(response=>response.json());
  for(const resource of catalog.resources){
    if(resource.key==='preferences'){
      const loaded=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/base/v1/preferences/' && response.request().method()==='GET');
      await page.goto(`${origin}/directory/preferences`);
      assert.equal((await loaded).status(),200);
      await page.waitForURL('**/user-preferences');
      await page.getByRole('heading',{name:'User Preferences',exact:true}).waitFor();
      await page.getByRole('form',{name:'Language and time zone',exact:true}).waitFor();
      continue;
    }
    const loaded=page.waitForResponse(response=>response.url().includes(`/api/base/v1/${resource.key}/?page_index=`));
    await page.goto(`${origin}/directory/${resource.key==='parties'?'people':resource.key}`);
    assert.equal((await loaded).status(),200);
    await page.getByRole('button',{name:'Help',exact:true}).waitFor();
    await page.getByRole('searchbox').waitFor();
  }
  assert.deepEqual(errors,[]);
  console.log('PASS: local Base startup, create/edit, stale conflict, reload, archive/restore, all resources, SDK layout and six viewports');
}finally{
  try {
    if(fixtureUid){
      const path=`${origin}/api/base/v1/parties/${fixtureUid}/`;
      const current=await context.request.get(path);
      assert.equal(current.status(),200,await current.text());
      const row=await current.json();
      if(!row.archived_at){
        const archived=await context.request.post(path+'archive/',{data:{expected_version:row.version}});
        assert.equal(archived.status(),200,await archived.text());
      }
      console.log('Archived local browser fixture:',fixtureUid);
    }
  } finally {
    await browser.close();
  }
}
