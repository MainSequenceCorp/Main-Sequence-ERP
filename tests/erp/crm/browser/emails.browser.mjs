// Owned browser fixture: every CRM request is intercepted; external requests are blocked.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { setTimeout as pause } from 'node:timers/promises';
import { assertCommandCenterPageLayout, COMMAND_CENTER_LAYOUT_VIEWPORTS } from '@dev-mainsequence/command-center-sdk/layout/testing';
import { assertCommandCenterApplicationShell } from '@dev-mainsequence/command-center-sdk/navigation/testing';
const { chromium } = createRequire(import.meta.url)('playwright');
const origin = 'http://127.0.0.1:38948';
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','38948','--strictPort'], {
  env: { ...process.env, CRM_LOCAL_API_ORIGIN:'http://127.0.0.1:1', CRM_LOCAL_GUIDE_ORIGIN:'http://127.0.0.1:1' }, stdio:['ignore','pipe','pipe'],
});
let output='', browser, debugPage; const debugErrors=[];
server.stdout.on('data', b => output+=b); server.stderr.on('data', b => output+=b);
const actor='11111111-1111-4111-8111-111111111111', contact='22222222-2222-4222-8222-222222222222', thread='33333333-3333-4333-8333-333333333333';
const leadUid='88888888-8888-4888-8888-888888888888';
const uid='44444444-4444-4444-8444-444444444444', taskUid='55555555-5555-4555-8555-555555555555';
const msg={ uid, version:1, lead_uids:[leadUid], audience:'shared_crm_readers', thread_uid:thread, contact_uid:contact, interaction_uid:contact, subject:'Reviewed proposal', sender:{email:'eric@example.com',name:'Eric'}, to:[{email:'owner@example.com'}], cc:[],
  sent_at:'2026-11-10T09:00:00Z', source:'gmail', body_state:'complete', body_text:'Stored unique body phrase. Literal <img src="https://tracking.invalid/pixel" onerror="window.__emailXss=true">',
  original_url:'https://mail.google.com/mail/?authuser=owner%40example.com#search/rfc822msgid%3Afixture', provider_message_id:'m1', rfc_message_id:'<fixture@example.com>',
  thread:{uid:thread,version:1,can_manage_sync:true,sync_enabled:false,last_synced_at:null}, follow_up:null };
const records=new Map(), calls=[]; let selectionConflict=false, failList=false;
const historical={...msg,uid:'77777777-7777-4777-8777-777777777777',provider_message_id:'m2',subject:'Historical reply',body_text:'Earlier conversation reply'};
const unselected={...msg,provider_message_id:'m3',subject:'Unselected historical email'};
const task={uid:taskUid,version:1,text:'Follow up on email',contact_uid:contact,source_email_message_uid:uid,owner_uid:actor,due_at:null,completed_at:null};
const envelope=items=>({items,pageInfo:{pageIndex:0,pageSize:25,totalItems:items.length,hasNextPage:false,hasPreviousPage:false}});
async function fixture(route) {
 const request=route.request(), url=new URL(request.url()), method=request.method(), body=request.postDataJSON();
 if(url.origin!==origin) return route.abort();
 if(!url.pathname.startsWith('/api/')&&!url.pathname.startsWith('/extensions/')) return route.continue();
 calls.push({path:url.pathname,method,body,query:Object.fromEntries(url.searchParams)});
 const send=(data,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
 if(url.pathname==='/api/erp/v1/bootstrap/') return send({
  organization_environment_uid:'fixture',can_manage:true,policy_version:1,
  preferences:{hidden_module_keys:[],version:0},
  modules:[
   {key:'base',title:'Business Directory',provisioned:true,active:true,can_access:true,prerequisites:[]},
   {key:'crm',title:'CRM',provisioned:true,active:true,can_access:true,prerequisites:['base']},
  ],
 });
 if(url.pathname==='/api/erp/v1/integrations/') return send({can_manage:true,policy_version:1,integrations:[{
  key:'crm.google-gmail',title:'Gmail',module_key:'crm',capability:'gmail.mail',
  provisioned:true,active:true,can_access:true,connector_release_uid:null,
 }]});
 if(url.pathname.endsWith('/readiness/')) return send({status:'ready',checks:[]});
 if(url.pathname.endsWith('/bootstrap/')) return send({application_version:'fixture',current_user:{uid:actor,display_name:'Fixture owner',selectable:true},capabilities:['crm.read','crm.create','crm.edit','crm.transfer.import'],settings:{configuration_version:1,default_currency:'EUR',timezone:'UTC',company_sectors:[],contact_statuses:[],deal_categories:[],task_types:[]},default_pipeline_uid:actor,limits:{list_page_max:100},modules:{solution_selling:true,outreach_sequences:false},readiness:{status:'ready',checks:[]},assistant:{enabled:false,runtime:null,agent_uid:null,environment_uid:null,display_name:null}});
 const base='/api/crm/v1/email-messages/';
 if(url.pathname===base+'discovery/') return send({contract:'command-center.resource_discovery@v1',resource:{id:'email-messages',label:'Emails',item_label:'Email',identity:{fields:['uid']}},list:{controls:{search:{placeholder:'Search email subject, people and body',fields:['subject','body_text']},filters:[],ordering:['sent_at','subject']},columns:[['subject','Email','text','primary'],['sender','From','json','secondary'],['sent_at','Sent','datetime','secondary'],['source','Source','text','tertiary']].map(([id,header,data_type,importance])=>({id:id.replaceAll("_","-"),header,data_type,importance,value_path:id,default_visible:true,hideable:id!=='subject'}))},bulk_actions:[]});
 if(url.pathname===base&&method==='GET') {
  if(failList){failList=false;return send({error:{message:'Isolated email list failure'}},503);}
  const filters=JSON.parse(url.searchParams.get('filters')??'{}'), search=(url.searchParams.get('search')??'').toLowerCase();
  const items=[...records.values()].filter(m=>(!filters.thread_uid||m.thread_uid===filters.thread_uid)&&(!filters.contact_uid||m.contact_uid===filters.contact_uid)&&`${m.subject} ${m.body_text}`.toLowerCase().includes(search));
  return send(envelope(items.map(({body_text,to,cc,thread,follow_up,...summary})=>summary)));
 }
 if(url.pathname===base+uid+'/'&&method==='GET') return send(msg);
 if(url.pathname===base+uid+'/follow-up/') {msg.follow_up={uid:taskUid,version:task.version};return send(task,201);}
 if(url.pathname==='/extensions/google/email-search/') return send({items:[{message_id:'m1',subject:'Reviewed proposal',from:'Eric <eric@example.com>',date:'10 November'},{message_id:'other',subject:'Unselected email',from:'Eric <eric@example.com>',date:'10 November'}],next_page_token:null});
 if(url.pathname==='/extensions/google/email-conversation-previews/') {assert.equal(body.message_id,'m1');assert.equal(body.contact_uid,contact);assert.equal(body.lead_uid,leadUid);assert.equal(body.expected_lead_version,1);return send({items:[msg,historical,unselected],review_token:'fixture-opaque-context-bound-review',total_messages:3,next_offset:null});}
 if(url.pathname==='/extensions/google/email-conversation-imports/') {assert.equal(body.contact_uid,contact);assert.equal(body.audience,'shared_crm_readers');assert.deepEqual(body.message_ids,['m1','m2']);assert.equal(Object.hasOwn(body,'sync_enabled'),false);records.set(uid,msg);records.set(historical.uid,historical);return send({items:[{uid},{uid:historical.uid}]},201);}
 if(url.pathname===`/extensions/google/email-threads/${thread}/selection/`) {
  if(selectionConflict){selectionConflict=false;return send({error:{message:'Thread selection changed'}},409);}
  assert.equal(body.expected_version,msg.thread.version);msg.thread.sync_enabled=body.enabled;msg.thread.version++;return send(msg.thread);
 }
 if(url.pathname===`/extensions/google/email-threads/${thread}/sync/`) {
  assert.equal(msg.thread.sync_enabled,true);msg.thread.version++;msg.thread.last_synced_at=new Date().toISOString();records.set('reply',{...msg,uid:'66666666-6666-4666-8666-666666666666',subject:'New selected reply'});return send({...msg.thread,has_more:false});
 }
 if(url.pathname===`/extensions/solution-selling/leads/${leadUid}/`)return send({uid:leadUid,version:1,contact_uid:contact,contact_display_name:'Eric Example',status:'contacted',updated_at:'2026-11-12T09:00:00Z'});
 if(url.pathname==='/api/crm/v1/contacts/')return send(envelope([{uid:contact,version:1,display_name:'Eric Example'}]));
 if(url.pathname===`/api/crm/v1/contacts/${contact}/`)return send({uid:contact,version:1,display_name:'Eric Example'});
 if(url.pathname===`/api/crm/v1/tasks/${taskUid}/`)return send(task);
 if(url.pathname===`/api/crm/v1/tasks/${taskUid}/complete/`){task.version++;task.completed_at=new Date().toISOString();return send(task);}
 return send({error:{message:`Unconfigured fixture ${method} ${url.pathname}`}},404);
}
try {
 for(let i=0;i<100;i++){if(server.exitCode!==null)throw Error(output);try{if((await fetch(origin)).ok)break;}catch{} await pause(100);if(i===99)throw Error(output);}
 browser=await chromium.launch({headless:true, ...(process.env.CRM_EMAIL_CHROME ? {executablePath:process.env.CRM_EMAIL_CHROME} : {})});
 const context=await browser.newContext({viewport:{width:1280,height:900}}),page=await context.newPage(),errors=[];
 debugPage=page;context.setDefaultTimeout(15000);page.on('pageerror',e=>{errors.push(String(e));debugErrors.push(String(e));});await context.route('**/*',fixture);
 await page.goto(origin+'/solution-selling/leads/'+leadUid);await page.getByRole('tab',{name:'Email conversations',exact:true}).click();await page.getByText('No saved emails match this selection.',{exact:true}).waitFor();
 assert.ok(calls.some(c=>c.path==='/api/crm/v1/email-messages/'&&JSON.parse(c.query.filters??'{}').lead_uid===leadUid));
 assert.equal(calls.some(c=>c.path.startsWith('/extensions/google/')),false,'Opening CRM does not search or import Gmail');
 await page.getByRole('button',{name:'Add email conversation',exact:true}).click();
 await page.getByRole('textbox',{name:'Gmail query',exact:true}).fill('from:eric@example.com');
 await page.getByRole('button',{name:'Search Gmail',exact:true}).click();
 assert.equal(records.size,0);
 await page.getByRole('button',{name:'CRM Contact',exact:true}).waitFor();
 await page.getByRole('button',{name:'Conversation to review',exact:true}).click();await page.getByRole('option',{name:/Reviewed proposal/}).click();
 await page.getByText('No messages are selected by default.',{exact:false}).waitFor();assert.equal(records.size,0);
 await page.getByRole('button',{name:'Import 0 selected messages',exact:true}).waitFor();assert.equal(await page.getByRole('button',{name:'Import 0 selected messages',exact:true}).isDisabled(),true);
 const available=page.getByRole('listbox',{name:/^Available messages/});
 await available.getByRole('option',{name:/Reviewed proposal/}).press('Enter');
 await available.getByRole('option',{name:/Historical reply/}).press('Enter');
 assert.equal(await page.getByRole('button',{name:'Import 2 selected messages',exact:true}).isDisabled(),true);
 await page.getByRole('button',{name:'Publish audience',exact:true}).click();await page.getByRole('option',{name:'Share selected messages with CRM readers',exact:true}).click();
 await page.getByRole('button',{name:'Import 2 selected messages',exact:true}).click();
 await page.getByRole('button',{name:'Enable thread sync',exact:true}).waitFor();assert.equal(records.size,2);assert.equal(msg.thread.sync_enabled,false);
 assert.equal(await page.locator('img[src^="https://tracking.invalid"]').count(),0);assert.equal(await page.evaluate(()=>window.__emailXss),undefined);
 await page.getByRole('button',{name:'Enable thread sync',exact:true}).click();await page.getByRole('button',{name:'Enable for this thread only',exact:true}).click();
 await page.getByRole('button',{name:'Sync this thread now',exact:true}).click();await page.getByText(/Last checked:/).waitFor();
 await page.getByRole('tab',{name:'Conversation',exact:true}).click();await page.getByText('New selected reply',{exact:true}).waitFor();assert.equal(records.size,3);
 selectionConflict=true;await page.getByRole('button',{name:'Stop thread sync',exact:true}).click();await page.getByText(/Thread selection changed/).waitFor();
 assert.equal(await page.getByRole('button',{name:'Stop thread sync',exact:true}).isDisabled(),true);
 await page.getByRole('button',{name:'Read saved version',exact:true}).click();await page.getByRole('button',{name:'Stop thread sync',exact:true}).click();
 await page.getByRole('button',{name:'Create follow-up',exact:true}).click();await page.getByRole('button',{name:'Save follow-up',exact:true}).click();
 await page.getByRole('link',{name:'Read source email',exact:true}).waitFor();await page.getByRole('button',{name:'Complete Task',exact:true}).click();await page.getByRole('button',{name:'Reopen Task',exact:true}).waitFor();
 for(const viewport of COMMAND_CENTER_LAYOUT_VIEWPORTS){
  const {width,height,pointer}=viewport;
  const touch=pointer==='coarse',ctx=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:'reduce'});await ctx.route('**/*',fixture);const screen=await ctx.newPage();debugPage=screen;await screen.goto(origin+'/emails/'+uid);await screen.getByText(msg.body_text,{exact:true}).waitFor();
  for(const dark of [false,true]){await screen.evaluate(async dark=>{const m=await import('/tests/erp/crm/support/prompt-browser-api.ts');m.applyThemePresetToRoot(document.documentElement,{theme:dark?m.mainSequenceSpaceTheme:m.quartzLightTheme});},dark);
   await assertCommandCenterApplicationShell(screen,{phase:'ready',navigationDepth:2});await assertCommandCenterPageLayout(screen,{viewports:[viewport]});assert.ok(await screen.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
  for(const path of ['/emails/import/'+leadUid,'/emails/new']){
    const importing=path.includes('/import');
    await screen.goto(origin+path);await screen.getByRole('textbox',{name:importing?'Gmail query':'Sender email',exact:true}).waitFor();
    if(importing){await screen.getByRole('textbox',{name:'Gmail query',exact:true}).fill('from:eric@example.com');await screen.getByRole('button',{name:'Search Gmail',exact:true}).click();await screen.getByRole('button',{name:'Conversation to review',exact:true}).click();await screen.getByRole('option',{name:/Reviewed proposal/}).click();await screen.getByText('No messages are selected by default.',{exact:false}).waitFor();}
    for(const dark of [false,true]){await screen.evaluate(async dark=>{const m=await import('/tests/erp/crm/support/prompt-browser-api.ts');m.applyThemePresetToRoot(document.documentElement,{theme:dark?m.mainSequenceSpaceTheme:m.quartzLightTheme});},dark);await assertCommandCenterPageLayout(screen,{viewports:[viewport]});}
  }
  await ctx.close();
 }
 await page.goto(origin+'/emails');await page.getByText('Reviewed proposal',{exact:true}).waitFor();await page.waitForLoadState('networkidle');failList=true;await page.getByRole('button',{name:'Refresh',exact:true}).click();await page.getByText(/Isolated email list failure/).waitFor();await page.getByRole('button',{name:'Refresh',exact:true}).click();await page.getByText('Reviewed proposal',{exact:true}).waitFor();
 assert.equal(errors.length,0,errors.join('\n'));assert.equal(calls.filter(c=>c.path==='/extensions/google/email-conversation-imports/').length,1);console.log(`Email browser checks passed (${calls.length} isolated requests).`);
} catch(error) { console.error(JSON.stringify({error:String(error),errors:debugErrors,calls:calls.map(c=>c.method+' '+c.path),body:await debugPage?.locator('body').innerText().catch(()=>'' )},null,2)); throw error; } finally {await browser?.close();server.kill('SIGTERM');await new Promise(resolve=>server.exitCode!==null?resolve():server.once('exit',resolve));}
