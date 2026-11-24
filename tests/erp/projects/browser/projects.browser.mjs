import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync} from 'node:fs';
import {assertCommandCenterApplicationShell} from '@dev-mainsequence/command-center-sdk/navigation/testing';
import {assertCommandCenterPageLayout,COMMAND_CENTER_LAYOUT_VIEWPORTS} from '@dev-mainsequence/command-center-sdk/layout/testing';
const {chromium}=createRequire(import.meta.url)('playwright');
const fixture=JSON.parse(readFileSync(process.env.PROJECTS_BROWSER_FIXTURE,'utf8'));
const owned=[],errors=[],origin='http://127.0.0.1:5175';
const browser=await chromium.launch({headless:true,executablePath:'/opt/google/chrome/chrome'});
const context=await browser.newContext({viewport:{width:1280,height:900}}),page=await context.newPage();
page.on('pageerror',e=>errors.push(e.message));
page.on('request',r=>{if(r.method()==='POST'&&/\/api\/projects\/v1\/projects\/(from-sales\/)?$/.test(r.url()))owned.push(['projects',r.postDataJSON().request_uid]);else if(r.method()==='POST'&&r.url().endsWith('/bill/'))owned.push(['invoices',r.postDataJSON().request_uid]);writeFileSync(process.env.PROJECTS_BROWSER_OWNED,JSON.stringify(owned));});
async function choose(label,name){await page.getByRole('button',{name:label,exact:true}).click();await page.getByRole('option',{name,exact:false}).click();}
async function save(resource,suffix=''){
 const response=page.waitForResponse(r=>r.url().endsWith(`/api/projects/v1/${resource}/${suffix}`)&&r.request().method()==='POST');
 await page.getByRole('button',{name:'Save record',exact:true}).click();const result=await response;assert.equal(result.status(),201,await result.text());const row=await result.json();
 await page.waitForURL(`**/projects/${resource}/${row.uid}`);await page.getByRole('textbox',{name:resource==='projects'?'Project name':'Task title',exact:true}).waitFor();return row;
}
async function action(label,suffix,status=200){await page.getByRole('button',{name:label,exact:true}).click();return confirm(suffix,status);}
async function confirm(suffix,status=200){const waiting=page.waitForResponse(r=>r.url().endsWith(suffix)&&r.request().method()==='POST');await page.getByRole('button',{name:'Continue',exact:true}).click();const response=await waiting;assert.equal(response.status(),status,await response.text());const result=await response.json();await page.getByRole('dialog').waitFor({state:'hidden'});return result;}
try{
 let otherCalls=0;await page.route(/\/api\/(crm|sales|catalog|finance)\//,route=>{otherCalls++;return route.abort();});
 await page.goto(origin+'/projects/projects');await page.getByRole('heading',{name:'Projects',exact:true}).waitFor();await assertCommandCenterApplicationShell(page,{navigationDepth:2,phase:'ready'});
 await page.getByRole('link',{name:'CRM',exact:true}).click();assert.equal(new URL(page.url()).pathname,'/projects/projects');await page.getByRole('link',{name:'Projects and services',exact:true}).click();
 await page.getByRole('button',{name:'New project',exact:true}).click();
 const name='Browser delivery '+crypto.randomUUID().slice(0,8);await page.getByRole('textbox',{name:'Project name',exact:true}).fill(name);await choose('Customer',fixture.party_name);await choose('Operating company',fixture.company_name);
 await page.getByRole('link',{name:'Documentation',exact:true}).click();await page.getByRole('button',{name:'Cancel',exact:true}).click();
 let project=await save('projects');project=await action('Start project',`/projects/${project.uid}/actions/start/`);
 await page.getByRole('button',{name:'New delivery task',exact:true}).click();await page.getByRole('textbox',{name:'Task title',exact:true}).fill('Browser service work');await choose('Assignee',fixture.person_name);await page.getByRole('spinbutton',{name:'Estimate (minutes)',exact:true}).fill('60');
 let task=await save('tasks');
 const concurrent=await context.request.put(`${origin}/api/projects/v1/tasks/${task.uid}/`,{data:{name:task.name,project_uid:project.uid,description:'Concurrent delivery change',estimate_minutes:60,assignee_party_uid:task.assignee_party_uid,expected_version:task.version,expected_project_version:task.project_version}});assert.equal(concurrent.status(),200,await concurrent.text());
 await page.getByRole('textbox',{name:'Description',exact:true}).fill('Stale task update');await page.getByRole('button',{name:'Save record',exact:true}).click();await page.getByRole('button',{name:'Reload saved record',exact:true}).click();await page.waitForFunction(()=>document.querySelector('textarea')?.value==='Concurrent delivery change');
 await page.getByRole('spinbutton',{name:'Minutes',exact:true}).fill('45');await page.getByRole('textbox',{name:'Work performed',exact:true}).fill('Browser verified effort');
 await page.getByRole('link',{name:'Documentation',exact:true}).click();await page.getByRole('button',{name:'Cancel',exact:true}).click();
 let result=await action('Record effort',`/tasks/${task.uid}/time/`,201);task=result.task;assert.equal(task.recorded_minutes,45);
 await page.getByRole('button',{name:`Void effort of ${result.entry.minutes} minutes recorded on ${result.entry.work_date}`,exact:true}).click();await page.getByRole('textbox',{name:'Reason',exact:true}).fill('Fixture duplicate');result=await confirm(`/time-entries/${result.entry.uid}/void/`);task=result.task;assert.equal(task.recorded_minutes,0);
 task=await action('Complete task',`/tasks/${task.uid}/state/`);
 await page.getByRole('button',{name:'Open project '+name,exact:true}).click();await page.getByRole('textbox',{name:'Project name',exact:true}).waitFor();
 project=await action('Mark delivered',`/projects/${project.uid}/actions/deliver/`);assert.equal(project.state,'delivered');
 for(const viewport of COMMAND_CENTER_LAYOUT_VIEWPORTS){const ctx=await browser.newContext({viewport:{width:viewport.width,height:viewport.height},hasTouch:viewport.pointer==='coarse',isMobile:viewport.pointer==='coarse'}),responsive=await ctx.newPage();await responsive.goto(`${origin}/projects/projects/${project.uid}`);await responsive.getByRole('textbox',{name:'Project name',exact:true}).waitFor();for(const mode of ['light','dark']){await responsive.evaluate(async({mode,path})=>(await import(path)).applyBaseTestTheme(mode),{mode,path:'/@fs/'+process.cwd()+'/tests/erp/base/support/theme.ts'});await assertCommandCenterPageLayout(responsive,{viewports:[viewport]});}await responsive.screenshot({path:`/tmp/projects-${viewport.width}.png`,fullPage:true});await ctx.close();}
 project=await action('Close project',`/projects/${project.uid}/actions/close/`);assert.equal(project.state,'closed');assert.equal(await page.getByRole('textbox',{name:'Project name',exact:true}).isDisabled(),true);
 await page.getByRole('button',{name:'Back to list',exact:true}).click();await page.getByRole('button',{name:'Create from service order',exact:true}).click();
 await page.getByRole('textbox',{name:'Project name',exact:true}).fill('Sold delivery '+crypto.randomUUID().slice(0,8));await choose('Service order',fixture.order.name);
 project=await save('projects','from-sales/');assert.equal(project.source_order_uid,fixture.order.uid);project=await action('Start project',`/projects/${project.uid}/actions/start/`);
 const tasks=await context.request.get(`${origin}/api/projects/v1/tasks/?project_uid=${project.uid}`);const sourceTask=(await tasks.json()).items[0];
 await page.getByRole('button',{name:sourceTask.name+' · To do',exact:true}).click();await page.getByRole('textbox',{name:'Task title',exact:true}).waitFor();task=await action('Complete task',`/tasks/${sourceTask.uid}/state/`);
 await page.getByRole('button',{name:'Open project '+project.name,exact:true}).click();await page.getByRole('textbox',{name:'Project name',exact:true}).waitFor();project=await action('Mark delivered',`/projects/${project.uid}/actions/deliver/`);
 await page.getByRole('button',{name:'Create invoice',exact:true}).click();await page.getByRole('textbox',{name:'Invoice reference',exact:true}).fill('DELIVERY-'+crypto.randomUUID().slice(0,8).toUpperCase());await page.getByRole('textbox',{name:'Tax (%)',exact:true}).fill('20');project=await confirm(`/projects/${project.uid}/bill/`);assert.equal(project.state,'closed');assert.ok(project.invoice_uid);
 assert.equal(otherCalls,0);await page.unroute(/\/api\/(crm|sales|catalog|finance)\//);
 await page.getByRole('button',{name:'Open invoice '+project.invoice_name,exact:true}).click();await page.waitForURL(`**/finance/invoices/${project.invoice_uid}`);await page.getByRole('textbox',{name:'Reference',exact:true}).waitFor();assert.equal(await page.getByRole('textbox',{name:'Reference',exact:true}).inputValue(),project.invoice_name);
 await page.goto(origin+'/projects/projects/new');
 await page.getByRole('textbox',{name:'Project name',exact:true}).fill('Recover delivery '+crypto.randomUUID().slice(0,8));
 await choose('Customer',fixture.party_name);await choose('Operating company',fixture.company_name);
 let attempts=0,saved;
 await page.route('**/api/projects/v1/projects/',async route=>{if(route.request().method()!=='POST')return route.continue();attempts++;const response=await route.fetch();assert.equal(response.status(),201);saved=await response.json();await route.abort('failed');});
 await page.getByRole('button',{name:'Save record',exact:true}).click();await page.getByRole('button',{name:'Check saved record',exact:true}).click();await page.waitForURL(`**/projects/projects/${saved.uid}`);assert.equal(attempts,1);
 await page.unroute('**/api/projects/v1/projects/');
 assert.deepEqual(errors,[]);
 console.log('PASS: real local independent project/task creation, assignment, conflict reload, effort and reversal, uncertain creation recovered without replay, dirty guards, delivery freeze, service order to delivery to Finance invoice, module transport isolation and six viewports in both themes');
}finally{await browser.close();}
