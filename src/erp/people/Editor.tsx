import {useEffect,useRef,useState} from "react";
import {Button,Input,Textarea} from "@dev-mainsequence/command-center-sdk/controls";
import {ApplicationCard,ApplicationPageStack} from "@dev-mainsequence/command-center-sdk/layout";
import {EntitySummary,ResourceActionConfirmationDialog,ResourceDetailShell} from "@dev-mainsequence/command-center-sdk/views";
import {FormField} from "../FormField";
import {ApiError,PeopleApi,ROOT,type WorkforceRecord,type DeliveryTask} from "./api";
import {PrivateTerms} from "./PrivateTerms";
import {Reference} from "./Reference";

type Resource='employees'|'departments'|'absences';
type Draft={name:string;description:string;person_uid:string;operating_company_uid:string;department_uid:string;job_title:string;start_date:string;end_date:string;employee_uid:string};
const today=()=>new Date().toISOString().slice(0,10);
const empty=():Draft=>({name:'',description:'',person_uid:'',operating_company_uid:'',department_uid:'',job_title:'',start_date:today(),end_date:'',employee_uid:new URLSearchParams(window.location.search).get('employee')??''});
const human=(value:string)=>value.replace(/^./,c=>c.toUpperCase());
const labels={employees:'Employees',departments:'Departments',absences:'Absence requests'};
export function Editor({api,resource,uid,canWrite,canManage,projectsEnabled,actorUid,navigate}:{api:PeopleApi;resource:Resource;uid:string;canWrite:boolean;canManage:boolean;projectsEnabled:boolean;actorUid:string;navigate:(path:string)=>void}) {
 const employee=resource==='employees',department=resource==='departments',absence=resource==='absences',creating=uid==='new';
 const [record,setRecord]=useState<WorkforceRecord|null>(null),[draft,setDraft]=useState<Draft>(empty),[parent,setParent]=useState<WorkforceRecord|null>(null);
 const [loading,setLoading]=useState(!creating),[pending,setPending]=useState(false),[dirty,setDirty]=useState(false),[blocked,setBlocked]=useState(false),[error,setError]=useState(''),[reload,setReload]=useState(0);
 const [dialog,setDialog]=useState<string|null>(null),[leave,setLeave]=useState<{resume:()=>void}|null>(null),[note,setNote]=useState(''),[taskUid,setTaskUid]=useState(''),[task,setTask]=useState<DeliveryTask|null>(null),[lastTask,setLastTask]=useState<DeliveryTask|null>(null);
 const requestUid=useRef(crypto.randomUUID()),state=useRef({dirty:false,pending:false});
 const apply=(row:WorkforceRecord|null)=>{setRecord(row);setDraft(row?Object.fromEntries(Object.keys(empty()).map(key=>[key,String(row[key]??'')])) as Draft:empty());setDirty(false);state.current.dirty=false;setBlocked(false);};
 const change=(patch:Partial<Draft>)=>{setDraft(d=>({...d,...patch}));setDirty(true);state.current.dirty=true;};
 useEffect(()=>{const guard=(event:Event)=>{if(state.current.pending||state.current.dirty){event.preventDefault();if(!state.current.pending)setLeave((event as CustomEvent<{resume:()=>void}>).detail);}};const unload=(event:BeforeUnloadEvent)=>{if(state.current.pending||state.current.dirty){event.preventDefault();event.returnValue='';}};window.addEventListener('crm:before-navigate',guard);window.addEventListener('beforeunload',unload);return()=>{window.removeEventListener('crm:before-navigate',guard);window.removeEventListener('beforeunload',unload);};},[]);
 useEffect(()=>{const abort=new AbortController();setError('');if(creating){apply(null);setLoading(false);return;}setLoading(true);void api.request<WorkforceRecord>({path:`${ROOT}/${resource}/${uid}/`,signal:abort.signal}).then(row=>{if(!abort.signal.aborted)apply(row);}).catch(cause=>{if(!abort.signal.aborted)setError(cause.message);}).finally(()=>{if(!abort.signal.aborted)setLoading(false);});return()=>abort.abort();},[api,resource,uid,reload]);
 useEffect(()=>{setParent(null);if(!absence||!draft.employee_uid)return;const abort=new AbortController();void api.request<WorkforceRecord>({path:`${ROOT}/employees/${draft.employee_uid}/`,signal:abort.signal}).then(row=>{if(!abort.signal.aborted)setParent(row);}).catch(cause=>{if(!abort.signal.aborted)setError(cause.message);});return()=>abort.abort();},[api,absence,draft.employee_uid,reload,record?.version]);
 useEffect(()=>{setTask(null);if(!taskUid)return;const abort=new AbortController();void api.request<DeliveryTask>({path:`${ROOT}/project-tasks/${taskUid}/`,signal:abort.signal}).then(row=>{if(!abort.signal.aborted){setTask(row);if(blocked)setLastTask(row);}}).catch(cause=>{if(!abort.signal.aborted)setError(cause.message);});return()=>abort.abort();},[api,taskUid,reload]);
 const locked=!canWrite||pending||blocked||!!record&&(absence?record.state!=='draft':record.state!=='active');
 const unknownStart = employee && record?.start_date === null;
 const selectedEmployee = parent?.uid === draft.employee_uid ? parent : null;
 const canSave = !locked && (absence
   ? !!selectedEmployee?.start_date
   : !!draft.operating_company_uid && (!employee || (!!draft.person_uid && !!draft.start_date)));
 const operation=async(job:()=>Promise<WorkforceRecord>,created=false)=>{if(state.current.pending||blocked)return;state.current.pending=true;setPending(true);setError('');try{const row=await job();apply(row);setDialog(null);setNote('');state.current.pending=false;if(created)navigate(`/people/${resource}/${row.uid}`);}catch(cause){const uncertain=!(cause instanceof ApiError)||cause.status>=500;setError(`${cause instanceof Error?cause.message:'Request failed'}${uncertain?' The result is uncertain. Check the saved record before trying again.':''}`);if(uncertain||cause instanceof ApiError&&cause.status===409)setBlocked(true);}finally{state.current.pending=false;setPending(false);}};
 const save=()=>operation(()=>{
  const data=department?{name:draft.name,description:draft.description,operating_company_uid:draft.operating_company_uid}:employee?{person_uid:draft.person_uid,operating_company_uid:draft.operating_company_uid,department_uid:draft.department_uid||null,job_title:draft.job_title,start_date:draft.start_date,end_date:draft.end_date||null}:{name:draft.name,employee_uid:draft.employee_uid,start_date:draft.start_date,end_date:draft.end_date,expected_employee_version:record?.employee_version??parent!.version};
  return api.request<WorkforceRecord>({path:`${ROOT}/${resource}/${record?record.uid+'/':''}`,method:record?'PUT':'POST',body:{...data,...(record?{expected_version:record.version}:{request_uid:requestUid.current})}});
 },creating);
 const confirm=()=>operation(async()=>{
  if(dialog==='staff'){
   const result=await api.request<{employee:WorkforceRecord;task:DeliveryTask}>({path:`${ROOT}/employees/${uid}/staff/`,method:'POST',body:{expected_version:record!.version,task_uid:task!.uid,expected_task_version:task!.version,expected_project_version:task!.project_version}});setLastTask(result.task);return result.employee;
  }
  return api.request<WorkforceRecord>({path:`${ROOT}/${resource}/${uid}/actions/${dialog}/`,method:'POST',body:{expected_version:record!.version,...(absence?{expected_employee_version:record!.employee_version,note}:{})}});
 });
 const checkSaved=async()=>{try{const row=await api.request<WorkforceRecord>({path:`${ROOT}/${resource}/${requestUid.current}/`});apply(row);navigate(`/people/${resource}/${row.uid}`);}catch(cause){if(cause instanceof ApiError&&cause.status===404){setBlocked(false);setError('No record was found for this attempt. You can retry with the same reference.');}else setError(cause instanceof Error?cause.message:'Could not check saved record');}};
 const actionLabels:Record<string,string>={archive:'Archive record',restore:'Restore record',submit:'Submit request',approve:'Approve request',reject:'Reject request',cancel:'Cancel request',staff:'Assign delivery task'};
 const actions=absence?record?.state==='draft'&&canWrite?['submit','cancel']:record?.state==='submitted'?[...(canManage&&record.created_by_uid!==actorUid?['approve','reject']:[]),...(canWrite?['cancel']:[])]:record?.state==='approved'&&canManage?['cancel']:[]:canManage&&record?[record.state==='active'?'archive':'restore']:[];
 const title=creating?(employee?'New employee':department?'New department':'New absence request'):record?.name??labels[resource];
 return <><ResourceDetailShell loading={loading} error={!creating&&!record?error||null:null} breadcrumbs={[{id:resource,label:labels[resource],onSelect:()=>navigate(`/people/${resource}`)},{id:uid,label:title}]} headerActions={<><Button onClick={()=>navigate(`/people/${resource}`)}>Back to list</Button><Button onClick={()=>navigate(`/docs/people/${resource}/`)}>Help</Button></>} summary={record?<EntitySummary summary={{entity:{id:record.uid,type:resource,title:record.name},badges:[{key:'state',label:human(record.state),tone:record.state==='approved'?'success':'neutral'}],inline_fields:[{key:'context',label:absence?'Employee':'Company',value:absence?record.employee_name:record.company_name},{key:'version',label:'Version',value:record.version}],highlight_fields:absence?[{key:'days',label:'Calendar days',value:record.calendar_days}]:department?[{key:'members',label:'Active employees',value:record.active_members}]:[],stats:[]}}/>:null}>
 {!loading&&(creating||record)&&<ApplicationPageStack>
 {error&&<ApplicationCard><p role="alert">{error}</p>{blocked&&(record?<Button onClick={()=>{setDialog(null);setReload(n=>n+1);}}>Reload saved record</Button>:<Button onClick={()=>void checkSaved()}>Check saved record</Button>)}</ApplicationCard>}
 {record&&actions.length>0&&<ApplicationCard><ApplicationPageStack>{actions.map(action=><Button key={action} disabled={pending||blocked||dirty} onClick={()=>{setError('');setDialog(action);}}>{actionLabels[action]}</Button>)}</ApplicationPageStack></ApplicationCard>}
 {absence&&record?.state==='submitted'&&record.created_by_uid===actorUid&&<ApplicationCard><p>A different authorized person must approve or reject this request.</p></ApplicationCard>}
 <ApplicationCard header={<h2>{employee?'Employee details':department?'Department details':'Absence details'}</h2>}><form onSubmit={event=>{event.preventDefault();if(canSave)void save();}}><ApplicationPageStack>
 {employee?<FormField label="Person" help="Choose the employee’s existing person record in Business Directory." required disabled={locked||!!record}>
  <Reference api={api} resource="people" label="Person" value={draft.person_uid} selectedLabel={record?.person_uid===draft.person_uid?record?.name:undefined} onChange={value=>change({person_uid:value})}/>
 </FormField>:<FormField label={department?'Department name':'Request description'}
  help={department?'Enter the department name as it should appear in employee records.':'Give the request a short, neutral title. Keep personal and medical details out.'}
  required disabled={locked}>
  <Input placeholder={department?'e.g. Customer Support':'e.g. Annual leave'} required maxLength={200} value={draft.name} onChange={event=>change({name:event.target.value})}/>
 </FormField>}
 {!absence&&<FormField label="Operating company" help={employee?'Choose the company that employs this person.':'Choose the company this department belongs to.'} required disabled={locked||!!record}>
  <Reference api={api} resource="companies" label="Operating company" value={draft.operating_company_uid} selectedLabel={record?.operating_company_uid===draft.operating_company_uid?record?.company_name:undefined} onChange={value=>change({operating_company_uid:value,department_uid:''})}/>
 </FormField>}
 {department&&<FormField label="Description" help="Briefly describe what this department does." disabled={locked}>
  <Textarea placeholder="e.g. Handles customer questions and support requests." maxLength={2000} value={draft.description} onChange={event=>change({description:event.target.value})}/>
 </FormField>}
 {employee&&<>
  <FormField label="Department" help="Choose an active department in the selected operating company, if applicable." disabled={locked||!draft.operating_company_uid}>
   <Reference api={api} resource="departments" label="Department" optional companyUid={draft.operating_company_uid} value={draft.department_uid} selectedLabel={record?.department_uid===draft.department_uid?record?.department_name:undefined} onChange={value=>change({department_uid:value})}/>
  </FormField>
  <FormField label="Job title" help="Enter the person’s role with this operating company." disabled={locked}>
   <Input placeholder="e.g. Support specialist" maxLength={200} value={draft.job_title} onChange={event=>change({job_title:event.target.value})}/>
  </FormField>
  <p>This employment record does not create a login or grant access.</p>
 </>}
 {absence&&<>
  <FormField label="Employee" help="Choose the employment record for the person who will be away." required disabled={locked||!!record}>
   <Reference api={api} resource="employees" label="Employee" value={draft.employee_uid} selectedLabel={record?.employee_uid===draft.employee_uid?record?.employee_name:parent?.uid===draft.employee_uid?parent?.name:undefined} onChange={value=>change({employee_uid:value})}/>
  </FormField>
  {selectedEmployee?.start_date===null&&<>
   <p role="status">This employee’s start date is unknown. Save the verified start date on the employee record before requesting an absence.</p>
   <Button type="button" onClick={()=>navigate(`/people/employees/${selectedEmployee.uid}`)}>Open employee {selectedEmployee.name}</Button>
  </>}
  <p>Dates count inclusive calendar days. No leave balance or working-day entitlement is calculated. Avoid private or medical details in the description.</p>
 </>}
 {!department&&<>
  <FormField label="Start date" help={absence?'Choose the first calendar day the employee will be away.':'Choose the first day of employment with this company.'}
    description={unknownStart ? (draft.start_date
      ? 'Save the verified start date before requesting an absence or assigning delivery work.'
      : 'Start date unknown. A verified date is required for absence requests and delivery assignments.') : undefined}
    required disabled={locked}>
   <Input type="date" required value={draft.start_date} onChange={event=>change({start_date:event.target.value})}/>
  </FormField>
  <FormField label="End date" help={absence?'Choose the last calendar day away. Use the start date for a one-day absence.':'Enter the last day of employment if known. Leave blank for ongoing employment.'} required={absence} disabled={locked}>
   <Input type="date" required={absence} value={draft.end_date} onChange={event=>change({end_date:event.target.value})}/>
  </FormField>
 </>}
 {!locked&&<Button type="submit" variant="primary" pending={pending} disabled={!canSave}>Save record</Button>}
 </ApplicationPageStack></form></ApplicationCard>
 {employee&&record&&record.uid===uid&&!dirty&&!blocked&&<PrivateTerms key={JSON.stringify([actorUid,uid,record.operating_company_uid])} api={api} employee={record} />}
 {employee&&record&&<ApplicationCard header={<h2>Workforce actions</h2>}><ApplicationPageStack>
 {canWrite&&record.state==='active'&&<Button disabled={pending||blocked||unknownStart} onClick={()=>navigate(`/people/absences/new?employee=${uid}`)}>New absence request</Button>}
 {canManage&&projectsEnabled&&record.state==='active'&&<>
  <FormField label="Delivery task" help="Choose an editable task in the employee’s operating company." disabled={pending||blocked||dirty||unknownStart}>
   <Reference api={api} resource="tasks" label="Delivery task" value={taskUid} selectedLabel={task?.uid===taskUid?task?.name:undefined} onChange={setTaskUid}/>
  </FormField>
  {task&&<p>{task.project_name} · {task.name} · Current assignee: {task.assignee_name||'Unassigned'}</p>}
  <Button disabled={pending||blocked||dirty||unknownStart||!task} onClick={()=>{setError('');setDialog('staff');}}>Assign delivery task</Button>
  <p>Assignment does not reserve capacity or check absence dates.</p>
 </>}
 {lastTask&&<><p>Task assignment: {lastTask.assignee_name||'Unassigned'}</p><Button onClick={()=>navigate(`/projects/tasks/${lastTask.uid}`)}>Open delivery task {lastTask.name}</Button></>}
 </ApplicationPageStack></ApplicationCard>}
 {absence&&record&&<ApplicationCard header={<h2>Decision history</h2>}><ApplicationPageStack>{record.decision_at?<><p>Decision recorded {new Date(record.decision_at).toLocaleString()}</p><p>{record.decision_note||'No decision note entered.'}</p></>:<p>No approval or rejection recorded.</p>}{record.cancellation_reason&&<p>Cancellation reason: {record.cancellation_reason}</p>}<Button onClick={()=>navigate(`/people/employees/${record.employee_uid}`)}>Open employee {record.employee_name}</Button></ApplicationPageStack></ApplicationCard>}
 </ApplicationPageStack>}
 </ResourceDetailShell>
 <ResourceActionConfirmationDialog open={!!leave} title="Discard unsaved changes?" actionLabel="Discard changes" confirmButtonLabel="Discard and leave" confirmationValue="" onConfirmationValueChange={()=>{}} onClose={()=>setLeave(null)} onConfirm={()=>{const intent=leave;state.current.dirty=false;setDirty(false);setLeave(null);intent?.resume();}} description="Your unsaved workforce details will be lost."/>
 <ResourceActionConfirmationDialog open={!!dialog} title={dialog?actionLabels[dialog]:''} actionLabel={dialog?actionLabels[dialog]:''} confirmButtonLabel="Continue" confirmationValue="" onConfirmationValueChange={()=>{}} onClose={()=>{if(!pending)setDialog(null);}} onConfirm={confirm} pending={pending} confirmDisabled={blocked||dialog==='staff'&&!task||['reject','cancel'].includes(dialog??'')&&!note.trim()} error={error||undefined} description={dialog==='staff'?'Assign this employee’s person to the selected delivery task. Both saved records must still match the versions shown.':dialog==='submit'?'Submit the saved dates for another authorized person to decide. Submitted requests cannot be edited.':'Apply this action to the saved workforce record.'}>
 {absence&&dialog&&dialog!=='submit'&&<FormField label="Decision or cancellation note" help="Explain the decision in a short note for the request history." required={dialog==='reject'||dialog==='cancel'} disabled={pending}>
  <Textarea placeholder={dialog==='cancel'?'e.g. The employee requested different dates.':dialog==='reject'?'e.g. Please request different dates to allow coverage.':'e.g. Coverage confirmed with the team.'} maxLength={1000} value={note} onChange={event=>setNote(event.target.value)}/>
 </FormField>}
 {dialog==='staff'&&task&&<p>{task.project_name} · {task.name} · Current assignee: {task.assignee_name||'Unassigned'}</p>}
 </ResourceActionConfirmationDialog>
 </>;
}
