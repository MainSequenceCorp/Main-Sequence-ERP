import {useEffect,useRef,useState} from "react";
import {Button,Input,Textarea} from "@dev-mainsequence/command-center-sdk/controls";
import {ApplicationCard,ApplicationPageStack} from "@dev-mainsequence/command-center-sdk/layout";
import {EntitySummary,ResourceActionConfirmationDialog,ResourceDetailShell} from "@dev-mainsequence/command-center-sdk/views";
import {FormField} from "../FormField";
import {ApiError,CollaborationApi,ROOT,type Discussion,type Message,type Page,type Revision} from "./api";
import './discussion.css';

type Result={discussion:Discussion;message:Message};
export function Editor({api,uid,scope,projectUid,canWrite,navigate}:{api:CollaborationApi;uid:string;scope:'shared'|'projects';projectUid:string;canWrite:boolean;navigate:(path:string)=>void}) {
 const creating=uid==='new';
 const [record,setRecord]=useState<Discussion|null>(null),[name,setName]=useState(''),[description,setDescription]=useState('');
 const [messages,setMessages]=useState<Page<Message>|null>(null),[page,setPage]=useState(0),[messageBody,setMessageBody]=useState(''),[editing,setEditing]=useState<Message|null>(null);
 const [history,setHistory]=useState<{message:Message;page:Page<Revision>;index:number}|null>(null);
 const [loading,setLoading]=useState(!creating),[pending,setPending]=useState(false),[dirty,setDirty]=useState(false),[blocked,setBlocked]=useState(false),[error,setError]=useState(''),[reload,setReload]=useState(0);
 const [dialog,setDialog]=useState<string|null>(null),[retracting,setRetracting]=useState<Message|null>(null),[reason,setReason]=useState(''),[leave,setLeave]=useState<{resume:()=>void}|null>(null);
 const [uncertain,setUncertain]=useState<'discussion'|'message'|null>(null);
 const requestUid=useRef(crypto.randomUUID()),messageUid=useRef(crypto.randomUUID()),state=useRef({dirty:false,pending:false});
 const markDirty=()=>{setDirty(true);state.current.dirty=true;};
 const clearDirty=()=>{setDirty(false);state.current.dirty=false;};
 const apply=(row:Discussion)=>{setRecord(row);setName(row.name);setDescription(row.description);clearDirty();setBlocked(false);};
 const actualScope=record?.scope==='project'?'projects':record?'shared':scope;
 const selectedProject=record?.project_uid??projectUid;
 const listPath=`/collaboration/${actualScope}${actualScope==='projects'&&selectedProject?`?project=${encodeURIComponent(selectedProject)}`:''}`;
 const audience=actualScope==='projects'?'Authorized readers of this project who can access Collaboration':'Everyone who can read Collaboration';
 useEffect(()=>{const guard=(event:Event)=>{if(state.current.pending||state.current.dirty){event.preventDefault();if(!state.current.pending)setLeave((event as CustomEvent<{resume:()=>void}>).detail);}};const unload=(event:BeforeUnloadEvent)=>{if(state.current.pending||state.current.dirty){event.preventDefault();event.returnValue='';}};window.addEventListener('crm:before-navigate',guard);window.addEventListener('beforeunload',unload);return()=>{window.removeEventListener('crm:before-navigate',guard);window.removeEventListener('beforeunload',unload);};},[]);
 useEffect(()=>{if(creating)return;const abort=new AbortController();setLoading(true);setError('');void api.request<Discussion>({path:`${ROOT}/discussions/${uid}/`,signal:abort.signal}).then(row=>{if(!abort.signal.aborted)apply(row);}).catch(cause=>{if(!abort.signal.aborted){setRecord(null);setMessages(null);setHistory(null);setError(cause.message);}}).finally(()=>{if(!abort.signal.aborted)setLoading(false);});return()=>abort.abort();},[api,uid,reload]);
 useEffect(()=>{if(!record)return;const abort=new AbortController();setMessages(null);void api.request<Page<Message>>({path:`${ROOT}/discussions/${uid}/messages/`,query:{page_index:page},signal:abort.signal}).then(result=>{if(!abort.signal.aborted)setMessages(result);}).catch(cause=>{if(!abort.signal.aborted)setError(cause.message);});return()=>abort.abort();},[api,uid,page,record?.version,reload]);
 const reloadRecord=()=>{setDialog(null);setMessageBody('');setEditing(null);setHistory(null);setUncertain(null);clearDirty();setReload(n=>n+1);};
 const run=async(job:()=>Promise<Discussion|Result>,kind?:'discussion'|'message')=>{
  if(state.current.pending||blocked)return;state.current.pending=true;setPending(true);setError('');
  try {const result=await job();const row='discussion' in result?result.discussion:result;apply(row);setDialog(null);setMessageBody('');setEditing(null);setHistory(null);setPage(0);messageUid.current=crypto.randomUUID();setUncertain(null);state.current.pending=false;if(creating)navigate(`/collaboration/${row.scope==='project'?'projects':'shared'}/${row.uid}`);}
  catch(cause){const unknown=!(cause instanceof ApiError)||cause.status>=500;setError(`${cause instanceof Error?cause.message:'Request failed'}${unknown?' The result is uncertain. Check the saved record before trying again.':''}`);if(unknown||cause instanceof ApiError&&cause.status===409){setDialog(null);setBlocked(true);setUncertain(kind??null);}}
  finally{state.current.pending=false;setPending(false);}
 };
 const save=()=>run(()=>api.request<Discussion>({path:`${ROOT}/discussions/${record?uid+'/':''}`,method:record?'PUT':'POST',body:{name,description,...(record?{expected_version:record.version}:{request_uid:requestUid.current,scope:scope==='projects'?'project':'shared',project_uid:scope==='projects'?projectUid:null,audience:scope==='projects'?'authorized_project_readers':'collaboration_readers'})}}),creating?'discussion':undefined);
 const post=()=>run(()=>editing?api.request<Result>({path:`${ROOT}/messages/${editing.uid}/`,method:'PUT',body:{body:messageBody,expected_version:editing.version,expected_discussion_version:record!.version}}):api.request<Result>({path:`${ROOT}/discussions/${uid}/messages/`,method:'POST',body:{body:messageBody,expected_discussion_version:record!.version,request_uid:messageUid.current}}),editing?undefined:'message');
 const check=async()=>{setPending(true);try {if(uncertain==='discussion'){const row=await api.request<Discussion>({path:`${ROOT}/discussions/${requestUid.current}/`});apply(row);navigate(`/collaboration/${row.scope==='project'?'projects':'shared'}/${row.uid}`);}else{await api.request<Message>({path:`${ROOT}/messages/${messageUid.current}/`});messageUid.current=crypto.randomUUID();reloadRecord();}}catch(cause){if(cause instanceof ApiError&&cause.status===404){setBlocked(false);setUncertain(null);setError('No saved record was found for this attempt. Reload the discussion before retrying a message.');}else setError(cause instanceof Error?cause.message:'Could not check saved record');}finally{setPending(false);}};
 const loadHistory=async(message:Message,index=0)=>{setError('');try{const result=await api.request<Page<Revision>>({path:`${ROOT}/messages/${message.uid}/revisions/`,query:{page_index:index}});setHistory({message,page:result,index});}catch(cause){setHistory(null);setError(cause instanceof Error?cause.message:'History unavailable');}};
 const labels:Record<string,string>={close:'Close discussion',reopen:'Reopen discussion',archive:'Archive discussion',restore:'Restore discussion',create:'Create discussion',retract:'Retract message'};
 const confirm=()=>dialog==='create'?save():run(()=>dialog==='retract'?api.request<Result>({path:`${ROOT}/messages/${retracting!.uid}/retract/`,method:'POST',body:{reason,expected_version:retracting!.version,expected_discussion_version:record!.version}}):api.request<Discussion>({path:`${ROOT}/discussions/${uid}/actions/${dialog}/`,method:'POST',body:{expected_version:record!.version}}));
 const locked=pending||blocked||(!record?!canWrite:!record.can_edit);
 const title=creating?'New discussion':record?.name??'Discussion';
 return <><ResourceDetailShell contentVariant="plain" loading={loading} error={!creating&&!record?error||null:null} breadcrumbs={[{id:'list',label:actualScope==='projects'?'Project discussions':'Shared discussions',onSelect:()=>navigate(listPath)},{id:uid,label:title}]} headerActions={<><Button onClick={()=>navigate(listPath)}>Back to discussions</Button><Button onClick={()=>navigate(`/docs/collaboration/${actualScope}/`)}>Help</Button></>} summary={record?<EntitySummary summary={{entity:{id:uid,type:'discussion',title:record.name},badges:[{key:'state',label:record.state,tone:'neutral'}],inline_fields:[{key:'audience',label:'Audience',value:actualScope==='projects'?'Project readers':'Collaboration readers'},...(record.project_name?[{key:'project',label:'Project',value:record.project_name}]:[])],highlight_fields:[{key:'messages',label:'Messages',value:record.message_count}],stats:[]}}/>:null}>
 {!loading&&(creating||record)&&<ApplicationPageStack>
 {error&&<ApplicationCard><p role="alert">{error}</p>{blocked&&(uncertain?<Button disabled={pending} onClick={()=>void check()}>Check saved record</Button>:record?<Button onClick={reloadRecord}>Reload saved discussion</Button>:null)}</ApplicationCard>}
 <ApplicationCard header={<h2>Discussion details</h2>}><form onSubmit={event=>{event.preventDefault();if(creating)setDialog('create');else void save();}}><ApplicationPageStack>
 <FormField label="Subject" help="Use a short title that helps readers find this discussion later." required disabled={locked}>
  <Input placeholder="e.g. May launch checklist" required maxLength={200} value={name} onChange={e=>{setName(e.target.value);markDirty();}}/>
 </FormField>
 <FormField label="Description" help="Add background or explain what you want readers to discuss." disabled={locked}>
  <Textarea placeholder="e.g. Review launch tasks and flag anything still open." maxLength={2000} value={description} onChange={e=>{setDescription(e.target.value);markDirty();}}/>
 </FormField>
 <p>Audience: {audience}. This audience cannot be changed after creation.</p>
 {!locked&&<Button type="submit" variant="primary" disabled={!name.trim()||creating&&scope==='projects'&&!projectUid||!!messageBody} pending={pending}>{creating?'Create discussion':'Save discussion'}</Button>}
 {record?.project_uid&&<Button onClick={()=>navigate(`/projects/projects/${record.project_uid}`)}>Open project {record.project_name}</Button>}
 </ApplicationPageStack></form></ApplicationCard>
 {record?.can_manage&&<ApplicationCard><ApplicationPageStack>{(record.state==='open'?['close']:record.state==='closed'?['reopen','archive']:['restore']).map(action=><Button key={action} disabled={pending||blocked||dirty} onClick={()=>setDialog(action)}>{labels[action]}</Button>)}</ApplicationPageStack></ApplicationCard>}
 {record&&<ApplicationCard header={<h2>Messages</h2>}><ApplicationPageStack>
 <p>Newest messages appear first. Text is shared with the discussion audience; posting does not send email or notifications.</p>
 {!messages?<p role="status">Loading messages…</p>:messages.items.length===0?<p>No messages yet.</p>:messages.items.map(message=><ApplicationCard surface="nested" key={message.uid} header={<h3>{message.author_name} · Message {message.sequence}</h3>}><ApplicationPageStack>
 <p>{new Date(message.created_at).toLocaleString()}{message.version>1?` · Revised ${new Date(message.updated_at).toLocaleString()}`:''}</p>
 <p className="collaboration-message-body">{message.state==='retracted'?`Message retracted: ${message.retraction_reason}`:message.body}</p>
 {message.can_edit&&<Button disabled={pending||blocked||dirty} onClick={()=>{setEditing(message);setMessageBody(message.body);markDirty();}}>Edit message {message.sequence}</Button>}
 {message.can_retract&&<Button disabled={pending||blocked||dirty} onClick={()=>{setRetracting(message);setReason('');setDialog('retract');}}>Retract message {message.sequence}</Button>}
 {message.can_history&&<Button disabled={pending} onClick={()=>void loadHistory(message)}>History of message {message.sequence}</Button>}
 </ApplicationPageStack></ApplicationCard>)}
 {messages&&<><p>Page {page+1} · {messages.pageInfo.totalItems} messages</p><Button disabled={!messages.pageInfo.hasPreviousPage||pending} onClick={()=>setPage(n=>n-1)}>Newer messages</Button><Button disabled={!messages.pageInfo.hasNextPage||pending} onClick={()=>setPage(n=>n+1)}>Older messages</Button></>}
 {record.can_post?<form onSubmit={event=>{event.preventDefault();void post();}}><ApplicationPageStack>
  <FormField label={editing?'Edit message':'New message'} help="Everyone in this discussion’s audience can read your message." required disabled={pending||blocked||name!==record.name||description!==record.description}>
   <Textarea placeholder="e.g. The checklist is ready for review." required maxLength={8000} value={messageBody} onChange={e=>{setMessageBody(e.target.value);markDirty();}}/>
  </FormField>
  <Button type="submit" variant="primary" disabled={pending||blocked||!messageBody.trim()||name!==record.name||description!==record.description} pending={pending}>{editing?'Save message':'Post message'}</Button>
  {editing&&<Button disabled={pending||blocked} onClick={()=>{setEditing(null);setMessageBody('');clearDirty();}}>Cancel message edit</Button>}
 </ApplicationPageStack></form>:<p>Posting is unavailable. A discussion must be open and your access must allow changes.</p>}
 </ApplicationPageStack></ApplicationCard>}
 {history&&<ApplicationCard header={<h2>History of message {history.message.sequence}</h2>}><ApplicationPageStack><p>Prior text is available to the author and moderators who still have access to this discussion.</p>{history.page.items.map(item=><div key={item.uid}><h3>Revision {item.version} · {item.actor_name}</h3><p>{new Date(item.occurred_at).toLocaleString()} · {item.state}</p><p className="collaboration-message-body">{item.body||item.reason}</p></div>)}<Button disabled={!history.page.pageInfo.hasPreviousPage} onClick={()=>void loadHistory(history.message,history.index-1)}>Newer revisions</Button><Button disabled={!history.page.pageInfo.hasNextPage} onClick={()=>void loadHistory(history.message,history.index+1)}>Older revisions</Button><Button onClick={()=>setHistory(null)}>Close history</Button></ApplicationPageStack></ApplicationCard>}
 </ApplicationPageStack>}
 </ResourceDetailShell>
 <ResourceActionConfirmationDialog open={!!leave} title="Discard unsaved changes?" actionLabel="Discard changes" confirmButtonLabel="Discard and leave" confirmationValue="" onConfirmationValueChange={()=>{}} onClose={()=>setLeave(null)} onConfirm={()=>{const intent=leave;clearDirty();setLeave(null);intent?.resume();}} description="Your unsaved discussion or message text will be lost."/>
 <ResourceActionConfirmationDialog open={!!dialog} title={labels[dialog??'']??''} actionLabel={labels[dialog??'']??''} confirmButtonLabel={dialog==='create'?'Create for this audience':'Continue'} confirmationValue="" onConfirmationValueChange={()=>{}} onClose={()=>{if(!pending)setDialog(null);}} onConfirm={confirm} pending={pending} confirmDisabled={blocked||dialog==='retract'&&!reason.trim()} error={error||undefined} description={dialog==='create'?`Create “${name}” for ${audience.toLowerCase()}. The audience is fixed after creation.`:dialog==='retract'?'Replace the current text with a retraction reason. Prior text remains available to its author and moderators.':'Apply this action to the saved discussion. Closed and archived discussions cannot receive message changes.'}>
 {dialog==='retract'&&<FormField label="Retraction reason" help="Readers will see this reason in place of the message." required disabled={pending}>
  <Textarea placeholder="e.g. Posted in the wrong discussion." required maxLength={1000} value={reason} onChange={e=>setReason(e.target.value)}/>
 </FormField>}
 </ResourceActionConfirmationDialog>
 </>;
}
