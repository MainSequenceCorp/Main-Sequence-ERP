import {useEffect,useRef,useState} from "react";
import {Button,Input,Textarea} from "@dev-mainsequence/command-center-sdk/controls";
import {ApplicationCard,ApplicationPageStack} from "@dev-mainsequence/command-center-sdk/layout";
import {EntitySummary,ResourceActionConfirmationDialog,ResourceDetailShell} from "@dev-mainsequence/command-center-sdk/views";
import {FormField} from "../FormField";
import {normalizeDisplayName} from "../reference-display";
import {ApiError,PurchasingApi,ROOT,type PurchasingRecord,type PurchasingLine} from "./api";
import {Reference} from "./Reference";
import {Fulfillment} from "./Fulfillment";
const fieldCopy = {
 name: { label: "Reference", help: "Use a unique internal reference so you can find this order later.", placeholder: "e.g. PO-2026-0042" },
 supplier_reference: { label: "Supplier reference", help: "Enter the number on the supplier's quotation or order acknowledgment.", placeholder: "e.g. SUP-QUOTE-581" },
 expected_on: { label: "Expected delivery", help: "Choose the date the supplier expects to deliver. Leave it blank if the date is unknown.", placeholder: undefined },
} as const;
const refs = [
 ['supplier_uid', 'supplier_name', 'Supplier', 'suppliers', 'Choose the supplier that will provide the products or services.'],
 ['operating_company_uid', 'company_name', 'Operating company', 'companies', 'Choose the company placing this purchase order.'],
 ['currency_uid', 'currency_code', 'Currency', 'currencies', 'Choose the currency agreed with the supplier.'],
] as const;
const lineFields = [
 ['quantity', 'Quantity', "Enter the amount in the item's purchase unit.", 'e.g. 12'],
 ['unit_price', 'Unit price', 'Enter the agreed price for one purchase unit, before discount and tax.', 'e.g. 18.50'],
 ['discount', 'Discount (%)', 'Enter the percentage the supplier deducts. Use 0 for no discount.', 'e.g. 10'],
] as const;
const actions:Record<string,string>={rfq:"Mark RFQ ready",confirm:"Confirm order",cancel:"Cancel order",reopen:"Return to draft",close:"Close order"};
type Draft={name:string;supplier_uid:string;operating_company_uid:string;currency_uid:string;supplier_reference:string;expected_on:string;notes:string;lines:PurchasingLine[]};
const empty=():Draft=>({name:"",supplier_uid:"",operating_company_uid:"",currency_uid:"",supplier_reference:"",expected_on:"",notes:"",lines:[]});
export function Editor({api,uid,canWrite,capabilities,inventoryEnabled,financeEnabled,navigate}:{api:PurchasingApi;uid:string;canWrite:boolean;capabilities:string[];inventoryEnabled:boolean;financeEnabled:boolean;navigate:(path:string)=>void}) {
 const [record,setRecord]=useState<PurchasingRecord|null>(null),[draft,setDraft]=useState<Draft>(empty),[loading,setLoading]=useState(uid!=="new"),[error,setError]=useState(""),[pending,setPending]=useState(false),[dirty,setDirty]=useState(false),[blocked,setBlocked]=useState(false),[reload,setReload]=useState(0),[action,setAction]=useState<string|null>(null),[leave,setLeave]=useState<{resume:()=>void}|null>(null);
 const state=useRef({pending:false,dirty:false});const requestUid=useRef(crypto.randomUUID());
 const apply=(row:PurchasingRecord|null)=>{setRecord(row);setDraft(row?{...Object.fromEntries(Object.keys(empty()).filter(k=>k!=="lines").map(key=>[key,String(row[key]??"")])),lines:row.lines.map(line=>({item_uid:line.item_uid,description:line.description,quantity:line.quantity,unit_price:line.unit_price,discount:line.discount,snapshot:line.snapshot}))} as Draft:empty());setDirty(false);state.current.dirty=false;};
 useEffect(()=>{const guard=(event:Event)=>{if(state.current.dirty||state.current.pending){event.preventDefault();if(!state.current.pending)setLeave((event as CustomEvent<{resume:()=>void}>).detail);}};const unload=(event:BeforeUnloadEvent)=>{if(state.current.dirty||state.current.pending){event.preventDefault();event.returnValue="";}};window.addEventListener("crm:before-navigate",guard);window.addEventListener("beforeunload",unload);return()=>{window.removeEventListener("crm:before-navigate",guard);window.removeEventListener("beforeunload",unload);};},[]);
 useEffect(()=>{const controller=new AbortController();setError("");setBlocked(false);if(uid==="new"){apply(null);setLoading(false);return;}setLoading(true);void api.request<PurchasingRecord>({path:`${ROOT}/orders/${uid}/`,signal:controller.signal}).then(row=>{if(!controller.signal.aborted)apply(row);}).catch(cause=>{if(!controller.signal.aborted)setError(cause.message);}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});return()=>controller.abort();},[api,uid,reload]);
 const change=(patch:Partial<Draft>)=>{setDraft(current=>({...current,...patch}));setDirty(true);state.current.dirty=true;};
 const lineChange=(index:number,patch:Partial<PurchasingLine>)=>change({lines:draft.lines.map((line,i)=>i===index?{...line,...patch}:line)});
 const canManage=capabilities.includes("purchasing.manage");
 const locked=!canWrite||pending||blocked||!!record&&record.state!=="draft";
 const run=async(command?:string,extra?:Record<string,unknown>)=>{if(state.current.pending||blocked)return;state.current.pending=true;setPending(true);setError("");try{
 const body=command?{expected_version:record!.version,...extra}:{...draft,expected_on:draft.expected_on||null,lines:draft.lines.map(({snapshot:_snapshot,...line})=>line),...(record?{expected_version:record.version}:{request_uid:requestUid.current})};
 const row=await api.request<PurchasingRecord>({path:`${ROOT}/orders/${record?record.uid+"/":""}${command?command+"/":""}`,method:command||!record?"POST":"PUT",body});apply(row);setAction(null);state.current.pending=false;if(!record)navigate(`/purchasing/orders/${row.uid}`);
 }catch(cause){const uncertain=!(cause instanceof ApiError)||cause.status>=500;setError(`${cause instanceof Error?cause.message:"Request failed"}${uncertain?" The result is uncertain. Check the saved purchase order before trying again.":""}`);if(uncertain||cause instanceof ApiError&&cause.status===409)setBlocked(true);}finally{state.current.pending=false;setPending(false);}};
 const checkCreated=async()=>{try{const row=await api.request<PurchasingRecord>({path:`${ROOT}/orders/${requestUid.current}/`});apply(row);navigate(`/purchasing/orders/${row.uid}`);}catch(cause){if(cause instanceof ApiError&&cause.status===404){setBlocked(false);setError("No purchase order was found for this attempt. You can retry saving with the same reference.");}else setError(cause instanceof Error?cause.message:"Could not check the saved purchase order");}};
 const available=record?Object.keys(actions).filter(key=>key==="rfq"?record.state==="draft":key==="confirm"?["draft","rfq"].includes(record.state):key==="close"?record.state==="confirmed"&&canManage:key==="cancel"?["draft","rfq","confirmed"].includes(record.state):["rfq","cancelled"].includes(record.state)):[];
 return <><ResourceDetailShell contentVariant="plain" loading={loading} error={uid!=="new"&&!record?error||null:null} breadcrumbs={[{id:"orders",label:"Purchase orders",onSelect:()=>navigate("/purchasing/orders")},{id:uid,label:record?.name??"New purchase order"}]} headerActions={<><Button onClick={()=>navigate("/purchasing/orders")}>Back to list</Button><Button onClick={()=>navigate("/docs/purchasing/orders/")}>Help</Button></>} summary={record?<EntitySummary summary={{entity:{id:record.uid,type:"order",title:record.name},badges:[{key:"state",label:record.state==="rfq"?"RFQ ready":record.state,tone:record.state==="confirmed"?"success":"neutral"}],inline_fields:[],highlight_fields:[{key:"net",label:"Net amount (tax excluded)",value:`${record.net_total} ${record.currency_code}`}],stats:[]}}/>:null}>
 {!loading&&(uid==="new"||record)&&<ApplicationPageStack>
 {error&&<ApplicationCard><p role="alert">{error}</p>{blocked&&(record?<Button onClick={()=>setReload(n=>n+1)}>Reload saved purchase order</Button>:<Button onClick={()=>void checkCreated()}>Check saved purchase order</Button>)}</ApplicationCard>}
 {record&&canWrite&&available.length>0&&<ApplicationCard><ApplicationPageStack>{available.map(key=><Button key={key} disabled={dirty||pending||blocked} onClick={()=>setAction(key)}>{actions[key]}</Button>)}</ApplicationPageStack></ApplicationCard>}
 <ApplicationCard header={<h2>{record?"Commercial terms":"New purchase order"}</h2>}><form onSubmit={event=>{event.preventDefault();void run();}}><ApplicationPageStack>
 {Object.entries(fieldCopy).map(([key,copy])=><FormField key={key} label={copy.label} help={copy.help} required={key==="name"} disabled={locked}><Input type={key==="expected_on"?"date":"text"} placeholder={copy.placeholder} value={draft[key as keyof Draft] as string} maxLength={key==="name"?64:200} required={key==="name"} onChange={event=>change({[key]:event.target.value})}/></FormField>)}
 {refs.map(([key,nameKey,label,resource,help])=><FormField key={key} label={label} help={help} required disabled={locked}>
  {record&&record.state!=="draft"
   ?<p>{normalizeDisplayName(record[nameKey],draft[key])??`${label} unavailable`}</p>
   :<Reference api={api} resource={resource} label={label} value={draft[key]} selectedLabel={record?.[key]===draft[key]?record?.[nameKey]:undefined} onChange={value=>change({[key]:value})}/>}
 </FormField>)}
 <FormField label="Terms and notes" help="Record payment terms, delivery instructions or other details agreed with your supplier." disabled={locked}><Textarea value={draft.notes} placeholder="e.g. Deliver to the north loading dock between 9 and 12" maxLength={4000} onChange={event=>change({notes:event.target.value})}/></FormField>
 <h3>Order lines</h3><p>Prices and amounts exclude tax. Quantities use each item's purchase unit. Save to calculate the net amount.</p>
 {draft.lines.map((line,index)=><ApplicationCard key={index} header={<h3>Line {index+1}</h3>}><ApplicationPageStack>
 <FormField label={`Item ${index+1}`} help="Choose the catalog product or service you want to buy." required disabled={locked}>{record&&record.state!=="draft"?<p>{normalizeDisplayName(line.snapshot?.item_name,line.item_uid)??"Item unavailable"}</p>:<Reference api={api} resource="items" label={`Item ${index+1}`} value={line.item_uid} selectedLabel={line.snapshot?.item_name} onChange={value=>{if(value!==line.item_uid)lineChange(index,{item_uid:value,snapshot:undefined});}}/>}</FormField>
 <FormField label={`Description ${index+1}`} help="Add line-specific instructions or leave blank to use the catalog description." disabled={locked}><Input value={line.description} placeholder="e.g. Pack in cartons of 12" maxLength={4000} onChange={event=>lineChange(index,{description:event.target.value})}/></FormField>
 {lineFields.map(([key,label,help,placeholder])=><FormField key={key} label={`${label} ${index+1}`} help={help} required disabled={locked}><Input value={line[key]} placeholder={placeholder} inputMode="decimal" required onChange={event=>lineChange(index,{[key]:event.target.value})}/></FormField>)}
 {line.snapshot&&<p>Unit: {line.snapshot.unit_name}</p>}{record?.lines[index]?.net_total&&<p>Saved net amount: {record.lines[index].net_total} {record.currency_code}</p>}
 {!locked&&<Button onClick={()=>change({lines:draft.lines.filter((_,i)=>i!==index)})}>Remove line {index+1}</Button>}
 </ApplicationPageStack></ApplicationCard>)}
 {!locked&&<Button disabled={draft.lines.length>=100} onClick={()=>change({lines:[...draft.lines,{item_uid:"",description:"",quantity:"1",unit_price:"0",discount:"0"}]})}>Add line</Button>}
 {canWrite&&(!record||record.state==="draft")&&<Button type="submit" variant="primary" pending={pending} disabled={blocked}>Save purchase order</Button>}
 </ApplicationPageStack></form></ApplicationCard>
 {record&&["confirmed","closed"].includes(record.state)&&<Fulfillment key={record.version} api={api} record={record} canManage={canManage} disabled={pending||blocked||dirty} inventoryEnabled={inventoryEnabled} financeEnabled={financeEnabled} run={run} navigate={navigate}/>}
 </ApplicationPageStack>}
 </ResourceDetailShell><ResourceActionConfirmationDialog open={!!leave} title="Discard unsaved changes?" actionLabel="Discard changes" confirmButtonLabel="Discard and leave" confirmationValue="" onConfirmationValueChange={()=>{}} onClose={()=>setLeave(null)} onConfirm={()=>{const intent=leave;state.current.dirty=false;setDirty(false);setLeave(null);intent?.resume();}} description="Your unsaved purchase order changes will be lost."/>
 <ResourceActionConfirmationDialog open={!!action} title={actions[action??""]??"Confirm action"} actionLabel={actions[action??""]??"Continue"} confirmButtonLabel="Continue" confirmationValue="" onConfirmationValueChange={()=>{}} onClose={()=>{if(!pending)setAction(null);}} onConfirm={()=>run(action!)} pending={pending} confirmDisabled={blocked} error={error||undefined} description={action==="rfq"?"Mark the request for quotation ready for supplier review. No email is sent.":action==="confirm"?"Confirm these commercial terms. Confirmed orders cannot be edited.":action==="cancel"?"Cancel this commercial document while retaining its history. Linked downstream records can prevent cancellation.":action==="close"?"Close this order after every line is received. Later supplier returns still require review.":"Return the purchase order to draft so you can revise its terms."}/></>;
}
