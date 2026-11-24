import {useEffect,useRef,useState} from "react";
import {Button,Input,Textarea} from "@dev-mainsequence/command-center-sdk/controls";
import {ApplicationCard,ApplicationPageStack} from "@dev-mainsequence/command-center-sdk/layout";
import {EntitySummary,ResourceActionConfirmationDialog,ResourceDetailShell} from "@dev-mainsequence/command-center-sdk/views";
import {FormField} from "../FormField";
import {ApiError,SalesApi,ROOT,type SalesRecord,type SalesLine} from "./api";
import {Reference} from "./Reference";
const fieldCopy = {
 name: { label: "Reference", help: "Use a unique internal reference so you can find this quotation later.", placeholder: "e.g. QUO-2026-0042" },
 customer_reference: { label: "Customer reference", help: "Enter the reference your customer gave you, if they provided one.", placeholder: "e.g. RFQ-581" },
 valid_until: { label: "Valid until", help: "Choose the last day the customer can accept this quotation. Leave it blank if it has no expiry.", placeholder: undefined },
} as const;
const refs = [
 ['customer_uid', 'Customer', 'customers', 'Choose the customer receiving this quotation.'],
 ['operating_company_uid', 'Operating company', 'companies', 'Choose the company issuing the quotation.'],
 ['currency_uid', 'Currency', 'currencies', 'Choose the currency the customer will see on the quotation.'],
] as const;
const lineFields = [
 ['quantity', 'Quantity', "Enter the amount in the item's default unit.", 'e.g. 3'],
 ['unit_price', 'Unit price', 'Enter the price for one unit, before discount and tax.', 'e.g. 125.00'],
 ['discount', 'Discount (%)', 'Enter the percentage to deduct. Use 0 for no discount.', 'e.g. 10'],
] as const;
const actions:Record<string,string>={quoted:"Mark quoted",confirm:"Confirm order",cancel:"Cancel order",reopen:"Return to draft"};
type Draft={name:string;customer_uid:string;operating_company_uid:string;currency_uid:string;customer_reference:string;valid_until:string;notes:string;crm_deal_uid:string;lines:SalesLine[]};
const empty=():Draft=>({name:"",customer_uid:"",operating_company_uid:"",currency_uid:"",customer_reference:"",valid_until:"",notes:"",crm_deal_uid:"",lines:[]});
export function Editor({api,uid,canWrite,navigate}:{api:SalesApi;uid:string;canWrite:boolean;navigate:(path:string)=>void}) {
 const [record,setRecord]=useState<SalesRecord|null>(null),[draft,setDraft]=useState<Draft>(empty),[loading,setLoading]=useState(uid!=="new"),[error,setError]=useState(""),[pending,setPending]=useState(false),[dirty,setDirty]=useState(false),[blocked,setBlocked]=useState(false),[reload,setReload]=useState(0),[action,setAction]=useState<string|null>(null),[leave,setLeave]=useState<{resume:()=>void}|null>(null),[linkCrm,setLinkCrm]=useState(false);
 const state=useRef({pending:false,dirty:false});const requestUid=useRef(crypto.randomUUID());
 const apply=(row:SalesRecord|null)=>{setRecord(row);setDraft(row?{...Object.fromEntries(Object.keys(empty()).filter(k=>k!=="lines").map(key=>[key,String(row[key]??"")])),lines:row.lines.map(line=>({item_uid:line.item_uid,description:line.description,quantity:line.quantity,unit_price:line.unit_price,discount:line.discount,snapshot:line.snapshot}))} as Draft:empty());setDirty(false);state.current.dirty=false;setLinkCrm(!!row?.crm_deal_uid);};
 useEffect(()=>{const guard=(event:Event)=>{if(state.current.dirty||state.current.pending){event.preventDefault();if(!state.current.pending)setLeave((event as CustomEvent<{resume:()=>void}>).detail);}};const unload=(event:BeforeUnloadEvent)=>{if(state.current.dirty||state.current.pending){event.preventDefault();event.returnValue="";}};window.addEventListener("crm:before-navigate",guard);window.addEventListener("beforeunload",unload);return()=>{window.removeEventListener("crm:before-navigate",guard);window.removeEventListener("beforeunload",unload);};},[]);
 useEffect(()=>{const controller=new AbortController();setError("");setBlocked(false);if(uid==="new"){apply(null);setLoading(false);return;}setLoading(true);void api.request<SalesRecord>({path:`${ROOT}/orders/${uid}/`,signal:controller.signal}).then(row=>{if(!controller.signal.aborted)apply(row);}).catch(cause=>{if(!controller.signal.aborted)setError(cause.message);}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});return()=>controller.abort();},[api,uid,reload]);
 const change=(patch:Partial<Draft>)=>{setDraft(current=>({...current,...patch}));setDirty(true);state.current.dirty=true;};
 const lineChange=(index:number,patch:Partial<SalesLine>)=>change({lines:draft.lines.map((line,i)=>i===index?{...line,...patch}:line)});
 const locked=!canWrite||pending||blocked||!!record&&record.state!=="draft";
 const run=async(command?:string)=>{if(state.current.pending||blocked)return;state.current.pending=true;setPending(true);setError("");try{
 const body=command?{expected_version:record!.version}:{...draft,valid_until:draft.valid_until||null,crm_deal_uid:draft.crm_deal_uid||null,lines:draft.lines.map(({snapshot:_snapshot,...line})=>line),...(record?{expected_version:record.version}:{request_uid:requestUid.current})};
 const row=await api.request<SalesRecord>({path:`${ROOT}/orders/${record?record.uid+"/":""}${command?command+"/":""}`,method:command||!record?"POST":"PUT",body});apply(row);setAction(null);state.current.pending=false;if(!record)navigate(`/sales/orders/${row.uid}`);
 }catch(cause){const uncertain=!(cause instanceof ApiError)||cause.status>=500;setError(`${cause instanceof Error?cause.message:"Request failed"}${uncertain?" The result is uncertain. Check the saved quotation before trying again.":""}`);if(uncertain||cause instanceof ApiError&&cause.status===409)setBlocked(true);}finally{state.current.pending=false;setPending(false);}};
 const checkCreated=async()=>{try{const row=await api.request<SalesRecord>({path:`${ROOT}/orders/${requestUid.current}/`});apply(row);navigate(`/sales/orders/${row.uid}`);}catch(cause){if(cause instanceof ApiError&&cause.status===404){setBlocked(false);setError("No quotation was found for this attempt. You can retry saving with the same reference.");}else setError(cause instanceof Error?cause.message:"Could not check the saved quotation");}};
 const available=record?Object.keys(actions).filter(key=>key==="quoted"?record.state==="draft":key==="confirm"?["draft","quoted"].includes(record.state):key==="cancel"?["draft","quoted","confirmed"].includes(record.state):["quoted","cancelled"].includes(record.state)):[];
 return <><ResourceDetailShell loading={loading} error={uid!=="new"&&!record?error||null:null} breadcrumbs={[{id:"orders",label:"Quotations and orders",onSelect:()=>navigate("/sales/orders")},{id:uid,label:record?.name??"New quotation"}]} headerActions={<><Button onClick={()=>navigate("/sales/orders")}>Back to list</Button><Button onClick={()=>navigate("/docs/sales/orders/")}>Help</Button></>} summary={record?<EntitySummary summary={{entity:{id:record.uid,type:"order",title:record.name},badges:[{key:"state",label:record.state,tone:record.state==="confirmed"?"success":"neutral"}],inline_fields:[{key:"customer",label:"Customer",value:record.customer_name},{key:"company",label:"Operating company",value:record.company_name},{key:"version",label:"Version",value:record.version}],highlight_fields:[{key:"net",label:"Net amount (tax excluded)",value:`${record.net_total} ${record.currency_code}`}],stats:[]}}/>:null}>
 {!loading&&(uid==="new"||record)&&<ApplicationPageStack>
 {error&&<ApplicationCard><p role="alert">{error}</p>{blocked&&(record?<Button onClick={()=>setReload(n=>n+1)}>Reload saved quotation</Button>:<Button onClick={()=>void checkCreated()}>Check saved quotation</Button>)}</ApplicationCard>}
 {record&&canWrite&&<ApplicationCard><ApplicationPageStack>{available.map(key=><Button key={key} disabled={dirty||pending||blocked} onClick={()=>setAction(key)}>{actions[key]}</Button>)}</ApplicationPageStack></ApplicationCard>}
 <ApplicationCard header={<h2>{record?"Commercial terms":"New quotation"}</h2>}><form onSubmit={event=>{event.preventDefault();void run();}}><ApplicationPageStack>
 {Object.entries(fieldCopy).map(([key,copy])=><FormField key={key} label={copy.label} help={copy.help} required={key==="name"} disabled={locked}><Input type={key==="valid_until"?"date":"text"} placeholder={copy.placeholder} value={draft[key as keyof Draft] as string} maxLength={key==="name"?64:200} required={key==="name"} onChange={event=>change({[key]:event.target.value})}/></FormField>)}
 {refs.map(([key,label,resource,help])=><FormField key={key} label={label} help={help} required disabled={locked}><Reference api={api} resource={resource} label={label} value={draft[key]} selectedLabel={record?.[key]===draft[key]?record?.[key==="customer_uid"?"customer_name":key==="currency_uid"?"currency_code":"company_name"]:undefined} onChange={value=>change({[key]:value})}/></FormField>)}
 <FormField label="Terms and notes" help="Record payment terms, delivery promises or other details to keep with this quotation." disabled={locked}><Textarea placeholder="e.g. Delivery within five business days of confirmation" value={draft.notes} maxLength={4000} onChange={event=>change({notes:event.target.value})}/></FormField>
 {!linkCrm&&!locked&&<Button onClick={()=>setLinkCrm(true)}>Link CRM opportunity</Button>}
 {linkCrm&&<FormField label="CRM opportunity" help="Link the related deal so the team can find this quotation from CRM." disabled={locked}><Reference api={api} resource="opportunities" label="CRM opportunity" value={draft.crm_deal_uid} selectedLabel={record?.crm_deal_uid===draft.crm_deal_uid?record?.crm_deal_name:undefined} onChange={value=>change({crm_deal_uid:value})} optional/></FormField>}
 {record?.crm_deal_uid&&<Button onClick={()=>navigate(`/deals/${record.crm_deal_uid}`)}>Open CRM opportunity</Button>}
 {record&&Object.keys(record.downstream as Record<string,boolean>??{}).filter(key=>key.startsWith('commerce:')).map(key=><Button key={key} onClick={()=>navigate(`/commerce/checkouts/${key.slice(9)}`)}>Open customer checkout</Button>)}
 <h3>Order lines</h3><p>Prices and amounts exclude tax. Quantities use each item's default unit. Save to calculate the net amount.</p>
 {draft.lines.map((line,index)=><ApplicationCard key={index} header={<h3>Line {index+1}</h3>}><ApplicationPageStack>
 <FormField label={`Item ${index+1}`} help="Choose the catalog product or service you are quoting." required disabled={locked}><Reference api={api} resource="items" label={`Item ${index+1}`} value={line.item_uid} selectedLabel={line.snapshot?.item_name} onChange={value=>{if(value!==line.item_uid)lineChange(index,{item_uid:value,snapshot:undefined});}}/></FormField>
 <FormField label={`Description ${index+1}`} help="Add line-specific details or leave blank to use the catalog description." disabled={locked}><Input value={line.description} placeholder="e.g. Oak chair with a natural finish" maxLength={4000} onChange={event=>lineChange(index,{description:event.target.value})}/></FormField>
 {lineFields.map(([key,label,help,placeholder])=><FormField key={key} label={`${label} ${index+1}`} help={help} required disabled={locked}><Input value={line[key]} placeholder={placeholder} inputMode="decimal" required onChange={event=>lineChange(index,{[key]:event.target.value})}/></FormField>)}
 {line.snapshot&&<p>Unit: {line.snapshot.unit_name}</p>}{record?.lines[index]?.net_total&&<p>Saved net amount: {record.lines[index].net_total} {record.currency_code}</p>}
 {!locked&&<Button onClick={()=>change({lines:draft.lines.filter((_,i)=>i!==index)})}>Remove line {index+1}</Button>}
 </ApplicationPageStack></ApplicationCard>)}
 {!locked&&<Button disabled={draft.lines.length>=100} onClick={()=>change({lines:[...draft.lines,{item_uid:"",description:"",quantity:"1",unit_price:"0",discount:"0"}]})}>Add line</Button>}
 {canWrite&&(!record||record.state==="draft")&&<Button type="submit" variant="primary" pending={pending} disabled={blocked}>Save quotation</Button>}
 </ApplicationPageStack></form></ApplicationCard>
 </ApplicationPageStack>}
 </ResourceDetailShell><ResourceActionConfirmationDialog open={!!leave} title="Discard unsaved changes?" actionLabel="Discard changes" confirmButtonLabel="Discard and leave" confirmationValue="" onConfirmationValueChange={()=>{}} onClose={()=>setLeave(null)} onConfirm={()=>{const intent=leave;state.current.dirty=false;setDirty(false);setLeave(null);intent?.resume();}} description="Your unsaved quotation changes will be lost."/>
 <ResourceActionConfirmationDialog open={!!action} title={actions[action??""]??"Confirm action"} actionLabel={actions[action??""]??"Continue"} confirmButtonLabel="Continue" confirmationValue="" onConfirmationValueChange={()=>{}} onClose={()=>{if(!pending)setAction(null);}} onConfirm={()=>run(action!)} pending={pending} confirmDisabled={blocked} error={error||undefined} description={action==="quoted"?"Record that you communicated this quotation. This does not send an email.":action==="confirm"?"Confirm these commercial terms. Confirmed orders cannot be edited.":action==="cancel"?"Cancel this commercial document while retaining its history. Linked downstream records can prevent cancellation.":"Return the quotation to draft so you can revise its terms."}/></>;
}
