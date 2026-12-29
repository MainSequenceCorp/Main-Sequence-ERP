import {useEffect,useRef,useState} from "react";
import {Button,Input,Textarea,useFieldControlProps} from "@dev-mainsequence/command-center-sdk/controls";
import {ApplicationCard,ApplicationPageStack} from "@dev-mainsequence/command-center-sdk/layout";
import {ResourceActionConfirmationDialog,ResourceDetailShell,ResourcePicker} from "@dev-mainsequence/command-center-sdk/views";
import {FormField, ReadOnlyField} from "../FormField";
import {normalizeDisplayName} from "../reference-display";
import {ApiError,FinanceApi,ROOT,type FinanceRecord,type Allocation,type AllocationPage,type SourceOrder} from "./api";
import {Reference} from "./Reference";
import {InvoiceFileCard} from "./InvoiceFileCard";
import {InvoiceLines, draftLine, lineAmounts, type DraftLine} from "./InvoiceLines";
import {ImportInformation, ImportPosting, Recheck, useImportPosting} from "./ImportPosting";
import {link} from "./accounting/model";
import {IntakeReviews} from "./IntakeReviews";
import {DocumentSummary, SavedTerms, documentTitle} from "./DocumentSummary";
import {CollectionReview} from "./CollectionReview";
import "./document.css";

type Draft={name:string;kind:string;party_uid:string;operating_company_uid:string;currency_uid:string;document_date:string;due_date:string|null;notes:string;external_reference:string;amount:string;lines:DraftLine[]};
const today=()=>new Date().toISOString().slice(0,10);
const empty=():Draft=>({name:"",kind:"customer",party_uid:"",operating_company_uid:"",currency_uid:"",document_date:today(),due_date:null,notes:"",external_reference:"",amount:"0",lines:[]});

const refFields = [
 ['party_uid', 'Customer / vendor', 'parties', 'Choose the customer or vendor named on this record.'],
 ['operating_company_uid', 'Operating company', 'companies', 'Choose the company that keeps this record in its accounts.'],
 ['currency_uid', 'Currency', 'currencies', "Choose the operating company's accounting currency."],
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
 const [record,setRecord]=useState<FinanceRecord|null>(null),[draft,setDraft]=useState<Draft>(empty),[loading,setLoading]=useState(!creating),[writing,setWriting]=useState(false),[dirty,setDirty]=useState(false),[blocked,setBlocked]=useState(false),[error,setError]=useState(''),[reload,setReload]=useState(0);
 const posting = useImportPosting(api, invoice && !loading && record?.kind === "vendor" && record.state !== "void" ? record : null, canPost);
 const policy = posting && "decision" in posting && posting.decision.can_recheck ? posting.policy : undefined;
 const [recheckResult, setRecheckResult] = useState("");
 const [checking, setChecking] = useState(false);
 const pending = writing || checking;
 useEffect(() => { setRecheckResult(""); }, [record, dirty, reload]);
 const currency = record && draft.currency_uid === record.currency_uid ? record.currency_code : undefined;
 const totalsPending = invoice && !fromSales && (record?.state === 'draft' || !record) &&
   (draft.lines.length !== (record?.lines.length ?? 0) || draft.lines.some(line => !currency || !lineAmounts(line)));
 const [dialog,setDialog]=useState<'post'|'void'|'allocate'|'reverse'|null>(null),[reason,setReason]=useState(''),[leave,setLeave]=useState<{resume:()=>void}|null>(null);
 const [sourceUid,setSourceUid]=useState(''),[source,setSource]=useState<SourceOrder|null>(null),[taxRate,setTaxRate]=useState('0');
 const [invoiceUid,setInvoiceUid]=useState(''),[allocationAmount,setAllocationAmount]=useState(''),[selectedAllocation,setSelectedAllocation]=useState<Allocation|null>(null);
 const [allocationPage,setAllocationPage]=useState<AllocationPage|null>(null),[allocationLoading,setAllocationLoading]=useState(false);
 const requestUid=useRef(crypto.randomUUID()),state=useRef({dirty:false,pending:false});
 const apply=(row:FinanceRecord|null)=>{setRecord(row);setAllocationPage(row?{items:row.allocations,pageInfo:row.allocations_page_info}:null);setDraft(row?{...Object.fromEntries(Object.keys(empty()).filter(k=>k!=='lines').map(k=>[k,String(k==='amount'?row.total:row[k]??'')])),lines:(row.lines??[]).map(draftLine)} as Draft:empty());setDirty(false);state.current.dirty=false;setBlocked(false);};
 const change=(patch:Partial<Draft>)=>{setDraft(current=>({...current,...patch}));setDirty(true);state.current.dirty=true;};
 const markDirty=()=>{setDirty(true);state.current.dirty=true;};
 useEffect(()=>{const guard=(event:Event)=>{if(state.current.pending||state.current.dirty){event.preventDefault();if(!state.current.pending)setLeave((event as CustomEvent<{resume:()=>void}>).detail);}};const unload=(event:BeforeUnloadEvent)=>{if(state.current.pending||state.current.dirty){event.preventDefault();event.returnValue='';}};window.addEventListener('crm:before-navigate',guard);window.addEventListener('beforeunload',unload);return()=>{window.removeEventListener('crm:before-navigate',guard);window.removeEventListener('beforeunload',unload);};},[]);
 useEffect(()=>{const abort=new AbortController();setError('');setBlocked(false);if(creating){apply(null);setLoading(false);return;}setLoading(true);void api.request<FinanceRecord>({path:`${ROOT}/${resource}/${uid}/`,signal:abort.signal}).then(row=>{if(!abort.signal.aborted)apply(row);}).catch(cause=>{if(!abort.signal.aborted)setError(cause.message);}).finally(()=>{if(!abort.signal.aborted)setLoading(false);});return()=>abort.abort();},[api,resource,uid,reload]);
 useEffect(()=>{setSource(null);if(!sourceUid)return;const abort=new AbortController();void api.request<SourceOrder>({path:`${ROOT}/sales-orders/${sourceUid}/`,signal:abort.signal}).then(row=>{if(!abort.signal.aborted)setSource(row);}).catch(cause=>{if(!abort.signal.aborted)setError(cause.message);});return()=>abort.abort();},[api,sourceUid]);
 const locked=!canWrite||pending||blocked||!!record&&record.state!=='draft',sourceLocked=!!(record?.source_order_uid||record?.source_purchase_order_uid);
 const dueDateRequired=invoice&&(fromSales||draft.kind==='customer');
 const dueDate=draft.due_date??(dueDateRequired?today():'');
 const operation=async(job:()=>Promise<FinanceRecord>,created=false)=>{if(state.current.pending||blocked)return false;state.current.pending=true;setWriting(true);setError('');try{const row=await job();apply(row);setDialog(null);setReason('');setInvoiceUid('');setAllocationAmount('');state.current.pending=false;if(created)navigate(`/finance/${resource}/${row.uid}`);return true;}catch(cause){const uncertain=!(cause instanceof ApiError)||cause.status>=500;setError(`${cause instanceof Error?cause.message:'Request failed'}${uncertain?' The result is uncertain. Check the saved record before trying again.':''}`);if(uncertain||cause instanceof ApiError&&cause.status===409)setBlocked(true);return false;}finally{state.current.pending=false;setWriting(false);}};
 const save=()=>operation(()=>{
   const {lines,due_date:_dueDate,external_reference,amount,...common}=draft;
   const body=fromSales?{request_uid:requestUid.current,order_uid:source!.uid,expected_order_version:source!.version,name:draft.name,document_date:draft.document_date,due_date:dueDate,tax_rate:taxRate}:{...common,...(invoice?{due_date:dueDate||null,lines:lines.map(line=>line.values)}:{amount,external_reference}),...(record?{expected_version:record.version}:{request_uid:requestUid.current})};
   return api.request<FinanceRecord>({path:fromSales?`${ROOT}/invoices/from-sales/`:`${ROOT}/${resource}/${record?record.uid+'/':''}`,method:record?'PUT':'POST',body});
 },creating);
 const confirm=()=>void operation(async()=>{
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
 const postLabel=invoice?(record?.kind==='vendor'?'Post bill manually':'Post invoice manually'):'Post record';
 const voidLabel=invoice?(record?.kind==='vendor'?'Void bill':'Void invoice'):'Void record';
 const dialogTitle=dialog==='post'?postLabel:dialog==='void'?voidLabel:dialog==='allocate'?'Allocate payment':'Reverse allocation';
 const heading = record ? documentTitle(record, invoice) : fromSales ? 'Invoice Sales order' : invoice ? 'New invoice or bill' : 'Record payment';
 return <><div className="erp-control-surface finance-document"><ResourceDetailShell
   loading={loading} error={!creating&&!record?error||null:null} contentVariant="plain"
   breadcrumbs={[{id:resource,label:title,onSelect:()=>navigate(`/finance/${resource}`)},{id:uid,label:heading}]}
   headerActions={<>
     {invoice && record && !loading && <CollectionReview
       key={record.uid + "/" + record.version + "/" + record.collection_method_version}
       api={api} bill={record} canWrite={canWrite} disabled={dirty || pending || blocked || !!dialog}
       onBusy={busy => { state.current.pending = busy; setChecking(busy); if (busy) setError(""); }}
       onError={(message, mustReload) => { setError(message); setBlocked(mustReload); }}
       reload={() => setReload(value => value + 1)}
     />}
     <Button variant="secondary" onClick={()=>navigate(`/finance/${resource}`)}>Back to list</Button>
     <Button variant="secondary" onClick={()=>navigate(`/docs/finance/${resource}/`)}>Help</Button>
   </>}
   summary={record ? <DocumentSummary totalsPending={totalsPending} record={record} invoice={invoice} navigate={navigate}
     postingFeedback={!dirty && record.state === "draft" ? recheckResult : undefined}
     automaticPosting={canPost && record.state === "draft" ? policy?.enabled : undefined}>
      {canPost&&record.state!=='void'&&<div className="posting-actions" role="group" aria-label="Record actions">
        {record.state==='draft'&&!api.accounting&&<Button variant="primary" disabled={loading||dirty||pending||blocked} onClick={()=>setDialog('post')}>{postLabel}</Button>}
        {record.state === "draft" && policy && <Recheck
          key={record.uid + "/" + record.version + "/" + policy.version}
          api={api} bill={record} policy={policy} disabled={loading || dirty || pending || blocked || !!dialog}
          onBusy={busy => { state.current.pending = busy; setChecking(busy); if (busy) setError(""); }}
          onResult={setRecheckResult} onError={(message, mustReload) => { setError(message); setBlocked(mustReload); }}
          reload={() => setReload(value => value + 1)}
        />}
        <Button variant="secondary" className="erp-destructive" disabled={loading||dirty||pending||blocked} onClick={()=>setDialog('void')}>{voidLabel}</Button>
      </div>}
   </DocumentSummary> : null}>
 {!loading&&(creating||record)&&<ApplicationPageStack>
 {record && api.accounting && <div><Button disabled={dirty || pending || blocked || !!dialog}
   onClick={() => navigate(link("review", record.operating_company_uid, invoice ? "invoice" : "payment", record.uid))}>
   {record.state === "draft" ? "Review accounting" : "View journal entries"}
 </Button>
 {record.state === "void" && <ReadOnlyField label="Reason for voiding" value={String(record.void_reason || "Unavailable")}
   help="The reason given when this document was voided." />}
 </div>}
 {error&&<ApplicationCard><p role="alert">{error}</p>{blocked&&(record?<Button variant="secondary" onClick={()=>{setDialog(null);setReload(n=>n+1);}}>Reload saved record</Button>:<Button variant="secondary" onClick={()=>void checkCreated()}>Check saved record</Button>)}</ApplicationCard>}
 {posting && record && <ImportPosting
   key={record.uid + '/' + record.version}
   bill={record} check={posting} disabled={dirty || pending || blocked || !!dialog}
   reload={() => setReload(n => n + 1)}
 />}
 {dirty && record && canPost && <p role="status">Save your changes before recording or voiding this document.</p>}
 <ApplicationCard header={<h2>{record?'Financial terms':fromSales?'Invoice Sales order':invoice?'New invoice or bill':'Record payment'}</h2>}>
 {record && (record.state !== "draft" || !canWrite)
   ? <SavedTerms record={record} invoice={invoice}/>
   : <form className="finance-terms" onSubmit={event=>{event.preventDefault();void save();}}><div className="finance-fields">
 <FormField label="Reference" help="Use a unique reference to find this record in Finance. This can differ from the supplier’s invoice number." required disabled={locked}><Input required maxLength={64} placeholder={invoice ? "e.g. INV-2026-0042" : "e.g. PMT-2026-0042"} value={draft.name} onChange={e=>change({name:e.target.value})}/></FormField>
 {!fromSales && (invoice && (sourceLocked || record?.invoice_file)
   ? <ReadOnlyField label="Kind" value={draft.kind === "vendor" ? "Vendor bill" : "Customer invoice"}
       help={sourceLocked ? "The linked order determines the document kind." : "The invoice document determines the kind of record."} />
   : <FormField label="Kind" help={invoice ? "Choose Customer invoice for a sale or Vendor bill for a purchase." : "Choose Customer receipt for money received or Vendor payment for money paid."} required disabled={locked||sourceLocked||!!record?.invoice_file}><DocumentKind invoice={invoice} value={draft.kind} onChange={value=>change({kind:value})}/></FormField>)}
 <FormField label="Document date" help={invoice ? "Use the date the invoice or bill was issued." : "Use the date the money was received or paid."} required disabled={locked}><Input type="date" required value={draft.document_date} onChange={e=>change({document_date:e.target.value})}/></FormField>
 {invoice&&<FormField label="Due date" help={dueDateRequired
   ? "Choose a due date on or after the document date."
   : "Leave blank if the bill does not state a due date. Use a date on or after the document date."}
   required={dueDateRequired} disabled={locked}>
   <Input type="date" min={draft.document_date} required={dueDateRequired} value={dueDate} onChange={e=>change({due_date:e.target.value})}/>
 </FormField>}
 {fromSales?<><FormField label="Sales order" help="Choose the confirmed sales order you want to invoice in full." required disabled={locked}><Reference api={api} resource="orders" label="Sales order" value={sourceUid} onChange={value=>{setSourceUid(value);setError('');markDirty();}}/></FormField>{source&&<p>{source.customer_name} · Net amount: {source.net_total} {source.currency_code}</p>}<FormField label="Tax (%)" help="Enter the tax rate as a percentage for every line on this invoice. Use 0 if no tax applies." required disabled={locked}><Input inputMode="decimal" required placeholder="e.g. 20" value={taxRate} onChange={e=>{setTaxRate(e.target.value);markDirty();}}/></FormField><p>Creates one full invoice from the confirmed order. Quantities, prices and customer details come from that order.</p></>:<>
 {refFields.map(([key,label,reference,help])=><FormField key={key} label={label} help={help} required disabled={locked||sourceLocked}><Reference api={api} resource={reference} label={label} value={draft[key]} selectedLabel={record?.[key]===draft[key]?record?.[key==='party_uid'?'party_name':key==='currency_uid'?'currency_code':'company_name']:undefined} onChange={value=>change({[key]:value})}/></FormField>)}
 <FormField label="Notes" help="Add context your team should keep with this record." disabled={locked}><Textarea maxLength={4000} placeholder="e.g. Covers the June installation" value={draft.notes} onChange={e=>change({notes:e.target.value})}/></FormField>
 {!invoice&&<><FormField label="Amount" help="Enter the total amount already received or paid in the selected currency." required disabled={locked}><Input required inputMode="decimal" placeholder="e.g. 250.00" value={draft.amount} onChange={e=>change({amount:e.target.value})}/></FormField><FormField label="External reference" help="Enter the reference shown on the bank entry, receipt or payment confirmation." disabled={locked}><Input maxLength={200} placeholder="e.g. TXN-5812" value={draft.external_reference} onChange={e=>change({external_reference:e.target.value})}/></FormField><p>This records a payment already observed. It does not transfer money.</p></>}
 {invoice && <InvoiceLines lines={draft.lines} currency={currency} totalsPending={totalsPending}
   locked={locked} sourceLocked={sourceLocked} onChange={lines => change({lines})} />}
 </>}
 {canWrite&&(!record||record.state==='draft')&&<Button type="submit" variant="primary" pending={writing} disabled={pending||blocked||fromSales&&!source}>Save record</Button>}
 </div></form>}
 {record?.source_purchase_order_uid&&<Button variant="secondary" onClick={()=>navigate(`/purchasing/orders/${record.source_purchase_order_uid}`)}>Open purchase order</Button>}{record?.source_order_uid&&<Button variant="secondary" onClick={()=>navigate(`/sales/orders/${record!.source_order_uid}`)}>Open Sales order {record!.source_order_name}</Button>}
 </ApplicationCard>
 {invoice && record && <InvoiceFileCard
   api={api}
   invoice={record}
   canWrite={canWrite}
   disabled={dirty || pending || blocked}
   pending={pending}
   reloadInvoice={() => setReload(value => value + 1)}
   change={(requestUid, command) =>
     operation(() => api.changeInvoiceDocument(record.uid, record.version, requestUid, command))}
 />}
 {posting && <ImportInformation check={posting} />}
 {invoice && record?.kind === "vendor" && <IntakeReviews api={api} canWrite={canWrite}
   scope={{target_kind:"invoice",target_uid:record.uid,company:record.operating_company_uid}} />}
 {record&&<>
 {!invoice&&canPost&&record.state==='posted'&&<ApplicationCard header={<h2>Allocate payment</h2>}><ApplicationPageStack><FormField label="Invoice or bill" help="Choose a posted invoice or bill with the same customer or vendor, company and currency as this payment." required disabled={pending||blocked}><Reference api={api} resource="invoices" label="Invoice or bill" value={invoiceUid} onChange={setInvoiceUid}/></FormField><FormField label="Allocation amount" help="Enter how much of this payment to apply. It cannot exceed either record's remaining balance." required disabled={pending||blocked}><Input inputMode="decimal" placeholder="e.g. 100.00" value={allocationAmount} onChange={e=>setAllocationAmount(e.target.value)}/></FormField><Button variant="primary" disabled={!invoiceUid||!allocationAmount||pending||blocked} onClick={()=>setDialog('allocate')}>Allocate payment</Button></ApplicationPageStack></ApplicationCard>}
 <ApplicationCard header={<h2>Payment allocations</h2>}><ApplicationPageStack>{!allocationPage?.items.length?<p>No payment allocations recorded.</p>:allocationPage.items.map(allocation=>{
  const invoiceName=normalizeDisplayName(allocation.invoice_reference,allocation.invoice_uid)??"Invoice or bill";
  const paymentName=normalizeDisplayName(allocation.payment_reference,allocation.payment_uid)??"Payment";
  return <ApplicationCard key={allocation.uid}><ApplicationPageStack>
   <div className="finance-facts">
     <ReadOnlyField label="Invoice or bill" value={invoiceName} help="The document this payment was applied to." />
     <ReadOnlyField label="Payment" value={paymentName} help="The payment used to cover the balance." />
     <ReadOnlyField label="Amount applied" value={allocation.amount + " " + record.currency_code} help="The part of the payment applied to this document." />
     <ReadOnlyField label="Allocation status" value={allocation.state === "active" ? "Active" : allocation.state === "reversed" ? "Reversed" : allocation.state}
       help="An active allocation reduces the balance. A reversed allocation no longer counts towards payment." />
   </div>
   <div className="posting-actions">
   <Button variant="secondary" onClick={()=>navigate(`/finance/${invoice?'payments':'invoices'}/${invoice?allocation.payment_uid:allocation.invoice_uid}`)}>Open {invoice?paymentName:invoiceName}</Button>
   {canPost&&allocation.state==='active'&&<Button variant="secondary" className="erp-destructive" disabled={pending||blocked} aria-label={`Reverse allocation of ${allocation.amount} ${record.currency_code} between ${paymentName} and ${invoiceName}`} onClick={()=>{setSelectedAllocation(allocation);setDialog('reverse');}}>Reverse allocation</Button>}
   </div>
  </ApplicationPageStack></ApplicationCard>;
 })}{allocationPage&&allocationPage.pageInfo.totalItems>25&&<><p>Allocation history page {allocationPage.pageInfo.pageIndex+1}</p><Button variant="secondary" disabled={allocationLoading||pending||!allocationPage.pageInfo.hasPreviousPage} onClick={()=>void loadAllocations(allocationPage.pageInfo.pageIndex-1)}>Previous allocations</Button><Button variant="secondary" disabled={allocationLoading||pending||!allocationPage.pageInfo.hasNextPage} onClick={()=>void loadAllocations(allocationPage.pageInfo.pageIndex+1)}>Next allocations</Button></>}</ApplicationPageStack></ApplicationCard>
 {!api.accounting && <ApplicationCard header={<h2>Accounting entries</h2>}>
   <ApplicationPageStack>
     {record.postings.length ? <table className="finance-postings" aria-label="Accounting entries">
       <thead><tr><th scope="col">Entry</th><th scope="col">Account</th><th scope="col">Amount ({record.currency_code})</th></tr></thead>
       <tbody>{record.postings.map(posting => <tr key={`${posting.phase}:${posting.account_role}`}>
         <td>{posting.phase === "void" ? "Reversal" : "Posting"}</td>
         <td>{posting.account_role.replaceAll("_"," ")}</td>
         <td>{posting.amount}</td>
       </tr>)}</tbody>
     </table> : <p>No entries until this document is recorded in the accounts.</p>}
     {record.postings.length > 0 && <p>Positive amounts are debits. Negative amounts are credits.</p>}
     {record.state === "void" && <dl><dt>Reason for voiding</dt><dd>{String(record.void_reason)}</dd></dl>}
   </ApplicationPageStack>
 </ApplicationCard>}
 </>}
 </ApplicationPageStack>}
 </ResourceDetailShell></div>
 <ResourceActionConfirmationDialog open={!!leave} title="Discard unsaved changes?" actionLabel="Discard changes" confirmButtonLabel="Discard and leave" confirmationValue="" onConfirmationValueChange={()=>{}} onClose={()=>setLeave(null)} onConfirm={()=>{const intent=leave;state.current.dirty=false;setDirty(false);setLeave(null);intent?.resume();}} description="Your unsaved financial terms will be lost."/>
 <ResourceActionConfirmationDialog open={!!dialog} title={dialogTitle} actionLabel={dialogTitle} confirmButtonLabel={invoice && dialog === "post" ? (record?.kind === "vendor" ? "Post bill" : "Post invoice") : "Continue"} confirmationValue="" onConfirmationValueChange={()=>{}} onClose={()=>{if(!pending)setDialog(null);}} onConfirm={confirm} pending={pending} confirmDisabled={blocked||dialog==='void'&&!reason.trim()} error={error||undefined} description={dialog==='post'?(record && invoice ? `Record ${heading} for ${record.total} ${record.currency_code} in the accounts of ${record.company_name}? This locks the financial terms. It does not record a payment or send money.` : 'Post the saved financial terms. Posted terms cannot be edited.'):dialog==='void'?'Retain the history and reverse posted amounts. Active allocations must be reversed first.':dialog==='allocate'?'Apply this recorded payment amount to the selected invoice or bill. Both records must match customer/vendor, company and currency.':'Reverse this allocation and restore the remaining invoice and payment balances.'}>{dialog==='void'&&<FormField label="Reason" help="Explain why this record is being voided. The reason stays with the record's history." required disabled={pending}><Textarea value={reason} placeholder="e.g. Duplicate invoice entered in error" maxLength={1000} onChange={e=>setReason(e.target.value)}/></FormField>}</ResourceActionConfirmationDialog>
 </>;
}
