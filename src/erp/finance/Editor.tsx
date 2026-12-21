import {useEffect,useRef,useState} from "react";
import {Button,Input,Textarea,useFieldControlProps} from "@dev-mainsequence/command-center-sdk/controls";
import {ApplicationCard,ApplicationPageStack} from "@dev-mainsequence/command-center-sdk/layout";
import {EntitySummary,ResourceActionConfirmationDialog,ResourceDetailShell,ResourcePicker} from "@dev-mainsequence/command-center-sdk/views";
import {FormField} from "../FormField";
import {normalizeDisplayName} from "../reference-display";
import {ApiError,FinanceApi,ROOT,type FinanceRecord,type FinanceLine,type Allocation,type AllocationPage,type SourceOrder} from "./api";
import {Reference} from "./Reference";
import {IntakeReviews} from "./IntakeReviews";
import {InvoiceFileCard} from "./InvoiceFileCard";

type Draft={name:string;kind:string;party_uid:string;operating_company_uid:string;currency_uid:string;document_date:string;due_date:string;notes:string;external_reference:string;amount:string;lines:FinanceLine[]};
const empty=():Draft=>({name:"",kind:"customer",party_uid:"",operating_company_uid:"",currency_uid:"",document_date:new Date().toISOString().slice(0,10),due_date:new Date().toISOString().slice(0,10),notes:"",external_reference:"",amount:"0",lines:[]});
const refFields = [
 ['party_uid', 'Customer / vendor', 'parties', 'Choose the customer or vendor named on this record.'],
 ['operating_company_uid', 'Operating company', 'companies', 'Choose the company that keeps this record in its accounts.'],
 ['currency_uid', 'Currency', 'currencies', "Choose the operating company's accounting currency."],
] as const;
const lineFields = [
 ['description', 'Description', 'Describe the product or service covered by this line.', 'e.g. On-site installation'],
 ['quantity', 'Quantity', 'Enter the quantity covered by this line.', 'e.g. 2'],
 ['unit_price', 'Unit price', 'Enter the price for one unit before discount and tax.', 'e.g. 125.00'],
 ['discount', 'Discount (%)', 'Enter the percentage deducted from this line. Use 0 for no discount.', 'e.g. 10'],
 ['tax_rate', 'Tax (%)', 'Enter the tax rate as a percentage. Use 0 if no tax applies.', 'e.g. 20'],
] as const;

function DocumentKind({ invoice, value, onChange }: { invoice: boolean; value: string; onChange: (value: string) => void }) {
 const control = useFieldControlProps();
 const options = [
   { value: 'customer', label: invoice ? 'Customer invoice' : 'Customer receipt' },
   { value: 'vendor', label: invoice ? 'Vendor bill' : 'Vendor payment' },
 ];
 return <ResourcePicker {...control} ariaLabel="Kind" fullWidth value={value} options={options} onValueChange={onChange} />;
}

export function Editor({api,resource,uid,canWrite,canPost,navigate}:{api:FinanceApi;resource:"invoices"|"payments";uid:string;canWrite:boolean;canPost:boolean;navigate:(path:string)=>void}) {
 const creating=uid==='new'||uid==='from-sales',fromSales=uid==='from-sales',invoice=resource==='invoices';
 const title=invoice?'Invoices and bills':'Payments';
 const [record,setRecord]=useState<FinanceRecord|null>(null),[draft,setDraft]=useState<Draft>(empty),[loading,setLoading]=useState(!creating),[pending,setPending]=useState(false),[dirty,setDirty]=useState(false),[blocked,setBlocked]=useState(false),[error,setError]=useState(''),[reload,setReload]=useState(0);
 const [dialog,setDialog]=useState<'post'|'void'|'allocate'|'reverse'|null>(null),[reason,setReason]=useState(''),[leave,setLeave]=useState<{resume:()=>void}|null>(null);
 const [sourceUid,setSourceUid]=useState(''),[source,setSource]=useState<SourceOrder|null>(null),[taxRate,setTaxRate]=useState('0');
 const [invoiceUid,setInvoiceUid]=useState(''),[allocationAmount,setAllocationAmount]=useState(''),[selectedAllocation,setSelectedAllocation]=useState<Allocation|null>(null);
 const [allocationPage,setAllocationPage]=useState<AllocationPage|null>(null),[allocationLoading,setAllocationLoading]=useState(false);
 const requestUid=useRef(crypto.randomUUID()),state=useRef({dirty:false,pending:false});
 const apply=(row:FinanceRecord|null)=>{setRecord(row);setAllocationPage(row?{items:row.allocations,pageInfo:row.allocations_page_info}:null);setDraft(row?{...Object.fromEntries(Object.keys(empty()).filter(k=>k!=='lines').map(k=>[k,String(k==='amount'?row.total:row[k]??'')])),lines:(row.lines??[]).map(line=>({description:line.description,quantity:line.quantity,unit_price:line.unit_price,discount:line.discount,tax_rate:line.tax_rate}))} as Draft:empty());setDirty(false);state.current.dirty=false;setBlocked(false);};
 const change=(patch:Partial<Draft>)=>{setDraft(current=>({...current,...patch}));setDirty(true);state.current.dirty=true;};
 const markDirty=()=>{setDirty(true);state.current.dirty=true;};
 useEffect(()=>{const guard=(event:Event)=>{if(state.current.pending||state.current.dirty){event.preventDefault();if(!state.current.pending)setLeave((event as CustomEvent<{resume:()=>void}>).detail);}};const unload=(event:BeforeUnloadEvent)=>{if(state.current.pending||state.current.dirty){event.preventDefault();event.returnValue='';}};window.addEventListener('crm:before-navigate',guard);window.addEventListener('beforeunload',unload);return()=>{window.removeEventListener('crm:before-navigate',guard);window.removeEventListener('beforeunload',unload);};},[]);
 useEffect(()=>{const abort=new AbortController();setError('');setBlocked(false);if(creating){apply(null);setLoading(false);return;}setLoading(true);void api.request<FinanceRecord>({path:`${ROOT}/${resource}/${uid}/`,signal:abort.signal}).then(row=>{if(!abort.signal.aborted)apply(row);}).catch(cause=>{if(!abort.signal.aborted)setError(cause.message);}).finally(()=>{if(!abort.signal.aborted)setLoading(false);});return()=>abort.abort();},[api,resource,uid,reload]);
 useEffect(()=>{setSource(null);if(!sourceUid)return;const abort=new AbortController();void api.request<SourceOrder>({path:`${ROOT}/sales-orders/${sourceUid}/`,signal:abort.signal}).then(row=>{if(!abort.signal.aborted)setSource(row);}).catch(cause=>{if(!abort.signal.aborted)setError(cause.message);});return()=>abort.abort();},[api,sourceUid]);
 const locked=!canWrite||pending||blocked||!!record&&record.state!=='draft',sourceLocked=!!(record?.source_order_uid||record?.source_purchase_order_uid);
 const operation=async(job:()=>Promise<FinanceRecord>,created=false)=>{if(state.current.pending||blocked)return;state.current.pending=true;setPending(true);setError('');try{const row=await job();apply(row);setDialog(null);setReason('');setInvoiceUid('');setAllocationAmount('');state.current.pending=false;if(created)navigate(`/finance/${resource}/${row.uid}`);}catch(cause){const uncertain=!(cause instanceof ApiError)||cause.status>=500;setError(`${cause instanceof Error?cause.message:'Request failed'}${uncertain?' The result is uncertain. Check the saved record before trying again.':''}`);if(uncertain||cause instanceof ApiError&&cause.status===409)setBlocked(true);}finally{state.current.pending=false;setPending(false);}};
 const save=()=>operation(()=>{
   const {lines,due_date,external_reference,amount,...common}=draft;
   const body=fromSales?{request_uid:requestUid.current,order_uid:source!.uid,expected_order_version:source!.version,name:draft.name,document_date:draft.document_date,due_date:draft.due_date,tax_rate:taxRate}:{...common,...(invoice?{due_date,lines}:{amount,external_reference}),...(record?{expected_version:record.version}:{request_uid:requestUid.current})};
   return api.request<FinanceRecord>({path:fromSales?`${ROOT}/invoices/from-sales/`:`${ROOT}/${resource}/${record?record.uid+'/':''}`,method:record?'PUT':'POST',body});
 },creating);
 const confirm=()=>operation(async()=>{
   if(dialog==='allocate'){
     const target=await api.request<FinanceRecord>({path:`${ROOT}/invoices/${invoiceUid}/`});
     const result=await api.request<{payment:FinanceRecord}>({path:`${ROOT}/allocations/`,method:'POST',body:{request_uid:crypto.randomUUID(),invoice_uid:invoiceUid,payment_uid:record!.uid,amount:allocationAmount,expected_invoice_version:target.version,expected_payment_version:record!.version}});
     return result.payment;
   }
   if(dialog==='reverse'){
     const other=await api.request<FinanceRecord>({path:`${ROOT}/${invoice?'payments':'invoices'}/${invoice?selectedAllocation!.payment_uid:selectedAllocation!.invoice_uid}/`});
     const result=await api.request<{invoice:FinanceRecord;payment:FinanceRecord}>({path:`${ROOT}/allocations/${selectedAllocation!.uid}/reverse/`,method:'POST',body:{expected_invoice_version:invoice?record!.version:other.version,expected_payment_version:invoice?other.version:record!.version}});
     return invoice?result.invoice:result.payment;
   }
   return api.request<FinanceRecord>({path:`${ROOT}/${resource}/${record!.uid}/${dialog}/`,method:'POST',body:{expected_version:record!.version,...(dialog==='void'?{reason}:{})}});
 });
 const checkCreated=async()=>{try{const row=await api.request<FinanceRecord>({path:`${ROOT}/${resource}/${requestUid.current}/`});apply(row);navigate(`/finance/${resource}/${row.uid}`);}catch(cause){if(cause instanceof ApiError&&cause.status===404){setBlocked(false);setError('No record was found for this attempt. You can retry saving with the same reference.');}else setError(cause instanceof Error?cause.message:'Could not check the saved record');}};
 const loadAllocations=async(pageIndex:number)=>{setAllocationLoading(true);setError('');try{setAllocationPage(await api.request<AllocationPage>({path:`${ROOT}/${resource}/${record!.uid}/allocations/`,query:{page_index:pageIndex,page_size:25}}));}catch(cause){setError(cause instanceof Error?cause.message:'Could not load allocation history');}finally{setAllocationLoading(false);}};
 const dialogTitle=dialog==='post'?'Post record':dialog==='void'?'Void record':dialog==='allocate'?'Allocate payment':'Reverse allocation';
 return <><ResourceDetailShell loading={loading} error={!creating&&!record?error||null:null} breadcrumbs={[{id:resource,label:title,onSelect:()=>navigate(`/finance/${resource}`)},{id:uid,label:record?.name??(fromSales?'Invoice Sales order':invoice?'New invoice or bill':'Record payment')}]} headerActions={<><Button onClick={()=>navigate(`/finance/${resource}`)}>Back to list</Button><Button onClick={()=>navigate(`/docs/finance/${resource}/`)}>Help</Button></>} summary={record?<EntitySummary summary={{entity:{id:record.uid,type:resource,title:record.name},badges:[{key:'state',label:record.state,tone:record.state==='posted'?'success':'neutral'}],inline_fields:[{key:'party',label:'Customer / vendor',value:record.party_name},{key:'company',label:'Operating company',value:record.company_name},{key:'version',label:'Version',value:record.version},{key:'payments',label:'Payment status',value:record.payment_status}],highlight_fields:[{key:'total',label:'Total',value:`${record.total} ${record.currency_code}`},{key:'remaining',label:invoice?'Amount due':'Unallocated amount',value:`${record.remaining} ${record.currency_code}`}],stats:[]}}/>:null}>
 {!loading&&(creating||record)&&<ApplicationPageStack>
 {error&&<ApplicationCard><p role="alert">{error}</p>{blocked&&(record?<Button onClick={()=>{setDialog(null);setReload(n=>n+1);}}>Reload saved record</Button>:<Button onClick={()=>void checkCreated()}>Check saved record</Button>)}</ApplicationCard>}
 {record&&canPost&&record.state!=='void'&&<ApplicationCard><ApplicationPageStack>{record.state==='draft'&&<Button disabled={dirty||pending||blocked} onClick={()=>setDialog('post')}>Post record</Button>}<Button disabled={dirty||pending||blocked} onClick={()=>setDialog('void')}>Void record</Button></ApplicationPageStack></ApplicationCard>}
 <ApplicationCard header={<h2>{record?'Financial terms':fromSales?'Invoice Sales order':invoice?'New invoice or bill':'Record payment'}</h2>}><form onSubmit={event=>{event.preventDefault();void save();}}><ApplicationPageStack>
 <FormField label="Reference" help="Use a unique reference to find this financial record later." required disabled={locked}><Input required maxLength={64} placeholder={invoice ? "e.g. INV-2026-0042" : "e.g. PMT-2026-0042"} value={draft.name} onChange={e=>change({name:e.target.value})}/></FormField>
 {!fromSales&&<FormField label="Kind" help={invoice ? "Choose Customer invoice for a sale or Vendor bill for a purchase." : "Choose Customer receipt for money received or Vendor payment for money paid."} required disabled={locked||sourceLocked||!!record?.invoice_file}><DocumentKind invoice={invoice} value={draft.kind} onChange={value=>change({kind:value})}/></FormField>}
 <FormField label="Document date" help={invoice ? "Use the date the invoice or bill was issued." : "Use the date the money was received or paid."} required disabled={locked}><Input type="date" required value={draft.document_date} onChange={e=>change({document_date:e.target.value})}/></FormField>
 {invoice&&<FormField label="Due date" help="Choose when payment is due. This date must be on or after the document date." required disabled={locked}><Input type="date" required value={draft.due_date} onChange={e=>change({due_date:e.target.value})}/></FormField>}
 {fromSales?<><FormField label="Sales order" help="Choose the confirmed sales order you want to invoice in full." required disabled={locked}><Reference api={api} resource="orders" label="Sales order" value={sourceUid} onChange={value=>{setSourceUid(value);setError('');markDirty();}}/></FormField>{source&&<p>{source.customer_name} · Net amount: {source.net_total} {source.currency_code}</p>}<FormField label="Tax (%)" help="Enter the tax rate as a percentage for every line on this invoice. Use 0 if no tax applies." required disabled={locked}><Input inputMode="decimal" required placeholder="e.g. 20" value={taxRate} onChange={e=>{setTaxRate(e.target.value);markDirty();}}/></FormField><p>Creates one full invoice from the confirmed order. Quantities, prices and customer details come from that order.</p></>:<>
 {refFields.map(([key,label,reference,help])=><FormField key={key} label={label} help={help} required disabled={locked||sourceLocked}><Reference api={api} resource={reference} label={label} value={draft[key]} selectedLabel={record?.[key]===draft[key]?record?.[key==='party_uid'?'party_name':key==='currency_uid'?'currency_code':'company_name']:undefined} onChange={value=>change({[key]:value})}/></FormField>)}
 <FormField label="Notes" help="Add context your team should keep with this record." disabled={locked}><Textarea maxLength={4000} placeholder="e.g. Covers the June installation" value={draft.notes} onChange={e=>change({notes:e.target.value})}/></FormField>
 {!invoice&&<><FormField label="Amount" help="Enter the total amount already received or paid in the selected currency." required disabled={locked}><Input required inputMode="decimal" placeholder="e.g. 250.00" value={draft.amount} onChange={e=>change({amount:e.target.value})}/></FormField><FormField label="External reference" help="Enter the reference shown on the bank entry, receipt or payment confirmation." disabled={locked}><Input maxLength={200} placeholder="e.g. TXN-5812" value={draft.external_reference} onChange={e=>change({external_reference:e.target.value})}/></FormField><p>This records a payment already observed. It does not transfer money.</p></>}
 {invoice&&<><h3>Invoice lines</h3><p>Tax percentages are entered explicitly. Save to calculate rounded net, tax and total amounts in the operating company currency.</p>{draft.lines.map((line,index)=><ApplicationCard key={index} header={<h3>Line {index+1}</h3>}><ApplicationPageStack>
 {lineFields.map(([key,label,help,placeholder])=><FormField key={key} label={`${label} ${index+1}`} help={help} required disabled={locked||sourceLocked&&key!=='tax_rate'}><Input required inputMode={key==='description'?'text':'decimal'} placeholder={placeholder} value={line[key]} onChange={e=>change({lines:draft.lines.map((existing,i)=>i===index?{...existing,[key]:e.target.value}:existing)})}/></FormField>)}
 {record?.lines[index]&&<p>Saved net: {record.lines[index].net_total} · Tax: {record.lines[index].tax_total} · Total: {record.lines[index].total} {record.currency_code}</p>}
 {!locked&&!sourceLocked&&<Button onClick={()=>change({lines:draft.lines.filter((_,i)=>i!==index)})}>Remove line {index+1}</Button>}
 </ApplicationPageStack></ApplicationCard>)}{!locked&&!sourceLocked&&<Button disabled={draft.lines.length>=100} onClick={()=>change({lines:[...draft.lines,{description:'',quantity:'1',unit_price:'0',discount:'0',tax_rate:'0'}]})}>Add line</Button>}</>}
 </>}
 {record?.source_purchase_order_uid&&<Button onClick={()=>navigate(`/purchasing/orders/${record.source_purchase_order_uid}`)}>Open purchase order</Button>}{record?.source_order_uid&&<Button onClick={()=>navigate(`/sales/orders/${record!.source_order_uid}`)}>Open Sales order {record!.source_order_name}</Button>}
 {canWrite&&(!record||record.state==='draft')&&<Button type="submit" variant="primary" pending={pending} disabled={blocked||fromSales&&!source}>Save record</Button>}
 </ApplicationPageStack></form></ApplicationCard>
 {invoice && record?.kind === "vendor" && <InvoiceFileCard
   api={api}
   bill={record}
   canAttach={canWrite}
   disabled={dirty || pending || blocked}
   attach={file => operation(() => api.attachInvoiceFile(record.uid, record.version, file))}
 />}
 {invoice && record?.kind === "vendor" && <IntakeReviews api={api}
   scope={{target_kind:"invoice",target_uid:record.uid,company:record.operating_company_uid}} />}
 {record&&<>
 {!invoice&&canPost&&record.state==='posted'&&<ApplicationCard header={<h2>Allocate payment</h2>}><ApplicationPageStack><FormField label="Invoice or bill" help="Choose a posted invoice or bill with the same customer or vendor, company and currency as this payment." required disabled={pending||blocked}><Reference api={api} resource="invoices" label="Invoice or bill" value={invoiceUid} onChange={setInvoiceUid}/></FormField><FormField label="Allocation amount" help="Enter how much of this payment to apply. It cannot exceed either record's remaining balance." required disabled={pending||blocked}><Input inputMode="decimal" placeholder="e.g. 100.00" value={allocationAmount} onChange={e=>setAllocationAmount(e.target.value)}/></FormField><Button disabled={!invoiceUid||!allocationAmount||pending||blocked} onClick={()=>setDialog('allocate')}>Allocate payment</Button></ApplicationPageStack></ApplicationCard>}
 <ApplicationCard header={<h2>Payment allocations</h2>}><ApplicationPageStack>{!allocationPage?.items.length?<p>No payment allocations recorded.</p>:allocationPage.items.map(allocation=>{
  const invoiceName=normalizeDisplayName(allocation.invoice_reference,allocation.invoice_uid)??"Invoice or bill";
  const paymentName=normalizeDisplayName(allocation.payment_reference,allocation.payment_uid)??"Payment";
  return <ApplicationCard key={allocation.uid}><ApplicationPageStack>
   <p>{invoiceName} · {paymentName} · {allocation.amount} {record.currency_code} · {allocation.state}</p>
   <Button onClick={()=>navigate(`/finance/${invoice?'payments':'invoices'}/${invoice?allocation.payment_uid:allocation.invoice_uid}`)}>Open {invoice?paymentName:invoiceName}</Button>
   {canPost&&allocation.state==='active'&&<Button disabled={pending||blocked} aria-label={`Reverse allocation of ${allocation.amount} ${record.currency_code} between ${paymentName} and ${invoiceName}`} onClick={()=>{setSelectedAllocation(allocation);setDialog('reverse');}}>Reverse allocation</Button>}
  </ApplicationPageStack></ApplicationCard>;
 })}{allocationPage&&allocationPage.pageInfo.totalItems>25&&<><p>Allocation history page {allocationPage.pageInfo.pageIndex+1}</p><Button disabled={allocationLoading||pending||!allocationPage.pageInfo.hasPreviousPage} onClick={()=>void loadAllocations(allocationPage.pageInfo.pageIndex-1)}>Previous allocations</Button><Button disabled={allocationLoading||pending||!allocationPage.pageInfo.hasNextPage} onClick={()=>void loadAllocations(allocationPage.pageInfo.pageIndex+1)}>Next allocations</Button></>}</ApplicationPageStack></ApplicationCard>
 <ApplicationCard header={<h2>Posting entries</h2>}><ApplicationPageStack>{record.postings.length?record.postings.map(posting=><p key={`${posting.phase}:${posting.account_role}`}>{posting.phase==='void'?'Reversal':'Posting'} · {posting.account_role.replaceAll('_',' ')} · {posting.amount} {record.currency_code}</p>):<p>No entries until this record is posted.</p>}{record.postings.length>0&&<p>Positive amounts are debits; negative amounts are credits.</p>}{record.state==='void'&&<p>Void reason: {String(record.void_reason)}</p>}</ApplicationPageStack></ApplicationCard>
 </>}
 </ApplicationPageStack>}
 </ResourceDetailShell>
 <ResourceActionConfirmationDialog open={!!leave} title="Discard unsaved changes?" actionLabel="Discard changes" confirmButtonLabel="Discard and leave" confirmationValue="" onConfirmationValueChange={()=>{}} onClose={()=>setLeave(null)} onConfirm={()=>{const intent=leave;state.current.dirty=false;setDirty(false);setLeave(null);intent?.resume();}} description="Your unsaved financial terms will be lost."/>
 <ResourceActionConfirmationDialog open={!!dialog} title={dialogTitle} actionLabel={dialogTitle} confirmButtonLabel="Continue" confirmationValue="" onConfirmationValueChange={()=>{}} onClose={()=>{if(!pending)setDialog(null);}} onConfirm={confirm} pending={pending} confirmDisabled={blocked||dialog==='void'&&!reason.trim()} error={error||undefined} description={dialog==='post'?'Post the saved financial terms. Posted terms cannot be edited.':dialog==='void'?'Retain the history and reverse posted amounts. Active allocations must be reversed first.':dialog==='allocate'?'Apply this recorded payment amount to the selected invoice or bill. Both records must match customer/vendor, company and currency.':'Reverse this allocation and restore the remaining invoice and payment balances.'}>{dialog==='void'&&<FormField label="Reason" help="Explain why this record is being voided. The reason stays with the record's history." required disabled={pending}><Textarea value={reason} placeholder="e.g. Duplicate invoice entered in error" maxLength={1000} onChange={e=>setReason(e.target.value)}/></FormField>}</ResourceActionConfirmationDialog>
 </>;
}
