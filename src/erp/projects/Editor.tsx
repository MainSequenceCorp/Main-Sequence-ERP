import {useEffect,useRef,useState} from "react";
import {Button,Input,Textarea} from "@dev-mainsequence/command-center-sdk/controls";
import {ApplicationCard,ApplicationPageStack} from "@dev-mainsequence/command-center-sdk/layout";
import {EntitySummary,ResourceActionConfirmationDialog,ResourceDetailShell} from "@dev-mainsequence/command-center-sdk/views";
import {FormField} from "../FormField";
import {ApiError,ProjectsApi,ROOT,type DeliveryRecord,type SourceOrder,type TimeEntry,type Page} from "./api";
import {Reference} from "./Reference";

type Draft={name:string;description:string;customer_uid:string;operating_company_uid:string;start_date:string;due_date:string;project_uid:string;assignee_party_uid:string;estimate_minutes:string};
const empty=():Draft=>({name:'',description:'',customer_uid:'',operating_company_uid:'',start_date:'',due_date:'',project_uid:new URLSearchParams(window.location.search).get('project')??'',assignee_party_uid:'',estimate_minutes:'0'});
const human=(value:string)=>value==='todo'?'To do':value.replaceAll('_',' ').replace(/^./,c=>c.toUpperCase());
const today=()=>new Date().toISOString().slice(0,10);
export function Editor({api,resource,uid,canWrite,canManage,financeEnabled,navigate}:{api:ProjectsApi;resource:'projects'|'tasks';uid:string;canWrite:boolean;canManage:boolean;financeEnabled:boolean;navigate:(path:string)=>void}) {
 const project=resource==='projects',creating=uid==='new'||uid==='from-sales',fromSales=uid==='from-sales',title=project?'Projects':'Delivery tasks';
 const [record,setRecord]=useState<DeliveryRecord|null>(null),[draft,setDraft]=useState<Draft>(empty),[parent,setParent]=useState<DeliveryRecord|null>(null),[sourceUid,setSourceUid]=useState(''),[source,setSource]=useState<SourceOrder|null>(null);
 const [loading,setLoading]=useState(!creating),[pending,setPending]=useState(false),[dirty,setDirty]=useState(false),[blocked,setBlocked]=useState(false),[error,setError]=useState(''),[reload,setReload]=useState(0);
 const [dialog,setDialog]=useState<string|null>(null),[leave,setLeave]=useState<{resume:()=>void}|null>(null),[reason,setReason]=useState(''),[timePage,setTimePage]=useState<Page<TimeEntry>|null>(null),[taskPage,setTaskPage]=useState<Page<DeliveryRecord>|null>(null),[selectedTime,setSelectedTime]=useState<TimeEntry|null>(null),[historyLoading,setHistoryLoading]=useState(false);
 const [effortDirty,setEffortDirty]=useState(false);
 const [workDate,setWorkDate]=useState(today),[minutes,setMinutes]=useState(''),[workDescription,setWorkDescription]=useState(''),[invoiceName,setInvoiceName]=useState(''),[invoiceDate,setInvoiceDate]=useState(today),[invoiceDue,setInvoiceDue]=useState(today),[tax,setTax]=useState('0');
 const requestUid=useRef(crypto.randomUUID()),timeUid=useRef(crypto.randomUUID()),invoiceUid=useRef(crypto.randomUUID()),state=useRef({dirty:false,pending:false});
 const apply=(row:DeliveryRecord|null)=>{setRecord(row);setEffortDirty(false);setMinutes('');setWorkDescription('');setDraft(row?Object.fromEntries(Object.keys(empty()).map(key=>[key,String(row[key]??'')])) as Draft:empty());setDirty(false);state.current.dirty=false;setBlocked(false);};
 const markEffort=()=>{setEffortDirty(true);state.current.dirty=true;};
 const mark=()=>{setDirty(true);state.current.dirty=true;};
 const change=(patch:Partial<Draft>)=>{setDraft(current=>({...current,...patch}));mark();};
 useEffect(()=>{const guard=(event:Event)=>{if(state.current.pending||state.current.dirty){event.preventDefault();if(!state.current.pending)setLeave((event as CustomEvent<{resume:()=>void}>).detail);}};const unload=(event:BeforeUnloadEvent)=>{if(state.current.pending||state.current.dirty){event.preventDefault();event.returnValue='';}};window.addEventListener('crm:before-navigate',guard);window.addEventListener('beforeunload',unload);return()=>{window.removeEventListener('crm:before-navigate',guard);window.removeEventListener('beforeunload',unload);};},[]);
 useEffect(()=>{const abort=new AbortController();setError('');if(creating){apply(null);setLoading(false);return;}setLoading(true);void api.request<DeliveryRecord>({path:`${ROOT}/${resource}/${uid}/`,signal:abort.signal}).then(row=>{if(!abort.signal.aborted)apply(row);}).catch(cause=>{if(!abort.signal.aborted)setError(cause.message);}).finally(()=>{if(!abort.signal.aborted)setLoading(false);});return()=>abort.abort();},[api,resource,uid,reload]);
 useEffect(()=>{setParent(null);if(project||!draft.project_uid)return;const abort=new AbortController();void api.request<DeliveryRecord>({path:`${ROOT}/projects/${draft.project_uid}/`,signal:abort.signal}).then(row=>{if(!abort.signal.aborted)setParent(row);}).catch(cause=>{if(!abort.signal.aborted)setError(cause.message);});return()=>abort.abort();},[api,draft.project_uid,project,reload,record?.version]);
 useEffect(()=>{setSource(null);if(!sourceUid)return;const abort=new AbortController();void api.request<SourceOrder>({path:`${ROOT}/sales-orders/${sourceUid}/`,signal:abort.signal}).then(row=>{if(!abort.signal.aborted)setSource(row);}).catch(cause=>{if(!abort.signal.aborted)setError(cause.message);});return()=>abort.abort();},[api,sourceUid]);
 const loadHistory=async(index=0)=>{setHistoryLoading(true);try{if(project)setTaskPage(await api.request<Page<DeliveryRecord>>({path:`${ROOT}/tasks/`,query:{project_uid:uid,page_index:index,page_size:25}}));else setTimePage(await api.request<Page<TimeEntry>>({path:`${ROOT}/tasks/${uid}/time/`,query:{page_index:index,page_size:25}}));}catch(cause){setError(cause instanceof Error?cause.message:'History could not load');}finally{setHistoryLoading(false);}};
 useEffect(()=>{if(record)void loadHistory();},[record?.uid,record?.version]);
 const writableParent=project?!record||['planned','active'].includes(record.state):parent&&['planned','active'].includes(parent.state);
 const locked=!canWrite||pending||blocked||!writableParent||!project&&!!record&&['done','cancelled'].includes(record.state);
 const operation=async(job:()=>Promise<DeliveryRecord>,created=false)=>{if(state.current.pending||blocked)return;state.current.pending=true;setPending(true);setError('');try{const row=await job();apply(row);setDialog(null);setReason('');state.current.pending=false;if(created)navigate(`/projects/${resource}/${row.uid}`);}catch(cause){const uncertain=!(cause instanceof ApiError)||cause.status>=500;setError(`${cause instanceof Error?cause.message:'Request failed'}${uncertain?' The result is uncertain. Check the saved record before trying again.':''}`);if(uncertain||cause instanceof ApiError&&cause.status===409)setBlocked(true);}finally{state.current.pending=false;setPending(false);}};
 const save=()=>operation(()=>{
   const body=fromSales?{request_uid:requestUid.current,order_uid:source!.uid,expected_order_version:source!.version,name:draft.name,due_date:draft.due_date||null}:project?{name:draft.name,description:draft.description,customer_uid:draft.customer_uid,operating_company_uid:draft.operating_company_uid,start_date:draft.start_date||null,due_date:draft.due_date||null,...(record?{expected_version:record.version}:{request_uid:requestUid.current})}:{name:draft.name,description:draft.description,project_uid:draft.project_uid,assignee_party_uid:draft.assignee_party_uid||null,due_date:draft.due_date||null,estimate_minutes:Number(draft.estimate_minutes),expected_project_version:record?.project_version??parent!.version,...(record?{expected_version:record.version}:{request_uid:requestUid.current})};
   return api.request<DeliveryRecord>({path:fromSales?`${ROOT}/projects/from-sales/`:`${ROOT}/${resource}/${record?record.uid+'/':''}`,method:record?'PUT':'POST',body});
 },creating);
 const confirm=()=>operation(async()=>{
   if(dialog==='log-time'){const result=await api.request<{task:DeliveryRecord}>({path:`${ROOT}/tasks/${uid}/time/`,method:'POST',body:{request_uid:timeUid.current,expected_task_version:record!.version,expected_project_version:record!.project_version,work_date:workDate,minutes:Number(minutes),description:workDescription}});timeUid.current=crypto.randomUUID();setMinutes('');setWorkDescription('');return result.task;}
   if(dialog==='void-time'){const result=await api.request<{task:DeliveryRecord}>({path:`${ROOT}/time-entries/${selectedTime!.uid}/void/`,method:'POST',body:{expected_version:selectedTime!.version,expected_task_version:record!.version,expected_project_version:record!.project_version,reason}});return result.task;}
   if(dialog==='bill')return api.request<DeliveryRecord>({path:`${ROOT}/projects/${uid}/bill/`,method:'POST',body:{request_uid:invoiceUid.current,expected_version:record!.version,name:invoiceName,document_date:invoiceDate,due_date:invoiceDue,tax_rate:tax}});
   return api.request<DeliveryRecord>({path:project?`${ROOT}/projects/${uid}/actions/${dialog}/`:`${ROOT}/tasks/${uid}/state/`,method:'POST',body:project?{expected_version:record!.version}:{expected_version:record!.version,expected_project_version:record!.project_version,state:dialog}});
 });
 const checkSaved=async()=>{try{const row=await api.request<DeliveryRecord>({path:`${ROOT}/${resource}/${requestUid.current}/`});apply(row);navigate(`/projects/${resource}/${row.uid}`);}catch(cause){if(cause instanceof ApiError&&cause.status===404){setBlocked(false);setError('No record was found for this attempt. You can retry with the same reference.');}else setError(cause instanceof Error?cause.message:'Could not check saved record');}};
 const actionLabels:Record<string,string>={start:'Start project',deliver:'Mark delivered',close:'Close project',reopen:'Reopen project',cancel:'Cancel project',todo:'Reopen task',in_progress:'Start task',blocked:'Mark blocked',done:'Complete task',cancelled:'Cancel task','log-time':'Record effort','void-time':'Void effort',bill:'Create invoice'};
 const actions=project?record?.state==='planned'?['start','cancel']:record?.state==='active'?['deliver','cancel']:record?.state==='delivered'?['reopen','close']:[]:record&&['done','cancelled'].includes(record.state)?['todo']:['in_progress','blocked','done','cancelled'].filter(value=>value!==record?.state);
 const history=project?taskPage:timePage;
 return <><ResourceDetailShell loading={loading} error={!creating&&!record?error||null:null} breadcrumbs={[{id:resource,label:title,onSelect:()=>navigate(`/projects/${resource}`)},{id:uid,label:record?.name??(fromSales?'Create from service order':project?'New project':'New delivery task')}]} headerActions={<><Button onClick={()=>navigate(`/projects/${resource}`)}>Back to list</Button><Button onClick={()=>navigate(`/docs/projects/${resource}/`)}>Help</Button></>} summary={record?<EntitySummary summary={{entity:{id:record.uid,type:resource,title:record.name},badges:[{key:'state',label:human(record.state),tone:record.state==='done'||record.state==='delivered'?'success':'neutral'}],inline_fields:[{key:'context',label:project?'Customer':'Project',value:project?record.customer_name:record.project_name},{key:'version',label:'Version',value:record.version}],highlight_fields:[{key:'effort',label:'Recorded effort',value:`${record.recorded_minutes} minutes`}],stats:[]}}/>:null}>
 {!loading&&(creating||record)&&<ApplicationPageStack>
 {error&&<ApplicationCard><p role="alert">{error}</p>{blocked&&(record?<Button onClick={async()=>{setDialog(null);if(!project){try{await api.request<TimeEntry>({path:`${ROOT}/time-entries/${timeUid.current}/`});timeUid.current=crypto.randomUUID();}catch(cause){if(!(cause instanceof ApiError&&cause.status===404)){setError(cause instanceof Error?cause.message:'Could not reconcile effort');return;}}}setReload(n=>n+1);}}>Reload saved record</Button>:<Button onClick={()=>void checkSaved()}>Check saved record</Button>)}</ApplicationCard>}
 {record&&(project?canManage:canWrite&&writableParent)&&<ApplicationCard><ApplicationPageStack>{actions.map(action=><Button key={action} disabled={pending||blocked||dirty||effortDirty} onClick={()=>setDialog(action)}>{actionLabels[action]}</Button>)}</ApplicationPageStack></ApplicationCard>}
 <ApplicationCard header={<h2>{project?'Project details':'Delivery task details'}</h2>}><form onSubmit={e=>{e.preventDefault();void save();}}><ApplicationPageStack>
 <FormField label={project?'Project name':'Task title'}
  help={project?'Use a unique name that identifies the work.':'Use a short, action-oriented title for this piece of work.'}
  required disabled={locked}>
  <Input placeholder={project?'e.g. Warehouse onboarding':'e.g. Review onboarding checklist'} required maxLength={200} value={draft.name} onChange={e=>change({name:e.target.value})}/>
 </FormField>
 {fromSales?<>
  <FormField label="Service order" help="Choose a confirmed order made up of service items. The project uses its customer and operating company." required disabled={locked}>
   <Reference api={api} resource="orders" label="Service order" value={sourceUid} onChange={value=>{setSourceUid(value);setError('');mark();}}/>
  </FormField>
  {source&&<p>{source.customer_name} · {source.net_total} {source.currency_code}</p>}
  <p>Creates a planned project and one task per service line. Only confirmed orders containing service items are supported.</p>
 </>:<>
  <FormField label="Description" help={project?'Describe what the project will deliver.':'Describe the work and what counts as complete.'} disabled={locked}>
   <Textarea placeholder={project?'e.g. Set up the new warehouse and train its team.':'e.g. Confirm each setup step and document any gaps.'} maxLength={4000} value={draft.description} onChange={e=>change({description:e.target.value})}/>
  </FormField>
  {project?<>
   <FormField label="Customer" help="Choose the existing person or business entity receiving this work." required disabled={locked||!!record?.source_order_uid}>
    <Reference api={api} resource="parties" label="Customer" value={draft.customer_uid} selectedLabel={record?.customer_uid===draft.customer_uid?record?.customer_name:undefined} onChange={value=>change({customer_uid:value})}/>
   </FormField>
   <FormField label="Operating company" help="Choose the company responsible for delivering this project." required disabled={locked||!!record?.source_order_uid}>
    <Reference api={api} resource="companies" label="Operating company" value={draft.operating_company_uid} selectedLabel={record?.operating_company_uid===draft.operating_company_uid?record?.company_name:undefined} onChange={value=>change({operating_company_uid:value})}/>
   </FormField>
   <FormField label="Start date" help="Set the planned start if known. It can’t be later than the due date." disabled={locked}>
    <Input type="date" value={draft.start_date} onChange={e=>change({start_date:e.target.value})}/>
   </FormField>
  </>:<>
   <FormField label="Project" help="Choose the project this task belongs to. The project is fixed after saving." required disabled={!!record||pending||blocked}>
    <Reference api={api} resource="projects" label="Project" value={draft.project_uid} selectedLabel={record?.project_uid===draft.project_uid?record?.project_name:parent?.uid===draft.project_uid?parent?.name:undefined} onChange={value=>change({project_uid:value})}/>
   </FormField>
   <FormField label="Assignee" help="Choose an active person responsible for this task, or leave it unassigned." disabled={locked}>
    <Reference api={api} resource="people" label="Assignee" value={draft.assignee_party_uid} selectedLabel={record?.assignee_party_uid===draft.assignee_party_uid?record?.assignee_name:undefined} optional onChange={value=>change({assignee_party_uid:value})}/>
   </FormField>
   <FormField label="Estimate (minutes)" help="Enter the expected effort as a whole number of minutes. Use zero when there’s no estimate." required disabled={locked}>
    <Input placeholder="e.g. 90" type="number" min={0} max={1000000} step={1} value={draft.estimate_minutes} onChange={e=>change({estimate_minutes:e.target.value})}/>
   </FormField>
  </>}
 </>}
 <FormField label="Due date" help={project?'Set a target delivery date if known. It can’t precede the start date.':'Set a target completion date if known.'} disabled={locked}>
  <Input type="date" value={draft.due_date} onChange={e=>change({due_date:e.target.value})}/>
 </FormField>
 {!locked&&<Button type="submit" variant="primary" pending={pending} disabled={fromSales&&!source||!project&&!parent}>Save record</Button>}
 </ApplicationPageStack></form></ApplicationCard>
 {record&&<>
 {project&&<ApplicationCard header={<h2>Delivery tasks</h2>}><ApplicationPageStack><p>{Object.entries(record.task_counts).map(([s,count])=>`${human(s)}: ${count}`).join(' · ')||'No delivery tasks yet.'}</p>{canWrite&&writableParent&&<Button disabled={pending||blocked} onClick={()=>navigate(`/projects/tasks/new?project=${uid}`)}>New delivery task</Button>}{taskPage?.items.map(task=><Button key={task.uid} onClick={()=>navigate(`/projects/tasks/${task.uid}`)}>{task.name} · {human(task.state)}</Button>)}</ApplicationPageStack></ApplicationCard>}
 {!project&&<>
  <Button onClick={()=>navigate(`/projects/projects/${record.project_uid}`)}>Open project {record.project_name}</Button>
  {canWrite&&record.project_state==='active'&&record.state!=='cancelled'&&<ApplicationCard header={<h2>Record effort</h2>}><ApplicationPageStack>
   <FormField label="Work date" help="Choose the day you did the work. Future dates aren’t allowed." required disabled={pending||blocked}>
    <Input type="date" value={workDate} onChange={e=>{setWorkDate(e.target.value);markEffort();}}/>
   </FormField>
   <FormField label="Minutes" help="Enter the time spent on this entry in whole minutes, from 1 to 1,440." required disabled={pending||blocked}>
    <Input placeholder="e.g. 45" type="number" min={1} max={1440} step={1} value={minutes} onChange={e=>{setMinutes(e.target.value);markEffort();}}/>
   </FormField>
   <FormField label="Work performed" help="Summarize what you worked on during this time." required disabled={pending||blocked}>
    <Textarea placeholder="e.g. Reviewed the setup checklist with the warehouse team." maxLength={2000} value={workDescription} onChange={e=>{setWorkDescription(e.target.value);markEffort();}}/>
   </FormField>
   <Button disabled={pending||blocked||dirty||!minutes||!workDescription.trim()} onClick={()=>setDialog('log-time')}>Record effort</Button>
   <p>Effort does not calculate an invoice or employee pay.</p>
  </ApplicationPageStack></ApplicationCard>}
  <ApplicationCard header={<h2>Effort history</h2>}><ApplicationPageStack>{!timePage?.items.length?<p>No effort recorded.</p>:timePage.items.map(entry=><ApplicationCard key={entry.uid}><ApplicationPageStack><p>{entry.work_date} · {entry.minutes} minutes · {entry.state}</p><p>{entry.description}</p>{entry.void_reason&&<p>Void reason: {entry.void_reason}</p>}{canWrite&&entry.state==='recorded'&&record.project_state==='active'&&<Button disabled={pending||blocked||dirty} aria-label={`Void effort of ${entry.minutes} minutes recorded on ${entry.work_date}`} onClick={()=>{setSelectedTime(entry);setDialog('void-time');}}>Void effort</Button>}</ApplicationPageStack></ApplicationCard>)}</ApplicationPageStack></ApplicationCard>
 </>}
 {history&&history.pageInfo.totalItems>25&&<ApplicationCard><ApplicationPageStack><p>History page {history.pageInfo.pageIndex+1}</p><Button disabled={historyLoading||pending||!history.pageInfo.hasPreviousPage} onClick={()=>void loadHistory(history.pageInfo.pageIndex-1)}>Previous page</Button><Button disabled={historyLoading||pending||!history.pageInfo.hasNextPage} onClick={()=>void loadHistory(history.pageInfo.pageIndex+1)}>Next page</Button></ApplicationPageStack></ApplicationCard>}
 {record.source_order_uid&&<ApplicationCard header={<h2>Delivery and billing</h2>}><ApplicationPageStack><Button onClick={()=>navigate(`/sales/orders/${record.source_order_uid}`)}>Open Sales order {record.source_order_name}</Button>{record.invoice_uid?<Button onClick={()=>navigate(`/finance/invoices/${record.invoice_uid}`)}>Open invoice {record.invoice_name}</Button>:record.state==='delivered'&&canManage&&financeEnabled?<><p>Create one full draft invoice from the original service order. Recorded minutes do not change its commercial amount.</p><Button disabled={pending||blocked||dirty} onClick={()=>setDialog('bill')}>Create invoice</Button></>:<p>Complete delivery before creating an invoice here.</p>}</ApplicationPageStack></ApplicationCard>}
 </>}
 </ApplicationPageStack>}
 </ResourceDetailShell>
 <ResourceActionConfirmationDialog open={!!leave} title="Discard unsaved changes?" actionLabel="Discard changes" confirmButtonLabel="Discard and leave" confirmationValue="" onConfirmationValueChange={()=>{}} onClose={()=>setLeave(null)} onConfirm={()=>{const intent=leave;state.current.dirty=false;setDirty(false);setLeave(null);intent?.resume();}} description="Your unsaved delivery details will be lost."/>
 <ResourceActionConfirmationDialog open={!!dialog} title={dialog?actionLabels[dialog]:''} actionLabel={dialog?actionLabels[dialog]:''} confirmButtonLabel="Continue" confirmationValue="" onConfirmationValueChange={()=>{}} onClose={()=>{if(!pending)setDialog(null);}} onConfirm={confirm} pending={pending} confirmDisabled={blocked||dialog==='void-time'&&!reason.trim()||dialog==='bill'&&!invoiceName.trim()} error={error||undefined} description={dialog==='bill'?'Create a Finance draft invoice and close this delivered project. Finance handles posting and payments.':dialog==='deliver'?'All noncancelled tasks must be complete. Delivery freezes tasks and effort until an allowed reopen.':dialog==='void-time'?'Retain the entry and reason while removing these minutes from recorded effort.':dialog==='log-time'?'Record the work date and duration on this task.':'Apply this action to the saved record. Review the resulting status before continuing.'}>
 {dialog==='void-time'&&<FormField label="Reason" help="Explain why you’re removing these minutes from the total. The reason stays in the effort history." required disabled={pending}>
  <Textarea placeholder="e.g. This entry duplicated the morning session." maxLength={1000} value={reason} onChange={e=>setReason(e.target.value)}/>
 </FormField>}
 {dialog==='bill'&&<ApplicationPageStack>
  <FormField label="Invoice reference" help="Enter a unique reference for the draft invoice in Finance." required disabled={pending}>
   <Input placeholder="e.g. INV-1042" value={invoiceName} maxLength={64} onChange={e=>setInvoiceName(e.target.value)}/>
  </FormField>
  <FormField label="Invoice date" help="Choose the date to show on the invoice." required disabled={pending}>
   <Input type="date" value={invoiceDate} onChange={e=>setInvoiceDate(e.target.value)}/>
  </FormField>
  <FormField label="Invoice due date" help="Choose the date by which the customer should pay." required disabled={pending}>
   <Input type="date" value={invoiceDue} onChange={e=>setInvoiceDue(e.target.value)}/>
  </FormField>
  <FormField label="Tax (%)" help="Enter the applicable tax rate as a percentage. For 7.5%, enter 7.5." required disabled={pending}>
   <Input placeholder="e.g. 7.5" inputMode="decimal" value={tax} onChange={e=>setTax(e.target.value)}/>
  </FormField>
 </ApplicationPageStack>}
 </ResourceActionConfirmationDialog>
 </>;
}
