import {useEffect,useRef,useState} from 'react';
import {Button,Input,Textarea,useFieldControlProps} from '@dev-mainsequence/command-center-sdk/controls';
import {ApplicationCard,ApplicationPageStack} from '@dev-mainsequence/command-center-sdk/layout';
import {ResourcePicker,ResourceActionConfirmationDialog} from '@dev-mainsequence/command-center-sdk/views';
import {FormField} from '../FormField';
import {normalizeDisplayName} from '../reference-display';
import {PurchasingApi,ROOT,type PurchasingLine,type PurchasingRecord,type FulfillmentState} from './api';
import {Reference} from './Reference';

function receiptLineName(line: PurchasingLine) {
 return normalizeDisplayName(line.description,line.uid)
  ?? normalizeDisplayName(line.snapshot?.item_name,line.item_uid);
}

function ReceiptLinePicker({ lines, value, onChange }: {
 lines: PurchasingRecord['lines'];
 value: string;
 onChange: (value: string) => void;
}) {
 const control = useFieldControlProps();
 const options = lines.map((line,index)=>{
  const name=receiptLineName(line);
  return {value:line.uid!,label:name?`${index+1}. ${name}`:`Order line ${index+1}`};
 });
 return <ResourcePicker {...control} ariaLabel="Receipt line" fullWidth options={options} value={value} onValueChange={onChange} />;
}
export function Fulfillment({api,record,canManage,disabled,inventoryEnabled,financeEnabled,run,navigate}:{api:PurchasingApi;record:PurchasingRecord;canManage:boolean;disabled:boolean;inventoryEnabled:boolean;financeEnabled:boolean;run:(command?:string,body?:Record<string,unknown>)=>Promise<void>;navigate:(path:string)=>void}){
 const [status,setStatus]=useState<FulfillmentState|null>(null),[error,setError]=useState(''),[attempt,setAttempt]=useState(0),[lineUid,setLineUid]=useState(record.lines[0]?.uid??''),[reason,setReason]=useState(''),[stock,setStock]=useState(''),[source,setSource]=useState(''),[destination,setDestination]=useState(''),[name,setName]=useState(''),[billName,setBillName]=useState(''),[documentDate,setDocumentDate]=useState(new Date().toISOString().slice(0,10)),[dueDate,setDueDate]=useState(new Date().toISOString().slice(0,10)),[tax,setTax]=useState('0'),[confirm,setConfirm]=useState<{label:string;path:string;body:Record<string,unknown>}|null>(null),[leave,setLeave]=useState<{resume:()=>void}|null>(null);
 const dirty=useRef(false),requestUid=useRef(crypto.randomUUID());
 const line=record.lines.find(x=>x.uid===lineUid),receipt=record.receipts.find(x=>x.line_uid===lineUid);
 const change=(setter:(v:string)=>void)=>(value:string)=>{dirty.current=true;setter(value);};
 useEffect(()=>{const controller=new AbortController();setError('');void api.request<FulfillmentState>({path:`${ROOT}/orders/${record.uid}/fulfillment/`,signal:controller.signal}).then(setStatus).catch(cause=>{if(!controller.signal.aborted)setError(cause.message);});return()=>controller.abort();},[api,record.uid,record.version,attempt]);
 useEffect(()=>{const guard=(event:Event)=>{if(dirty.current){event.preventDefault();setLeave((event as CustomEvent<{resume:()=>void}>).detail);}};const unload=(event:BeforeUnloadEvent)=>{if(dirty.current){event.preventDefault();event.returnValue='';}};window.addEventListener('crm:before-navigate',guard);window.addEventListener('beforeunload',unload);return()=>{window.removeEventListener('crm:before-navigate',guard);window.removeEventListener('beforeunload',unload);};},[]);
 const review=(label:string,path:string,body:Record<string,unknown>)=>setConfirm({label,path,body});
 return <><ApplicationCard header={<h2>Receipts and supplier bill</h2>}><ApplicationPageStack>
 {error?<p role="alert">{error}</p>:status?<p>{status.all_received?'All lines are received.':'Receipt is incomplete or goods were returned.'}</p>:<p role="status">Checking receipt status…</p>}<Button disabled={disabled} onClick={()=>setAttempt(n=>n+1)}>Refresh receipt status</Button>
 {status?.items.map(item=>{
  const index=record.lines.findIndex(line=>line.uid===item.line_uid);
  const name=index<0?'Order line':receiptLineName(record.lines[index])??`Order line ${index+1}`;
  return <p key={item.line_uid}>{name}: {item.state.replaceAll('_',' ')}</p>;
 })}
 <FormField label="Receipt line" help="Choose the order line you want to receive or accept." disabled={disabled}><ReceiptLinePicker lines={record.lines} value={lineUid} onChange={value=>{setLineUid(value);setStock('');setSource('');setDestination('');}}/></FormField>
 {line&&<p>Ordered: {line.quantity} {line.snapshot?.unit_name}{line.snapshot?.kind==='product'?` · Stock receipt: ${line.snapshot.stock_quantity} ${line.snapshot.stock_unit_name}`:''}</p>}
 {receipt&&<><p>Receipt record: {receipt.state}. {receipt.reason}</p>{receipt.movement_uid&&<Button disabled={disabled} onClick={()=>navigate(`/inventory/movements/${receipt.movement_uid}`)}>Open Inventory receipt</Button>}</>}
 {canManage&&record.state==='confirmed'&&!record.bill_uid&&<>
 {line?.snapshot?.kind==='service'&&(!receipt||receipt.state==='accepted')&&<><FormField label="Acceptance evidence" help={receipt ? "Explain why acceptance is being withdrawn." : "Record what confirms the supplier completed the service."} disabled={disabled}><Textarea value={reason} placeholder={receipt ? "e.g. The final inspection found missing work" : "e.g. Site supervisor signed off after testing"} maxLength={2000} onChange={e=>change(setReason)(e.target.value)}/></FormField><Button disabled={disabled||!reason.trim()} onClick={()=>review(receipt?'Revoke service acceptance':'Accept service',`lines/${lineUid}/${receipt?'revoke':'accept'}`,{reason,...(!receipt?{request_uid:requestUid.current}:{})})}>{receipt?'Revoke service acceptance':'Accept service'}</Button></>}
 {line?.snapshot?.kind==='product'&&!receipt&&(inventoryEnabled?<>
 <FormField label="Receipt reference" help="Enter a reference you can use to find this receipt in Inventory." disabled={disabled}><Input value={name} placeholder="e.g. GRN-0042" maxLength={200} onChange={e=>change(setName)(e.target.value)}/></FormField>
 <FormField label="Stock item" help="Choose the Inventory record for this product and operating company." disabled={disabled}><Reference api={api} resource="stock-items" label="Stock item" value={stock} match={{operating_company_uid:record.operating_company_uid,item_uid:line.item_uid}} onChange={change(setStock)}/></FormField>
 <FormField label="Supplier location" help="Choose the supplier location the goods came from." disabled={disabled}><Reference api={api} resource="locations" label="Supplier location" value={source} match={{operating_company_uid:record.operating_company_uid,usage:'supplier'}} onChange={change(setSource)}/></FormField>
 <FormField label="Receiving location" help="Choose your internal stock location where the goods arrived." disabled={disabled}><Reference api={api} resource="locations" label="Receiving location" value={destination} match={{operating_company_uid:record.operating_company_uid,usage:'internal'}} onChange={change(setDestination)}/></FormField>
 <Button disabled={disabled||!name.trim()||!stock||!source||!destination} onClick={()=>review('Create Inventory receipt',`lines/${lineUid}/receipt`,{request_uid:requestUid.current,name,stock_item_uid:stock,source_uid:source,destination_uid:destination})}>Create Inventory receipt</Button><p>Prepare and complete the receipt in Inventory. One full receipt is retained for each line, including after cancellation or return.</p>
 </>:<p>Inventory must be connected to receive physical products.</p>)}
 </>}
 {record.bill_uid?<Button disabled={disabled} onClick={()=>navigate(`/finance/invoices/${record.bill_uid}`)}>Open supplier bill</Button>:canManage&&(financeEnabled?<>
 <h3>Create supplier bill</h3><p>All lines must be fully received. Returns after billing require financial review; no credit is created automatically.</p>
 <FormField label="Bill reference" help="Enter the reference printed on the supplier's bill." disabled={disabled}><Input value={billName} placeholder="e.g. SUP-INV-712" maxLength={64} onChange={e=>change(setBillName)(e.target.value)}/></FormField>
 <FormField label="Bill date" help="Choose the issue date printed on the supplier's bill." disabled={disabled}><Input type="date" value={documentDate} onChange={e=>change(setDocumentDate)(e.target.value)}/></FormField>
 <FormField label="Bill due date" help="Choose the date the supplier expects payment. It must be on or after the bill date." disabled={disabled}><Input type="date" value={dueDate} onChange={e=>change(setDueDate)(e.target.value)}/></FormField>
 <FormField label="Tax percentage" help="Enter the tax rate as a percentage for the bill lines. Use 0 if no tax applies." disabled={disabled}><Input inputMode="decimal" placeholder="e.g. 20" value={tax} onChange={e=>change(setTax)(e.target.value)}/></FormField>
 <Button disabled={disabled||!status?.all_received||!billName.trim()||!documentDate||!dueDate} onClick={()=>review('Create supplier bill','bill',{request_uid:requestUid.current,name:billName,document_date:documentDate,due_date:dueDate,tax_rate:tax})}>Create supplier bill</Button>
 </>:<p>Finance must be connected to create a supplier bill. Receiving and closing remain available.</p>)}
 </ApplicationPageStack></ApplicationCard>
 <ResourceActionConfirmationDialog open={!!confirm} title={confirm?.label??'Review action'} actionLabel={confirm?.label??'Continue'} confirmButtonLabel="Continue" confirmationValue="" onConfirmationValueChange={()=>{}} onClose={()=>{if(!disabled)setConfirm(null);}} confirmDisabled={disabled} onConfirm={async()=>{const action=confirm!;dirty.current=false;setConfirm(null);await run(action.path,action.body);}} description="Apply this action to the full selected line or order. Review quantities and references before continuing."/>
 <ResourceActionConfirmationDialog open={!!leave} title="Discard receipt or bill changes?" actionLabel="Discard changes" confirmButtonLabel="Discard and leave" confirmationValue="" onConfirmationValueChange={()=>{}} onClose={()=>setLeave(null)} onConfirm={()=>{dirty.current=false;const intent=leave;setLeave(null);intent?.resume();}} description="Your unsaved receipt or bill entries will be lost."/>
 </>;
}
