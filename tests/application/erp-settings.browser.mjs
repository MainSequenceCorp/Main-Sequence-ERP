import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { assertCommandCenterApplicationShell } from '@dev-mainsequence/command-center-sdk/navigation/testing';
import { assertCommandCenterPageLayout } from '@dev-mainsequence/command-center-sdk/layout/testing';
const { chromium } = createRequire(import.meta.url)('playwright');
const origin = process.env.ERP_SETTINGS_TEST_ORIGIN ?? 'http://127.0.0.1:5176';
const browser = await chromium.launch({ headless: true, executablePath: process.env.BASE_TEST_CHROME ?? '/opt/google/chrome/chrome' });
const keys = ['base','crm','catalog','sales','finance','projects','people','collaboration','marketing','inventory','purchasing','manufacturing','commerce','reporting'];
const titles = {base:'Business Directory',crm:'CRM',catalog:'Catalog',sales:'Sales',finance:'Finance',projects:'Projects and services',people:'People',collaboration:'Collaboration',marketing:'Marketing',inventory:'Inventory',purchasing:'Purchasing',manufacturing:'Manufacturing',commerce:'Website and commerce',reporting:'Reporting and automation'};
try {
  for (const viewport of [{width:1280,height:800,pointer:'fine'}, {width:375,height:812,pointer:'coarse'}]) {
    const context = await browser.newContext({viewport,hasTouch:viewport.pointer==='coarse',isMobile:viewport.pointer==='coarse'});
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror',error=>errors.push(error.message));
    let hidden = [], preferenceVersion = 0, policyVersion = 1, active = ['catalog','reporting'];
    let localePreferences;
    const localeUid = 'b82d656c-feef-4874-bd2c-b2409758afa4';
    const french = {uid:'dccad890-4a67-4a68-ae64-c56730a13edf',display_name:'French'};
    let finishFailedSave;
    const firstModuleSave = new Promise(resolve => { finishFailedSave = resolve; });
    let attemptedModuleSave;
    const siteOrigin = "http://127.0.0.1:41008";
    const google = {
      key: "google-workspace", enabled: true, version: 1,
      installation_uid: "00000000-0000-4000-8000-000000000106",
      site: {origin: siteOrigin, release_uid: "00000000-0000-4000-8000-000000000101",
        revision_uid: "00000000-0000-4000-8000-000000000107"}, mcp: null, agent: null
    };
    const sourceRequests = [];
    let businessRequests = 0;
    const modules = () => keys.map(key=>({key,title:titles[key],provisioned:true,active:key==='base'||active.includes(key),can_access:key==='base'||active.includes(key),prerequisites:key==='sales'?['base','catalog']:[]}));
    let releaseBootstrap;
    const heldBootstrap = new Promise(resolve=>{releaseBootstrap=resolve;});
    let hold = true;
    await page.route(siteOrigin + "/", route => route.fulfill({
      contentType: "text/html", body: "<h1>Account settings fixture</h1>"
    }));
    await page.route('**/api/**',async route=>{
      const request=route.request(), path=new URL(request.url()).pathname;
      if (path.startsWith("/api/connector/") || path.startsWith("/api/crm/v1/intake/") || path === "/api/erp/v1/intake/crm/") {
        sourceRequests.push(path);
        return route.abort();
      }
      if (path === "/api/erp/v1/connector-catalog/") return route.fulfill({json:{can_manage:true, connectors:[google]}});
      if (path === "/api/erp/v1/integrations/") return route.fulfill({json:{policy_version:policyVersion,can_manage:true,integrations:[]}});
      const body=request.postDataJSON();
      if(path==='/api/erp/v1/bootstrap/') {
        if(hold) await heldBootstrap;
        return route.fulfill({json:{modules:modules(),preferences:{hidden_module_keys:hidden,version:preferenceVersion},policy_version:policyVersion,can_manage:true,organization_environment_uid:'00000000-0000-4000-8000-000000000104',current_user:{uid:'00000000-0000-4000-8000-000000000105'}}});
      }
      if(path==='/api/erp/v1/user-preferences/'&&request.method()==='GET') return route.fulfill({json:{hidden_module_keys:hidden,version:preferenceVersion}});
      if(path==='/api/erp/v1/user-preferences/'&&request.method()==='PUT') {
        assert.equal(body.expected_version,preferenceVersion);assert.ok(!body.hidden_module_keys.includes('base'));
        hidden=body.hidden_module_keys;preferenceVersion++;
        return route.fulfill({json:{hidden_module_keys:hidden,version:preferenceVersion}});
      }
      if(path==='/api/base/v1/preferences/'&&request.method()==='GET') {
        return route.fulfill({json:{items:localePreferences?[localePreferences]:[]}});
      }
      if(path==='/api/base/v1/languages/') return route.fulfill({json:{items:[french],pageInfo:{hasNextPage:false}}});
      if(path==='/api/base/v1/preferences/'&&request.method()==='POST') {
        assert.equal(localePreferences,undefined);
        assert.deepEqual(body,{language_uid:french.uid,timezone:'Europe/Vienna'});
        localePreferences = {uid:localeUid,version:1,name:'Preferences',...body};
        return route.fulfill({status:201,json:localePreferences});
      }
      if(path===`/api/base/v1/preferences/${localeUid}/`&&request.method()==='PUT') {
        assert.deepEqual(body,{language_uid:french.uid,timezone:'UTC',name:'Preferences',expected_version:1});
        localePreferences = {...localePreferences,timezone:body.timezone,version:2};
        return route.fulfill({json:localePreferences});
      }
      if(path==='/api/erp/v1/modules/preflight/') {
        const missing=body.active_module_keys.includes('sales')&&!body.active_module_keys.includes('catalog');
        return route.fulfill({json:{valid:!missing,active_module_keys:body.active_module_keys,required_module_keys:missing?['catalog']:[],blockers:missing?[{code:'missing_prerequisite',module_key:'catalog',related_module_keys:['sales']}]:[],affected_features:[{key:'order_to_invoice',title:'Order to invoice',required_modules:['sales','finance']}]}});
      }
      if(path==='/api/erp/v1/modules/'&&request.method()==='PUT') {
        assert.equal(body.expected_version,policyVersion);assert.match(body.request_uid,/^[0-9a-f-]{36}$/);assert.ok(!body.active_module_keys.includes('base'));
        if (!attemptedModuleSave) {
          attemptedModuleSave = body.request_uid;
          await firstModuleSave;
          return route.fulfill({status:503,json:{error:{message:'Module policy is temporarily unavailable.'}}});
        }
        assert.equal(body.request_uid, attemptedModuleSave);
        active=body.active_module_keys;policyVersion++;
        return route.fulfill({json:{modules:modules(),active_module_keys:active,policy_version:policyVersion}});
      }
      if(path==='/api/erp/v1/modules/') return route.fulfill({json:{modules:modules(),active_module_keys:active,policy_version:policyVersion}});
      businessRequests++;
      if(path==='/api/crm/v1/bootstrap/') return route.fulfill({json:{
        current_user:{uid:'local-browser-user'},
        modules:{},
        capabilities:['crm.read','crm.transfer.import','crm.create','crm.edit','crm.email.import'],
        readiness:{status:'ready'},
      }});
      if(path==='/api/reporting/v1/ready/') return route.fulfill({json:{capabilities:['reporting.read']}});
      if(path.startsWith('/api/reporting/v1/definitions/')) return route.fulfill({json:{items:[],pageInfo:{pageIndex:0,pageSize:25,totalItems:0,totalPages:0,hasPreviousPage:false,hasNextPage:false}}});
      return route.fulfill({status:503,json:{error:{message:'Unexpected business request in UI fixture'}}});
    });
    await page.goto(`${origin}/directory/preferences/new`);
    await assertCommandCenterApplicationShell(page,{navigationDepth:2,phase:'startup'});
    assert.equal(businessRequests,0);
    hold=false;releaseBootstrap();
    await page.getByRole('heading',{name:'User Preferences',exact:true}).waitFor();
    assert.equal(new URL(page.url()).pathname,'/user-preferences');
    await assertCommandCenterApplicationShell(page,{navigationDepth:2,phase:'ready'});
    const zone = page.getByRole('textbox',{name:'Time zone',exact:true});
    const language = page.getByRole('button',{name:'Language',exact:true});
    const saveLocale = page.getByRole('button',{name:'Save language and time zone',exact:true});
    await zone.waitFor();
    assert.equal(await zone.inputValue(),'UTC');
    await language.click();
    await page.getByRole('option',{name:'French',exact:true}).click();
    await zone.fill('Europe/Vienna');
    await saveLocale.click();
    await page.getByRole('status').filter({hasText:'Your language and time zone preferences have been saved.'}).waitFor();
    await page.reload();
    await zone.waitFor();
    assert.equal(await zone.inputValue(),'Europe/Vienna');
    await zone.fill('UTC');
    await saveLocale.click();
    await page.getByRole('status').filter({hasText:'Your language and time zone preferences have been saved.'}).waitFor();
    assert.equal(localePreferences.version,2);
    assert.equal(await page.getByRole('button',{name:/^(Hide|Show|Activate|Deactivate) Business Directory$/}).count(),0);
    await page.getByRole('button',{name:'Hide Reporting and automation',exact:true}).click();
    await page.getByRole('button',{name:'Save menu preferences',exact:true}).click();
    await page.getByText('Your menu preferences have been saved.',{exact:true}).waitFor();
    assert.equal(await page.getByRole('link',{name:'Reporting and automation',exact:true}).count(),0);
    assert.deepEqual(hidden,['reporting']);
    await page.reload();
    await page.getByRole('button',{name:'Show Reporting and automation',exact:true}).waitFor();
    assert.equal(await page.getByRole('link',{name:'Reporting and automation',exact:true}).count(),0);
    if(viewport.pointer==='coarse') await page.getByRole('button',{name:/open.*navigation/i}).click();
    await page.getByRole('link',{name:'Business Directory',exact:true}).waitFor();
    await page.getByRole('link',{name:'Settings',exact:true}).click();
    for(const label of ['Countries','Currencies','Shared defaults','Operating companies','Number sequences']) await page.getByRole('link',{name:label,exact:true}).waitFor();
    await page.getByRole('link',{name:'Modules',exact:true}).click();
    await page.getByRole('heading',{name:'Modules',exact:true}).waitFor();
    assert.equal(await page.getByRole('button',{name:/^(Activate|Deactivate) Business Directory$/}).count(),0);
    await page.getByRole('button',{name:'Deactivate Catalog',exact:true}).click();
    await page.getByRole('button',{name:'Activate Sales',exact:true}).click();
    await page.getByText('Pending activation',{exact:true}).waitFor();
    await page.getByText('Pending deactivation',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Undo activation for Sales',exact:true}).click();
    await page.getByRole('button',{name:'Activate Sales',exact:true}).click();
    await page.getByText('Unsaved changes',{exact:true}).waitFor();
    assert.equal(attemptedModuleSave,undefined);
    await page.getByRole('button',{name:'Review changes',exact:true}).click();
    await page.getByRole('button',{name:'Add required modules',exact:true}).waitFor();
    await page.getByText('Changes blocked',{exact:true}).waitFor();
    assert.equal(await page.getByRole('button',{name:'Save active modules',exact:true}).isDisabled(),true);
    await page.getByRole('button',{name:'Add required modules',exact:true}).click();
    await page.getByRole('button',{name:'Review changes',exact:true}).click();
    const saveModules = page.getByRole('button',{name:'Save active modules',exact:true});
    await saveModules.click();
    await page.getByText('Saving module changes…',{exact:true}).waitFor();
    assert.equal(await saveModules.getAttribute('aria-busy'),'true');
    finishFailedSave();
    await page.getByRole('alert').filter({hasText:'Module policy is temporarily unavailable.'}).waitFor();
    await page.getByText('Pending activation',{exact:true}).waitFor();
    await saveModules.click();
    await page.getByRole('status').filter({hasText:'Activated Sales.'}).waitFor();
    assert.equal(await page.getByText('Pending activation',{exact:true}).count(),0);
    await page.reload();
    await page.getByRole('button',{name:'Deactivate Sales',exact:true}).waitFor();
    assert.ok(active.includes('catalog')&&active.includes('sales'));
    for (const mode of ['light','dark']) {
      await page.evaluate(async ({mode,modulePath})=>{const helper=await import(modulePath);helper.applyBaseTestTheme(mode);},{mode,modulePath:'/@fs/'+process.cwd()+'/tests/erp/base/support/theme.ts'});
      await assertCommandCenterPageLayout(page,{viewports:[viewport]});
    }
    // A personally hidden module remains available through an authorized direct link.
    await page.goto(`${origin}/reporting/definitions`);
    await page.getByRole('heading',{name:'Saved reports',exact:true}).waitFor();
    assert.equal(await page.getByRole('link',{name:'Reporting and automation',exact:true}).count(),0);
    // The host opens the installed site. Google selections and decisions belong to that site.
    active.push('crm');policyVersion++;
    await page.goto(origin + '/connectors');
    await page.getByRole('button',{name:'Configure Google Workspace',exact:true}).click();
    const frame = page.frameLocator('iframe[title="Google Workspace"]');
    await frame.getByRole('heading',{name:'Account settings fixture'}).waitFor();
    assert.equal(await page.getByRole('link',{name:'Submitted records',exact:true}).count(),0);
    await page.goto(origin + '/submitted-records');
    assert.equal(await page.getByRole('heading',{name:'Submitted records',exact:true}).count(),0);
    assert.deepEqual(sourceRequests,[]);

    // Deactivation is a route gate before business initialization, and Settings remains usable.
    active=[];policyVersion++;
    await page.goto(`${origin}/contacts`);
    const beforeDenied=businessRequests;
    await page.getByText('CRM is inactive',{exact:true}).waitFor();
    assert.equal(businessRequests,beforeDenied);
    await page.goto(`${origin}/module-settings`);
    await page.getByRole('heading',{name:'Modules',exact:true}).waitFor();
    await page.getByRole('button',{name:'Activate Catalog',exact:true}).waitFor();
    assert.deepEqual(errors,[]);
    await context.close();
  }
  console.log('Passed ERP settings, module admission and embedded Google configuration on desktop and mobile.');
} finally { await browser.close(); }
