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
    let finishFailedSave;
    const firstModuleSave = new Promise(resolve => { finishFailedSave = resolve; });
    let attemptedModuleSave;
    const googleFeatures = [
      {key:'crm.google-contacts',title:'Google Contacts',capability:'people.contacts',source:'contacts'},
      {key:'crm.google-gmail',title:'Gmail',capability:'gmail.mail',source:'gmail'},
      {key:'crm.google-calendar',title:'Google Calendar',capability:'calendar.events',source:'calendar'},
    ];
    const googleEnabled = new Set();
    let canManage = true, workflowSettings = {}, bankingPlacement;
    const bankRelease = '550e8400-e29b-41d4-a716-446655440002';
    let bankManifestReads = 0, bankAdminOnly = false;
    const googleRelease = '550e8400-e29b-41d4-a716-446655440001';
    const googlePrefix = '/__erp-connectors/' + googleRelease;
    const testBinding = 'test-contacts.crm.contacts-import';
    let testConnectorInstalled = false, testConnectorEnabled = false;
    const granted = new Set();
    let googleInstalled = true, googleStatus = 'disconnected', consentCompleted = false;
    let showLargeCatalog = false, accountConnections = 0;
    const googleAccount = 'google-workspace.account';
    let pendingBinding = null, connectorAvailable = true;
    const crmGoogleRequests = [];
    let connectorPreviewRequests = 0;
    const savedCalendar = '73f24474-9845-4608-a638-55771d02b536';
    const savedCorrespondent = 'f133fe42-b705-4e4c-aa78-e003079de706';
    let calendarWrites = 0, gmailWrites = 0;
    const connection = () => ({
      uid:'fixture-connection',status:googleStatus,display_email:'workspace@example.com',
      generation:1,granted_sources:[...granted],
    });
    const integrations = () => ({
      policy_version:policyVersion,registry_revision:1,can_manage:canManage,
      integrations:googleFeatures.map(({key,title,capability})=>({
        key,title,module_key:'crm',capability,connector_key:'google-workspace',
        provisioned:googleInstalled,active:googleInstalled&&googleEnabled.has(key),
        can_access:googleInstalled&&googleEnabled.has(key)&&active.includes('crm')&&
          (!workflowSettings[key]?.admin_only||canManage),
        ...workflowSettings[key],
        connector_release_uid:googleInstalled ? googleRelease : null,
      })).concat(testConnectorInstalled ? [{
        key:testBinding,title:'Another Contacts API',module_key:'crm',capability:'people.contacts',
        connector_key:'test-contacts',workflow_key:'crm.contacts-import',
        provisioned:true,active:testConnectorEnabled,can_access:testConnectorEnabled && active.includes('crm'),
        connector_release_uid:'550e8400-e29b-41d4-a716-446655440000',
      }] : []).concat(bankingPlacement ? [{
        key:'banking.finance.bank-reconciliation',title:'Bank reconciliation',module_key:'finance',
        connector_key:'banking',workflow_key:'finance.bank-reconciliation',capability:'banking.transactions',
        provisioned:true,active:true,can_access:active.includes('finance')&&(!bankAdminOnly||canManage),
        placement:bankingPlacement,admin_only:bankAdminOnly,binding_generation:1,connector_release_uid:bankRelease,
      }] : []).concat(showLargeCatalog ? Array.from({length:105}, (_, index) => ({
        key:`zed-connector-${index}.crm.contacts-import`,title:'Contacts',module_key:'crm',
        connector_key:`zed-connector-${index}`,workflow_key:'crm.contacts-import',
        provisioned:true,active:false,can_access:false,connector_release_uid:googleRelease,
      })) : []),
    });
    let businessRequests = 0;
    const modules = () => keys.map(key=>({key,title:titles[key],provisioned:true,active:key==='base'||active.includes(key),can_access:key==='base'||active.includes(key),prerequisites:key==='sales'?['base','catalog']:[]}));
    let releaseBootstrap;
    const heldBootstrap = new Promise(resolve=>{releaseBootstrap=resolve;});
    let hold = true;
    await page.route('**/extensions/google/**', async route => {
      crmGoogleRequests.push(new URL(route.request().url()).pathname);
      return route.fulfill({status:404,json:{detail:'Unexpected CRM request in the connector workflow'}});
    });
    await page.route('**/api/**',async route=>{
      const request=route.request(), url=new URL(request.url());
      const path=url.pathname.startsWith(googlePrefix) ? url.pathname.slice(googlePrefix.length) : url.pathname;
      if (url.pathname === `/__erp-connectors/${bankRelease}/api/connector/v1/manifest/`) {
        bankManifestReads++;
        return route.fulfill({json:{adapters:[],providers:[]}});
      }
      if (url.pathname.startsWith(`/__erp-connectors/${bankRelease}/api/connector/`)) {
        return route.fulfill({json:{items:[]}});
      }
      if (path.startsWith('/api/connector/')) assert.ok(url.pathname.startsWith(googlePrefix));
      if (path === '/api/finance/v1/ready/') return route.fulfill({json:{capabilities:['finance.read'],sales_enabled:false}});
      if (path === '/api/finance/v1/bank-accounts/') return route.fulfill({json:{items:[]}});
      const body=request.postDataJSON();
      if(path==='/api/erp/v1/bootstrap/') {
        if(hold) await heldBootstrap;
        return route.fulfill({json:{modules:modules(),preferences:{hidden_module_keys:hidden,version:preferenceVersion},policy_version:policyVersion,can_manage:canManage,organization_environment_uid:'local-browser-fixture'}});
      }
      if(path==='/api/erp/v1/user-preferences/'&&request.method()==='GET') return route.fulfill({json:{hidden_module_keys:hidden,version:preferenceVersion}});
      if(path==='/api/erp/v1/user-preferences/'&&request.method()==='PUT') {
        assert.equal(body.expected_version,preferenceVersion);assert.ok(!body.hidden_module_keys.includes('base'));
        hidden=body.hidden_module_keys;preferenceVersion++;
        return route.fulfill({json:{hidden_module_keys:hidden,version:preferenceVersion}});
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
      if(path==='/api/erp/v1/integrations/') return route.fulfill({json:integrations()});
      if(path.startsWith('/api/erp/v1/integrations/')&&request.method()==='PUT') {
        const binding=path.split('/').at(-2);
        assert.ok(binding===testBinding || googleFeatures.some(feature=>feature.key===binding));
        assert.equal(body.expected_version,policyVersion);
        assert.match(body.request_uid,/^[0-9a-f-]{36}$/);
        if(binding===testBinding) testConnectorEnabled=body.active;
        else if(body.active) googleEnabled.add(binding); else googleEnabled.delete(binding);
        policyVersion++;
        return route.fulfill({json:integrations()});
      }
      if(path==='/api/connector/v1/connections/') {
        const binding = url.searchParams.get('binding');
        assert.ok(binding === googleAccount || googleFeatures.some(feature=>feature.key===binding));
        return route.fulfill({json:{items:[connection()]}});
      }
      if(path==='/api/connector/v1/oauth/start/') {
        if (body.binding === googleAccount) accountConnections++;
        else assert.ok(googleEnabled.has(body.binding));
        pendingBinding=body.binding;
        consentCompleted=false;
        return route.fulfill({json:{attempt_uid:'fixture-attempt',authorization_url:'https://accounts.google.com/o/oauth2/v2/auth'}});
      }
      if(path==='/api/connector/v1/oauth/attempts/fixture-attempt/') {
        assert.equal(url.searchParams.get('binding'),pendingBinding);
        return route.fulfill({json:{status:consentCompleted?'ready':'pending'}});
      }
      if(path==='/api/connector/v1/oauth/complete/') {
        assert.equal(body.attempt_uid,'fixture-attempt');
        assert.equal(body.binding,pendingBinding);
        if (body.binding !== googleAccount) granted.add(googleFeatures.find(feature=>feature.key===body.binding).source);
        googleStatus='connected';
        return route.fulfill({json:connection()});
      }
      if(path==='/api/connector/v1/connections/fixture-connection/disconnect/') {
        googleStatus=googleStatus==='connected'?'closing':'disconnected';
        if(googleStatus==='disconnected') granted.clear();
        return route.fulfill({json:connection()});
      }
      if(path==='/api/connector/v1/sources/calendar.events/calendars/') {
        assert.equal(url.searchParams.get('binding'),'crm.google-calendar');
        return route.fulfill({json:{items:[{id:'primary',summary:'My Calendar',primary:true}],next_page_token:null}});
      }
      if(path==='/api/connector/v1/sources/calendar.events/preview/') {
        assert.equal(body.binding,'crm.google-calendar');
        assert.equal(body.calendar_id,'primary');
        assert.ok(Date.parse(body.time_max)>Date.parse(body.time_min));
        return route.fulfill({json:{items:[{
          candidate:{
            external_id:'calendar:primary:fixture',source:'calendar',subject:'Calendar fixture event',
            scheduled_at:'2032-05-04T10:00:00Z',organizer:'organizer@example.com',
            attendees:['attendee@example.com'],status:'planned',
          },
          claim_token:'calendar-read',commit_claim_token:'calendar-save',
        }],next_page_token:null}});
      }
      if(path==='/api/connector/v1/sources/gmail.correspondents/preview/') {
        assert.equal(body.binding,'crm.google-gmail');
        assert.equal(body.gmail_query,'in:anywhere');
        assert.ok(Date.parse(body.time_max)>Date.parse(body.time_min));
        return route.fulfill({json:{items:[{
          candidate:{external_id:'gmail:person@example.com',source:'gmail',first_name:'Gmail',last_name:'Correspondent',email:'person@example.com',emails:['person@example.com'],phones:[]},
          claim_token:'gmail-read',commit_claim_token:'gmail-save',
        }],next_page_token:null}});
      }
      if(path==='/api/crm/v1/intake/calendar/resolve/') {
        assert.deepEqual(body,{binding:'crm.google-calendar',claim_tokens:['calendar-read']});
        return route.fulfill({json:{items:[{
          external_id:'calendar:primary:fixture',existing_target_uid:null,
          existing_target_version:null,existing_target_archived:false,existing_company_uid:null,matches:[],
        }]}});
      }
      if(path==='/api/crm/v1/intake/calendar/commit/') {
        assert.equal(body.binding,'crm.google-calendar');
        assert.equal(body.claim_token,'calendar-save');
        if(body.action==='skip') return route.fulfill({json:{status:'skipped'}});
        assert.equal(body.action,'create');
        assert.equal(body.subject,'Calendar fixture event');
        assert.deepEqual(body.participants.map(person=>person.role),['organizer','attendee']);
        calendarWrites++;
        return route.fulfill({json:{status:'imported',entity_type:'interaction',target_uid:savedCalendar}});
      }
      if(path==='/api/crm/v1/intake/commit/'&&body.binding==='crm.google-gmail') {
        assert.equal(body.claim_token,'gmail-save');
        assert.equal(body.action,'create');
        assert.equal(body.values.first_name,'Gmail');
        gmailWrites++;
        return route.fulfill({json:{status:'imported',target_uid:savedCorrespondent}});
      }
      if(path==='/api/connector/v1/sources/people.contacts/preview/') {
        connectorPreviewRequests++;
        assert.equal(body.binding,'crm.google-contacts');
        if(!connectorAvailable) return route.fulfill({status:503,json:{detail:'Google Contacts is temporarily unavailable.'}});
        return route.fulfill({json:{items:[
          {candidate:{external_id:'archived',source:'contacts',first_name:'Archived',last_name:'Example'},claim_token:'archived-claim',commit_claim_token:'archived-commit'},
          {candidate:{external_id:'new',source:'contacts',first_name:'New',last_name:'Example'},claim_token:'new-claim',commit_claim_token:'new-commit'},
        ],next_page_token:null}});
      }
      if(path==='/api/crm/v1/intake/resolve/') {
        if(body.binding==='crm.google-gmail') {
          assert.deepEqual(body.claim_tokens,['gmail-read']);
          return route.fulfill({json:{items:[{
            external_id:'gmail:person@example.com',existing_target_uid:null,
            existing_target_version:null,existing_target_archived:false,matched_contacts:[],
          }]}});
        }
        assert.deepEqual(body,{binding:'crm.google-contacts',claim_tokens:['archived-claim','new-claim']});
        return route.fulfill({json:{items:[
          {external_id:'archived',existing_target_uid:'archived-contact',existing_target_version:1,existing_target_archived:true,matched_contacts:[]},
          {external_id:'new',existing_target_uid:null,existing_target_version:null,existing_target_archived:false,matched_contacts:[]},
        ]}});
      }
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
    await page.goto(`${origin}/user-preferences`);
    await assertCommandCenterApplicationShell(page,{navigationDepth:2,phase:'startup'});
    assert.equal(businessRequests,0);
    hold=false;releaseBootstrap();
    await page.getByRole('heading',{name:'User Preferences',exact:true}).waitFor();
    await assertCommandCenterApplicationShell(page,{navigationDepth:2,phase:'ready'});
    assert.equal(await page.getByRole('button',{name:/^(Hide|Show|Activate|Deactivate) Business Directory$/}).count(),0);
    await page.getByRole('button',{name:'Hide Reporting and automation',exact:true}).click();
    await page.getByRole('button',{name:'Save preferences',exact:true}).click();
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
    // The catalog lists connectors once, with account connection at the connector level.
    active.push('crm');policyVersion++;
    showLargeCatalog = true;
    await page.goto(`${origin}/connectors`);
    await page.getByRole('heading',{name:'Connectors',exact:true}).waitFor();
    const search = page.getByPlaceholder('Search connectors');
    const connect = page.getByRole('button',{name:'Connect Google Workspace',exact:true});
    await connect.waitFor();
    await search.fill('Zed Connector 104');
    await connect.waitFor({state:'hidden'});
    await page.getByText('Zed Connector 104',{exact:true}).waitFor();
    await search.clear();
    await connect.waitFor();
    assert.equal(await connect.count(),1);
    assert.equal(await page.getByRole('button',{name:'Enable Google Contacts',exact:true}).count(),0);
    assert.equal(await page.getByRole('button',{name:'Configure Google Workspace',exact:true}).count(),0);
    async function finishConsent() {
      const authorize=page.getByRole('link',{name:'Authorize Google in a new tab',exact:true});
      await authorize.waitFor();
      assert.equal(await authorize.getAttribute('target'),'_blank');
      assert.equal(await authorize.evaluate(link=>document.activeElement===link),true);
      consentCompleted=true;
      await authorize.waitFor({state:'hidden'});
      await page.getByText('Connected as workspace@example.com',{exact:true}).waitFor();
    }
    await connect.click();
    await finishConsent();
    assert.equal(accountConnections,1);
    assert.equal(googleEnabled.size,0);
    assert.equal(granted.size,0);
    showLargeCatalog = false;
    await page.getByRole('button',{name:'Configure Google Workspace',exact:true}).click();
    await page.waitForURL(`${origin}/connectors/google-workspace`);
    async function connectFeature(title) {
      await page.getByRole('button',{name:`Enable ${title}`,exact:true}).click();
      await page.getByRole('button',{name:`Grant access to ${title}`,exact:true}).click();
      await finishConsent();
    }
    await connectFeature('Google Contacts');
    await page.getByRole('link',{name:'Review Google Contacts',exact:true}).waitFor();
    assert.deepEqual([...googleEnabled],['crm.google-contacts']);

    // Contacts can be configured and used independently.
    await page.goto(`${origin}/google-workspace`);
    await page.waitForURL(`${origin}/google-workspace/contacts`);
    const previewButton = page.getByRole('button',{name:'Preview Google Contacts',exact:true});
    connectorAvailable=false;
    await previewButton.click();
    await page.getByRole('alert').getByText('Google Contacts is temporarily unavailable.',{exact:true}).waitFor();
    connectorAvailable=true;
    await previewButton.click();
    await page.getByText('Already linked to a CRM Contact that is archived or unavailable.',{exact:true}).waitFor();
    assert.equal(await page.getByRole('link',{name:'Open linked Contact',exact:true}).count(),0);
    assert.equal(await page.getByRole('button',{name:'Review and create Contact',exact:true}).count(),1);

    await page.goto(`${origin}/connectors/google-workspace`);
    await connectFeature('Google Calendar');
    assert.equal(await page.getByRole('button',{name:'Enable Gmail',exact:true}).count(),1);
    await page.getByRole('link',{name:'Review Google Calendar',exact:true}).click();
    await page.getByRole('heading',{name:'Calendar events',exact:true}).waitFor();
    await page.getByRole('button',{name:'Load my calendars',exact:true}).click();
    const calendars = page.locator('#google-calendar-picker');
    await calendars.selectOption({label:'My Calendar'});
    await page.getByRole('button',{name:'Preview selected source',exact:true}).click();
    await page.getByRole('heading',{name:'Calendar fixture event',exact:true}).waitFor();
    await page.getByRole('button',{name:'Skip event',exact:true}).click();
    await page.getByText('Skipped for now. Nothing was imported.',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Undo skip',exact:true}).click();
    await page.getByRole('button',{name:'Review and create Interaction',exact:true}).click();
    await page.getByRole('button',{name:'Create Interaction',exact:true}).click();
    assert.equal(await page.getByRole('link',{name:'Open in CRM',exact:true}).getAttribute('href'),`/interactions/${savedCalendar}`);
    assert.equal(calendarWrites,1);
    await assertCommandCenterPageLayout(page,{viewports:[viewport]});

    await page.goto(`${origin}/connectors/google-workspace`);
    await connectFeature('Gmail');
    await page.getByRole('link',{name:'Review Gmail correspondents',exact:true}).click();
    await page.getByRole('heading',{name:'Gmail correspondents',exact:true}).waitFor();
    await page.getByRole('button',{name:'Preview selected source',exact:true}).click();
    await page.getByRole('button',{name:'Review and create Contact',exact:true}).click();
    await page.getByRole('button',{name:'Create Contact',exact:true}).click();
    assert.equal(await page.getByRole('link',{name:'Open in CRM',exact:true}).getAttribute('href'),`/contacts/${savedCorrespondent}`);
    assert.equal(gmailWrites,1);
    await page.goto(`${origin}/emails/import`);
    await page.getByRole('heading',{name:'Add email conversation',exact:true}).waitFor();

    // Published placements move entries while the existing workflow URLs stay usable.
    workflowSettings = {
      'crm.google-contacts': {admin_only:false,placement:'connector_menu',binding_generation:1},
      'crm.google-calendar': {admin_only:true,placement:'settings',binding_generation:1},
    };
    bankingPlacement = 'module_menu';
    active.push('finance');
    policyVersion++;
    await page.goto(`${origin}/connectors/google-workspace`);
    const calendarCard = page.getByRole('link',{name:'Open Calendar events',exact:true});
    await calendarCard.waitFor();
    assert.equal(await calendarCard.getAttribute('href'),'/google-workspace/calendar');
    if (viewport.pointer==='coarse') await page.getByRole('button',{name:/open.*navigation/i}).click();
    await page.getByRole('link',{name:'Integrations',exact:true}).click();
    await page.getByRole('link',{name:'Google Contacts',exact:true}).click();
    await page.getByRole('button',{name:'Preview Google Contacts',exact:true}).waitFor();
    if (viewport.pointer==='coarse') await page.getByRole('button',{name:/open.*navigation/i}).click();
    await page.getByRole('link',{name:'Finance',exact:true}).click();
    await page.getByRole('link',{name:'Bank reconciliation',exact:true}).click();
    await page.getByRole('heading',{name:'Bank reconciliation',exact:true}).waitFor();
    await page.waitForFunction(() => location.pathname === '/finance/bank-reconciliation');
    assert.ok(bankManifestReads > 0);

    await page.goto(`${origin}/google-workspace/calendar`);
    await page.getByRole('button',{name:'Load my calendars',exact:true}).waitFor();
    canManage = false;
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.getByText('This integration is unavailable for your current access.',{exact:true}).waitFor();
    assert.equal(await page.getByRole('button',{name:'Load my calendars',exact:true}).count(),0);
    await page.goto(`${origin}/connectors`);
    await page.getByRole('heading',{name:'Connectors',exact:true}).waitFor();
    assert.equal(await calendarCard.count(),0);
    bankAdminOnly = true;
    policyVersion++;
    await page.goto(`${origin}/connectors/banking`);
    const manifestReadsBeforeCleanup = bankManifestReads;
    const ownerConnections = page.waitForResponse(response => (
      new URL(response.url()).pathname === `/__erp-connectors/${bankRelease}/api/connector/v1/connections/`
    ));
    await page.getByRole('link',{name:'Manage bank connection',exact:true}).click();
    await ownerConnections;
    await page.getByText('Statement import is unavailable for your current access.',{exact:true}).waitFor();
    assert.equal(bankManifestReads,manifestReadsBeforeCleanup);
    canManage = true;
    bankAdminOnly = false;

    // Disabling one Settings integration leaves the shared consent and other features available.
    await page.goto(`${origin}/connectors/google-workspace`);
    await page.getByRole('button',{name:'Disable Google Contacts',exact:true}).click();
    await page.getByRole('button',{name:'Enable Google Contacts',exact:true}).waitFor();
    await page.getByRole('link',{name:'Review Gmail correspondents',exact:true}).waitFor();
    await page.getByRole('link',{name:'Review Google Calendar',exact:true}).waitFor();
    await page.goto(`${origin}/google-workspace/contacts`);
    await page.getByText('Google Contacts import is unavailable for your current access.',{exact:true}).waitFor();

    await page.goto(`${origin}/connectors/google-workspace`);
    await page.getByRole('button',{name:'Disconnect Google Workspace',exact:true}).click();
    await page.getByText('Disconnect pending',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Retry disconnect',exact:true}).click();
    await page.getByText('Disconnected',{exact:true}).waitFor();
    assert.deepEqual([...granted],[]);
    assert.equal(accountConnections,1);
    await assertCommandCenterPageLayout(page,{viewports:[viewport]});

    // Non-Google bindings render and activate through the same Settings screen.
    testConnectorInstalled=true;
    await page.goto(`${origin}/connectors/test-contacts`);
    await page.getByRole('button',{name:'Enable Another Contacts API',exact:true}).click();
    await page.getByRole('button',{name:'Disable Another Contacts API',exact:true}).waitFor();
    assert.equal(testConnectorEnabled,true);
    testConnectorInstalled=false;

    // Missing connector provision never falls back to a CRM provider route.
    googleInstalled=false; bankingPlacement = undefined;
    await page.goto(`${origin}/connectors`);
    await page.getByText('No connectors are configured for this environment.',{exact:true}).waitFor();
    await page.goto(`${origin}/google-workspace/contacts`);
    await page.getByText('Google Contacts import is unavailable for your current access.',{exact:true}).waitFor();
    await page.goto(`${origin}/emails/import`);
    await page.getByText('Gmail import is unavailable.',{exact:false}).waitFor();
    assert.deepEqual(crmGoogleRequests,[]);
    assert.equal(connectorPreviewRequests,2);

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
  console.log('PASS: ERP settings, optional Contacts, Gmail and Calendar, provider ownership, review, consent and disconnect states, desktop/mobile SDK geometry');
} finally { await browser.close(); }
