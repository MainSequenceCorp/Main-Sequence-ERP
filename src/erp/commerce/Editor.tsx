import {useEffect,useRef,useState} from 'react';
import {Button,Input,Textarea} from '@dev-mainsequence/command-center-sdk/controls';
import {ApplicationCard,ApplicationPageStack} from '@dev-mainsequence/command-center-sdk/layout';
import {EntitySummary,ResourceActionConfirmationDialog,ResourceDetailShell} from '@dev-mainsequence/command-center-sdk/views';
import {FormField} from '../FormField';
import {normalizeDisplayName} from '../reference-display';
import {ApiError,CommerceApi,ROOT,type CommerceRecord} from './api';
import {Reference} from './Reference';
const labels={name:'Title',slug:'Website address',body:'Page content',operating_company_uid:'Operating company',currency_uid:'Currency',site_uid:'Website',item_uid:'Service',description:'Offer description',unit_price:'Unit price',customer_uid:'Customer'};
type FieldKey=keyof typeof labels;
const fields:Record<string,FieldKey[]>={sites:['name','slug','body','operating_company_uid','currency_uid'],offers:['site_uid','item_uid','name','description','unit_price'],grants:['site_uid','customer_uid'],checkouts:[]};
const refs:Partial<Record<FieldKey,string>>={operating_company_uid:'companies',currency_uid:'currencies',site_uid:'sites',item_uid:'items',customer_uid:'customers'};
const fieldCopy: Record<Exclude<FieldKey,'name'>, { help: string; placeholder?: string }> = {
 slug: { help: 'Use a unique address with lowercase letters, numbers and hyphens. The address is fixed after saving.', placeholder: 'e.g. northwind-services' },
 body: { help: 'Write the plain text customers will see on the landing page.', placeholder: 'e.g. Explore our consulting and onboarding services.' },
 operating_company_uid: { help: 'Choose the company that will sell services through this website.' },
 currency_uid: { help: 'Choose the currency that customers will see for all prices on this website.' },
 site_uid: { help: 'Choose the website where this service will be offered.' },
 item_uid: { help: 'Choose an active saleable service from Catalog.' },
 description: { help: 'Describe what the customer receives with this service.', placeholder: 'e.g. A one-hour call and a written set of next steps.' },
 unit_price: { help: 'Enter the positive price per Catalog unit in the website currency, before tax.', placeholder: 'e.g. 125.00' },
 customer_uid: { help: 'Choose the existing customer who will receive the one-time portal access code.' },
};
const actions:Record<string,string>={publish:'Publish',unpublish:'Unpublish',revoke:'Revoke access',invoice:'Create invoice'};
function CheckoutDetails({api,record,financeEnabled,canManage,disabled,run,markDirty,navigate}:{api:CommerceApi;record:CommerceRecord;financeEnabled:boolean;canManage:boolean;disabled:boolean;run:(command:string,extra?:Record<string,unknown>)=>Promise<void>;markDirty:()=>void;navigate:(path:string)=>void}){
 const [payment,setPayment]=useState<Record<string,string>|null>(null),[error,setError]=useState(''),[name,setName]=useState(''),[tax,setTax]=useState('0'),[due,setDue]=useState(new Date().toISOString().slice(0,10));const request=useRef(crypto.randomUUID());
 useEffect(()=>{const controller=new AbortController();void api.request<Record<string,string>>({path:`${ROOT}/checkouts/${record.uid}/payment/`,signal:controller.signal}).then(row=>{if(!controller.signal.aborted)setPayment(row);}).catch(e=>{if(!controller.signal.aborted)setError(e.message);});return()=>controller.abort();},[api,record.uid,record.version]);
 return <><ApplicationCard header={<h2>Customer order</h2>}><ApplicationPageStack><p>{record.snapshot.customer_name} · {record.snapshot.site_name}</p><p>Net amount: {record.net_total} {record.snapshot.currency_code}, tax excluded.</p>{record.snapshot.lines?.map((line,i)=><p key={i}>{line.name}: {line.quantity} {line.unit_name} at {line.unit_price} {record.snapshot.currency_code}</p>)}<Button onClick={()=>navigate(`/sales/orders/${record.sales_order_uid}`)}>Open Sales order</Button>{record.invoice_uid&&<Button onClick={()=>navigate(`/finance/invoices/${record.invoice_uid}`)}>Open invoice</Button>}</ApplicationPageStack></ApplicationCard>
 <ApplicationCard header={<h2>Recorded payment status</h2>}><ApplicationPageStack>{error&&<p role="alert">{error}</p>}{payment?<><p>Status: {payment.status.replaceAll('_',' ')}</p>{payment.invoice_reference&&<p>{payment.invoice_reference} · total {payment.total}, allocated {payment.allocated}, remaining {payment.remaining} {record.snapshot.currency_code}</p>}<p>{payment.message}</p></>:!error&&<p role="status">Loading recorded payment status…</p>}</ApplicationPageStack></ApplicationCard>
 {!record.invoice_uid&&financeEnabled&&canManage&&<ApplicationCard header={<h2>Create customer invoice</h2>}>
  <form onSubmit={e=>{e.preventDefault();void run('invoice',{request_uid:request.current,name,document_date:new Date().toISOString().slice(0,10),due_date:due,tax_rate:tax});}}><ApplicationPageStack>
   <FormField label="Invoice reference" help="Enter a unique reference for the draft invoice in Finance." required disabled={disabled}>
    <Input placeholder="e.g. INV-1042" required value={name} maxLength={64} onChange={e=>{setName(e.target.value);markDirty();}}/>
   </FormField>
   <FormField label="Due date" help="Choose the date by which the customer should pay." required disabled={disabled}>
    <Input type="date" required value={due} onChange={e=>{setDue(e.target.value);markDirty();}}/>
   </FormField>
   <FormField label="Tax percentage" help="Enter the applicable tax rate as a percentage. For 7.5%, enter 7.5." required disabled={disabled}>
    <Input placeholder="e.g. 7.5" inputMode="decimal" required value={tax} onChange={e=>{setTax(e.target.value);markDirty();}}/>
   </FormField>
   <p>Create a draft invoice from the confirmed order. Post it and record payments in Finance.</p>
   <Button type="submit" disabled={disabled}>Create invoice</Button>
  </ApplicationPageStack></form>
 </ApplicationCard>}</>;
}
export function Editor({api,resource,label,uid,capabilities,financeEnabled,navigate}:{api:CommerceApi;resource:string;label:string;uid:string;capabilities:string[];financeEnabled:boolean;navigate:(path:string)=>void}){
 const keys=fields[resource],canWrite=capabilities.includes(resource==='grants'?'commerce.manage':'commerce.configure'),canManage=capabilities.includes('commerce.manage');
 const [record,setRecord]=useState<CommerceRecord|null>(null),[draft,setDraft]=useState<Record<string,string>>({}),[loading,setLoading]=useState(uid!=='new'),[pending,setPending]=useState(false),[dirty,setDirty]=useState(false),[blocked,setBlocked]=useState(false),[error,setError]=useState(''),[reload,setReload]=useState(0),[action,setAction]=useState<string|null>(null),[leave,setLeave]=useState<{resume:()=>void}|null>(null),[token,setToken]=useState('');
 const state=useRef({pending:false,dirty:false}),requestUid=useRef(crypto.randomUUID());
 const markDirty=()=>{state.current.dirty=true;setDirty(true);};
 const apply=(row:CommerceRecord|null)=>{setRecord(row);setDraft(Object.fromEntries(keys.map(key=>[key,String(row?.[key]??(key==='unit_price'?'1':''))])));state.current.dirty=false;setDirty(false);};
 useEffect(()=>{const guard=(event:Event)=>{if(state.current.dirty||state.current.pending){event.preventDefault();if(!state.current.pending)setLeave((event as CustomEvent<{resume:()=>void}>).detail);}};const unload=(event:BeforeUnloadEvent)=>{if(state.current.dirty||state.current.pending){event.preventDefault();event.returnValue='';}};window.addEventListener('crm:before-navigate',guard);window.addEventListener('beforeunload',unload);return()=>{window.removeEventListener('crm:before-navigate',guard);window.removeEventListener('beforeunload',unload);};},[]);
 useEffect(()=>{const controller=new AbortController();setError('');setBlocked(false);if(uid==='new'){apply(null);setLoading(false);return;}setLoading(true);void api.request<CommerceRecord>({path:`${ROOT}/${resource}/${uid}/`,signal:controller.signal}).then(row=>{if(!controller.signal.aborted)apply(row);}).catch(e=>{if(!controller.signal.aborted)setError(e.message);}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});return()=>controller.abort();},[api,resource,uid,reload]);
 const change=(key:string,value:string)=>{setDraft(current=>({...current,[key]:value}));markDirty();};
 const locked=!canWrite||pending||blocked||!!record&&(resource==='grants'||record.state!=='draft');
 const run=async(command?:string,extra?:Record<string,unknown>)=>{if(state.current.pending||blocked)return;state.current.pending=true;setPending(true);setError('');try{
 const response=await api.request<CommerceRecord|{grant:CommerceRecord;token:string}>({path:`${ROOT}/${resource}/${record?record.uid+'/':''}${command?command+'/':''}`,method:command||!record?'POST':'PUT',body:command?{expected_version:record!.version,...extra}:{...draft,...(record?{expected_version:record.version}:{request_uid:requestUid.current})}});
 const createdGrant=resource==='grants'&&!record&&!command;const saved=createdGrant?(response as {grant:CommerceRecord}).grant:response as CommerceRecord;apply(saved);setAction(null);state.current.pending=false;
 if(createdGrant){setToken((response as {token:string}).token);markDirty();}else if(!record)navigate(`/commerce/${resource}/${saved.uid}`);
 }catch(cause){const uncertain=!(cause instanceof ApiError)||cause.status>=500;setError(`${cause instanceof Error?cause.message:'Request failed'}${uncertain?' The result is uncertain. Inspect the saved record before retrying.':''}`);if(uncertain||cause instanceof ApiError&&cause.status===409)setBlocked(true);}finally{state.current.pending=false;setPending(false);}};
 const checkCreated=async()=>{try{const row=await api.request<CommerceRecord>({path:`${ROOT}/${resource}/${requestUid.current}/`});apply(row);navigate(`/commerce/${resource}/${row.uid}`);}catch(cause){if(cause instanceof ApiError&&cause.status===404){setBlocked(false);setError('No record was found for this attempt. You can retry with the same request.');}else setError(cause instanceof Error?cause.message:'Could not check saved record');}};
 const available=record?resource==='sites'||resource==='offers'?[record.state==='draft'?'publish':'unpublish']:resource==='grants'&&record.state==='active'?['revoke']:[]:[];
 const displayRef=(key:string)=>key==='site_uid'?record?.site_name:key==='item_uid'?record?.snapshot.item_name:key==='customer_uid'?record?.name:key==='currency_uid'?record?.snapshot.currency_code:record?.snapshot.company_name;
 const titleCopy=resource==='sites'
  ? {help:'Enter the heading customers will see at the top of your website.',placeholder:'e.g. Northwind Services'}
  : {help:'Enter the service name as customers should see it on the website.',placeholder:'e.g. Onboarding consultation'};
 return <><ResourceDetailShell contentVariant="plain" loading={loading} error={uid!=='new'&&!record?error||null:null} breadcrumbs={[{id:resource,label,onSelect:()=>navigate(`/commerce/${resource}`)},{id:uid,label:resource==='checkouts'?'Customer order':record?.name??'New record'}]} headerActions={<><Button onClick={()=>navigate(`/commerce/${resource}`)}>Back to list</Button><Button onClick={()=>navigate(`/docs/commerce/${resource}/`)}>Help</Button></>} summary={record?<EntitySummary summary={{entity:{id:record.uid,type:resource,title:record.name},badges:[{key:'state',label:record.state,tone:record.state==='published'?'success':'neutral'}],inline_fields:[],highlight_fields:[],stats:[]}}/>:null}>
 {!loading&&(uid==='new'||record)&&<ApplicationPageStack>
 {error&&<ApplicationCard><p role="alert">{error}</p>{blocked&&(record?<Button onClick={()=>{setAction(null);setReload(n=>n+1);}}>Reload saved record</Button>:<Button onClick={()=>void checkCreated()}>Check saved record</Button>)}</ApplicationCard>}
 {token&&record&&<ApplicationCard header={<h2>One-time portal access code</h2>}><ApplicationPageStack>
  <p>Copy this code now for the intended customer. It expires in 30 minutes and cannot be recovered. Do not place it in a URL.</p>
  <FormField label="Portal access code" help="Copy the entire code, including any punctuation.">
   <Textarea readOnly value={token}/>
  </FormField>
  <Button onClick={()=>{setToken('');state.current.dirty=false;setDirty(false);navigate(`/commerce/grants/${record.uid}`);}}>I have saved the access code</Button>
 </ApplicationPageStack></ApplicationCard>}
 {record&&available.length>0&&canWrite&&<ApplicationCard><ApplicationPageStack>{available.map(key=><Button key={key} disabled={dirty||pending||blocked} onClick={()=>setAction(key)}>{actions[key]}</Button>)}{resource==='sites'&&record.state==='published'&&import.meta.env.DEV&&<Button onClick={()=>window.open(`http://127.0.0.1:38762/shop/${record.slug}`,'_blank','noopener,noreferrer')}>Preview website</Button>}</ApplicationPageStack></ApplicationCard>}
 {resource!=='checkouts'&&<ApplicationCard header={<h2>{resource==='grants'?'Customer portal access':'Publication details'}</h2>}><form onSubmit={e=>{e.preventDefault();void run();}}><ApplicationPageStack>
 {keys.map(key=>{
  const fixed=!!record&&(resource==='sites'?['slug','operating_company_uid','currency_uid']:['site_uid','item_uid','customer_uid']).includes(key);
  const multiline=['body','description'].includes(key);
  const required=!multiline;
  const disabled=locked||fixed;
  const {help,placeholder}=key==='name'?titleCopy:fieldCopy[key];
  const reference=refs[key];
  const grantingAccess=resource==='grants'&&key==='site_uid';
  return <FormField key={key} label={labels[key]} help={grantingAccess?'Choose the published website this customer can access.':help} required={required} disabled={disabled}>
   {reference?(record&&disabled?<p>{normalizeDisplayName(displayRef(key),draft[key])??'Unavailable record'}</p>:
    <Reference api={api} resource={reference} label={labels[key]} value={draft[key]??''} onChange={value=>change(key,value)} match={grantingAccess?{state:'published'}:{}}/>
   ):multiline?<Textarea placeholder={placeholder} value={draft[key]??''} maxLength={key==='body'?5000:2000} onChange={e=>change(key,e.target.value)}/>
    :<Input placeholder={placeholder} required={required} value={draft[key]??''} maxLength={key==='slug'?80:key==='unit_price'?32:200} inputMode={key==='unit_price'?'decimal':undefined} onChange={e=>change(key,e.target.value)}/>}
  </FormField>;
 })}
 {resource==='offers'&&<p>Service offers use the Catalog default unit. Prices exclude tax. Physical-product checkout is not available.</p>}
 {resource==='grants'&&<p>{record?`Expires: ${new Date(record.expires_at).toLocaleString()}. The access code was shown only when issued. If it was lost, revoke this grant and issue a new one.`:'Grant access to this existing customer for one published website. The code is shown once and expires after 30 minutes.'}</p>}
 {canWrite&&(!record||record.state==='draft')&&<Button type="submit" variant="primary" pending={pending} disabled={blocked}>{resource==='grants'?'Issue portal access':'Save record'}</Button>}
 </ApplicationPageStack></form></ApplicationCard>}
 {record&&resource==='checkouts'&&<CheckoutDetails key={`${record.version}:${reload}`} api={api} record={record} financeEnabled={financeEnabled} canManage={canManage} disabled={pending||blocked} run={run} markDirty={markDirty} navigate={navigate}/>}
 </ApplicationPageStack>}
 </ResourceDetailShell><ResourceActionConfirmationDialog open={!!leave} title="Discard unsaved changes?" actionLabel="Discard changes" confirmButtonLabel="Discard and leave" confirmationValue="" onConfirmationValueChange={()=>{}} onClose={()=>setLeave(null)} onConfirm={()=>{const intent=leave;setToken('');state.current.dirty=false;setDirty(false);setLeave(null);intent?.resume();}} description="Unsaved edits and any one-time access code shown on this page will be cleared."/>
 <ResourceActionConfirmationDialog open={!!action} title={actions[action??'']??'Confirm action'} actionLabel={actions[action??'']??'Continue'} confirmButtonLabel="Continue" confirmationValue="" onConfirmationValueChange={()=>{}} onClose={()=>{if(!pending)setAction(null);}} onConfirm={()=>run(action!)} pending={pending} confirmDisabled={blocked} error={error||undefined} description={action==='publish'?'Make this saved content visible on the customer website.':action==='unpublish'?'Hide this content and prevent new checkouts using it. Existing orders remain available to their portal grant.':'Revoke this customer access code immediately, including its ability to view past checkouts.'}/></>;
}
