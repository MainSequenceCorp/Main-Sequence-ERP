import {useEffect,useMemo,useRef,useState} from "react";
import {Button,Input,Textarea} from "@dev-mainsequence/command-center-sdk/controls";
import {ApplicationCard,ApplicationPageStack} from "@dev-mainsequence/command-center-sdk/layout";
import {EntitySummary,ResourceActionConfirmationDialog,ResourceDetailShell,ResourceListPage} from "@dev-mainsequence/command-center-sdk/views";
import {FormField} from "../FormField";
import {ApiError,MarketingApi,ROOT,type MarketingRecord} from "./api";
import {Reference} from "./Reference";
type Draft={name:string;subject:string;body:string;sender_email:string;source_label:string;party_uid:string;email:string;evidence:string};
const empty=():Draft=>({name:'',subject:'',body:'',sender_email:'',source_label:'',party_uid:'',email:'',evidence:''});
export function Editor({api,resource,uid,canWrite,canManage,captureAvailable,navigate}:{api:MarketingApi;resource:'mailings'|'subscribers';uid:string;canWrite:boolean;canManage:boolean;captureAvailable:boolean;navigate:(path:string)=>void}) {
 const creating=uid==='new',subscriber=resource==='subscribers';
 const [record,setRecord]=useState<MarketingRecord|null>(null),[draft,setDraft]=useState<Draft>(empty),[loading,setLoading]=useState(!creating),[pending,setPending]=useState(false),[dirty,setDirty]=useState(false),[blocked,setBlocked]=useState(false),[error,setError]=useState(''),[reload,setReload]=useState(0),[emails,setEmails]=useState<string[]>([]);
 const [dialog,setDialog]=useState<string|null>(null),[note,setNote]=useState(''),[selected,setSelected]=useState(''),[leave,setLeave]=useState<{resume:()=>void}|null>(null),[uncertain,setUncertain]=useState<'record'|'recipient'|null>(null);
 const requestUid=useRef(crypto.randomUUID()),recipientUid=useRef(crypto.randomUUID()),state=useRef({dirty:false,pending:false});
 const audience=useMemo(()=>api.recipients(uid),[api,uid]);
 const clear=()=>{setDirty(false);state.current.dirty=false;};
 const apply=(row:MarketingRecord)=>{setRecord(row);setDraft(Object.fromEntries(Object.keys(empty()).map(key=>[key,String(row[key as keyof MarketingRecord]??'')])) as Draft);clear();setBlocked(false);};
 const change=(patch:Partial<Draft>)=>{setDraft(d=>({...d,...patch}));setDirty(true);state.current.dirty=true;};
 useEffect(()=>{const guard=(event:Event)=>{if(state.current.pending||state.current.dirty){event.preventDefault();if(!state.current.pending)setLeave((event as CustomEvent<{resume:()=>void}>).detail);}};const unload=(event:BeforeUnloadEvent)=>{if(state.current.pending||state.current.dirty){event.preventDefault();event.returnValue='';}};window.addEventListener('crm:before-navigate',guard);window.addEventListener('beforeunload',unload);return()=>{window.removeEventListener('crm:before-navigate',guard);window.removeEventListener('beforeunload',unload);};},[]);
 useEffect(()=>{if(creating)return;const abort=new AbortController();setLoading(true);setError('');void api.request<MarketingRecord>({path:`${ROOT}/${resource}/${uid}/`,signal:abort.signal}).then(row=>{if(!abort.signal.aborted)apply(row);}).catch(cause=>{if(!abort.signal.aborted)setError(cause.message);}).finally(()=>{if(!abort.signal.aborted)setLoading(false);});return()=>abort.abort();},[api,resource,uid,reload]);
 useEffect(()=>{if(!creating||!subscriber||!draft.party_uid)return;const abort=new AbortController();setEmails([]);void api.request<{emails:string[]}>({path:`${ROOT}/references/people/${draft.party_uid}/`,signal:abort.signal}).then(row=>{if(!abort.signal.aborted){setEmails(row.emails);setDraft(d=>({...d,email:row.emails[0]??''}));}}).catch(cause=>{if(!abort.signal.aborted)setError(cause.message);});return()=>abort.abort();},[api,creating,subscriber,draft.party_uid]);
 const run=async(job:()=>Promise<MarketingRecord>,kind?:'record'|'recipient')=>{if(state.current.pending||blocked)return;state.current.pending=true;setPending(true);setError('');try{const row=await job();apply(row);setDialog(null);setNote('');setSelected('');setUncertain(null);recipientUid.current=crypto.randomUUID();state.current.pending=false;if(creating)navigate(`/marketing/${resource}/${row.uid}`);}catch(cause){const unknown=!(cause instanceof ApiError)||cause.status>=500;setError(`${cause instanceof Error?cause.message:'Request failed'}${unknown?' The result is uncertain. Check saved state before trying again.':''}`);if(unknown||cause instanceof ApiError&&cause.status===409){setDialog(null);setBlocked(true);setUncertain(kind??null);}}finally{state.current.pending=false;setPending(false);}};
 const save=()=>run(()=>api.request<MarketingRecord>({path:`${ROOT}/${resource}/${record?uid+'/':''}`,method:record?'PUT':'POST',body:{...(subscriber?{party_uid:draft.party_uid,email:draft.email,evidence:draft.evidence}:{name:draft.name,subject:draft.subject,body:draft.body,sender_email:draft.sender_email,source_label:draft.source_label}),...(record?{expected_version:record.version}:{request_uid:requestUid.current})}}),creating?'record':undefined);
 const add=()=>run(async()=>{const result=await api.request<{mailing:MarketingRecord}>({path:`${ROOT}/mailings/${uid}/recipients/`,method:'POST',body:{request_uid:recipientUid.current,subscriber_uid:selected,expected_version:record!.version}});return result.mailing;},'recipient');
 const confirm=()=>run(()=>api.request<MarketingRecord>({path:subscriber?`${ROOT}/subscribers/${uid}/subscription/`:`${ROOT}/mailings/${uid}/${dialog}/`,method:'POST',body:{expected_version:record!.version,...(subscriber?{state:dialog,evidence:note}:dialog==='queue'?{acknowledge_local_capture:true}:{})}}));
 const check=async()=>{if(state.current.pending)return;state.current.pending=true;setPending(true);try{if(uncertain==='record'){const row=await api.request<MarketingRecord>({path:`${ROOT}/${resource}/${requestUid.current}/`});apply(row);state.current.pending=false;navigate(`/marketing/${resource}/${row.uid}`);}else{await api.request<MarketingRecord>({path:`${ROOT}/recipients/${recipientUid.current}/`});setSelected('');recipientUid.current=crypto.randomUUID();setUncertain(null);clear();setReload(n=>n+1);}}catch(cause){if(cause instanceof ApiError&&cause.status===404){setBlocked(false);setUncertain(null);setError('No saved record was found for this attempt. Review the mailing before retrying.');}else setError(cause instanceof Error?cause.message:'Could not check saved state');}finally{state.current.pending=false;setPending(false);}};
 const locked=!canWrite||pending||blocked||!!record&&(subscriber||record.state!=='draft');
 const labels:Record<string,string>={queue:'Queue local capture',capture:'Capture next batch',cancel:'Cancel mailing',subscribed:'Resubscribe',unsubscribed:'Unsubscribe'};
 const actions=subscriber?record&&canWrite?[record.state==='subscribed'?'unsubscribed':'subscribed']:[]:record&&canManage?record.state==='draft'?[...(captureAvailable?['queue']:[]),'cancel']:record.state==='queued'?[...(captureAvailable?['capture']:[]),'cancel']:[]:[];
 return <><ResourceDetailShell contentVariant="plain" loading={loading} error={!creating&&!record?error||null:null} breadcrumbs={[{id:resource,label:subscriber?'Subscribers':'Mailings',onSelect:()=>navigate(`/marketing/${resource}`)},{id:uid,label:creating?(subscriber?'New subscriber':'New mailing'):record?.name??'Record'}]} headerActions={<><Button onClick={()=>navigate(`/marketing/${resource}`)}>Back to list</Button><Button onClick={()=>navigate(`/docs/marketing/${resource}/`)}>Help</Button></>} summary={record?<EntitySummary summary={{entity:{id:uid,type:resource,title:record.name},badges:[{key:'state',label:record.state,tone:'neutral'}],inline_fields:subscriber?[]:[{key:'mode',label:'Mode',value:'Local capture'}],highlight_fields:subscriber?[]:[{key:'audience',label:'Audience',value:record.recipient_count}],stats:[]}}/>:null}>
 {!loading&&(creating||record)&&<ApplicationPageStack>
 {error&&<ApplicationCard><p role="alert">{error}</p>{blocked&&(uncertain?<Button disabled={pending} onClick={()=>void check()}>Check saved record</Button>:record?<Button onClick={()=>{setDialog(null);clear();setReload(n=>n+1);}}>Reload saved record</Button>:null)}</ApplicationCard>}
 <ApplicationCard header={<h2>{subscriber?'Subscription details':'Mailing details'}</h2>}><form onSubmit={event=>{event.preventDefault();void save();}}><ApplicationPageStack>
 {subscriber?<>
  <FormField label="Person" help="Choose the Business Directory person whose subscription you’re recording." required disabled={locked}>
   <Reference api={api} resource="people" label="Person" value={draft.party_uid} selectedLabel={record?.party_uid===draft.party_uid?record?.name:undefined} onChange={value=>change({party_uid:value,email:''})}/>
  </FormField>
  <FormField label="Email" help="Use an email address saved on this person in Business Directory." required disabled={locked}>
   <Input placeholder="e.g. robin@example.com" type="email" required maxLength={320} value={draft.email} onChange={event=>change({email:event.target.value})}/>
  </FormField>
  {creating&&<p>{emails.length?`Recorded addresses: ${emails.join(', ')}`:'Choose a person with a saved email address.'}</p>}
  <FormField label="Subscription evidence" help="Record how and when this person subscribed at this address." required disabled={locked}>
   <Textarea placeholder="e.g. Subscribed through the event registration form on 12 May." required maxLength={2000} value={draft.evidence} onChange={event=>change({evidence:event.target.value})}/>
  </FormField>
  <p>Subscribing here does not create a CRM Contact or send an email.</p>
 </>:<>
  <FormField label="Mailing name" help="Give the mailing an internal name you can recognize in the list." required disabled={locked}>
   <Input placeholder="e.g. May customer update" required maxLength={200} value={draft.name} onChange={event=>change({name:event.target.value})}/>
  </FormField>
  <FormField label="Subject" help="Enter the subject line shown in the captured message preview." required disabled={locked}>
   <Input placeholder="e.g. What’s new this month" required maxLength={200} value={draft.subject} onChange={event=>change({subject:event.target.value})}/>
  </FormField>
  <FormField label="Sender email" help="Enter the address to show as the sender in the preview." required disabled={locked}>
   <Input placeholder="e.g. updates@example.com" type="email" required maxLength={320} value={draft.sender_email} onChange={event=>change({sender_email:event.target.value})}/>
  </FormField>
  <FormField label="Message text" help="Write the full message in plain text as it should appear in the preview." required disabled={locked}>
   <Textarea placeholder="e.g. Thanks for joining us. Here’s what changed this month." required maxLength={8000} value={draft.body} onChange={event=>change({body:event.target.value})}/>
  </FormField>
  <FormField label="Source label" help="Add an internal label to identify where this mailing originated." disabled={locked}>
   <Input placeholder="e.g. Spring webinar" maxLength={200} value={draft.source_label} onChange={event=>change({source_label:event.target.value})}/>
  </FormField>
  <p>Queueing freezes content and audience. The sender address is used in the preview only.</p>
 </>}
 {!locked&&<Button type="submit" variant="primary" pending={pending} disabled={subscriber&&!draft.party_uid}>Save record</Button>}
 </ApplicationPageStack></form></ApplicationCard>
 {actions.length>0&&<ApplicationCard><ApplicationPageStack>{actions.map(action=><Button key={action} disabled={pending||blocked||dirty} onClick={()=>{setNote('');setDialog(action);}}>{labels[action]}</Button>)}</ApplicationPageStack></ApplicationCard>}
 {!subscriber&&record&&<><ApplicationCard header={<h2>Local results</h2>}><ApplicationPageStack><p>Captured: {record.results.captured??0} · Pending: {record.results.pending??0} · Suppressed: {record.results.suppressed??0} · Cancelled: {record.results.cancelled??0}</p><p>Simulated engagement — Opened: {record.simulated_engagement.opened??0} · Clicked: {record.simulated_engagement.clicked??0} · Replied: {record.simulated_engagement.replied??0} · Bounced: {record.simulated_engagement.bounced??0}</p></ApplicationPageStack></ApplicationCard>
 {record.state==='draft'&&canWrite&&<ApplicationCard header={<h2>Add audience member</h2>}><ApplicationPageStack>
  <FormField label="Subscriber" help="Choose an existing subscriber to include in this draft mailing." disabled={pending||blocked||dirty}>
   <Reference api={api} resource="subscribers" label="Subscriber" value={selected} onChange={setSelected}/>
  </FormField>
  <Button disabled={!selected||pending||blocked||dirty} onClick={()=>void add()}>Add recipient</Button>
  <p>Up to 100 unique subscribers per mailing. Subscriptions are checked again when capturing.</p>
 </ApplicationPageStack></ApplicationCard>}
 <ResourceListPage key={record.version} definition={audience} tablePresentation="auto" searchable refreshable pageSize={25} navigation={{open:intent=>navigate(`/marketing/recipients/${intent.uid}`)}}/></>}
 </ApplicationPageStack>}
 </ResourceDetailShell>
 <ResourceActionConfirmationDialog open={!!leave} title="Discard unsaved changes?" actionLabel="Discard changes" confirmButtonLabel="Discard and leave" confirmationValue="" onConfirmationValueChange={()=>{}} onClose={()=>setLeave(null)} onConfirm={()=>{const intent=leave;clear();setLeave(null);intent?.resume();}} description="Unsaved mailing or subscription details will be lost."/>
 <ResourceActionConfirmationDialog open={!!dialog} title={labels[dialog??'']??''} actionLabel={labels[dialog??'']??''} confirmButtonLabel="Continue" confirmationValue="" onConfirmationValueChange={()=>{}} onClose={()=>{if(!pending)setDialog(null);}} onConfirm={confirm} pending={pending} confirmDisabled={blocked||subscriber&&!note.trim()} error={error||undefined} description={subscriber?'Record this subscription decision with its supporting evidence. Existing mailing history remains.':dialog==='queue'?'Freeze this content and audience for local capture only. No email will be sent.':dialog==='capture'?'Capture at most ten pending recipients locally. Withdrawn subscriptions and unavailable addresses are suppressed. No email will be sent.':'Cancel remaining pending recipients. Completed local captures remain in history.'}>
 {subscriber&&<FormField label="Decision evidence" help="Record when and how the subscriber asked to change their subscription." required disabled={pending}>
  <Textarea placeholder={dialog==='unsubscribed'?'e.g. Requested to unsubscribe by email on 12 May.':'e.g. Asked to rejoin through the event form on 12 May.'} required maxLength={2000} value={note} onChange={event=>setNote(event.target.value)}/>
 </FormField>}
 </ResourceActionConfirmationDialog>
 </>;
}
