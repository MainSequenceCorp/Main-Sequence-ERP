import {useEffect,useState} from "react";
import {Button,Input,Textarea} from "@dev-mainsequence/command-center-sdk/controls";
import {ApplicationCard,ApplicationPageStack} from "@dev-mainsequence/command-center-sdk/layout";
import {FormField} from "../FormField";
import {ManufacturingApi,ROOT,type ManufacturingRecord,type WorkStep} from "./api";
function Operation({step,available,disabled,run,markDirty}:{step:WorkStep;available:boolean;disabled:boolean;run:(command:string,extra?:Record<string,unknown>)=>Promise<void>;markDirty:()=>void}) {
 const [minutes,setMinutes]=useState('0'),[evidence,setEvidence]=useState('');
 return <ApplicationCard header={<h3>{step.name}</h3>}><ApplicationPageStack><p>Status: {step.state}</p>
 {step.state==='done'&&<><p>Recorded time: {step.minutes} minutes</p><p>{step.evidence}</p></>}
 {available&&step.state==='pending'&&<Button disabled={disabled} onClick={()=>void run(`steps/${step.uid}/start`,{expected_step_version:step.version})}>Start {step.name}</Button>}
 {available&&step.state==='progress'&&<form onSubmit={e=>{e.preventDefault();void run(`steps/${step.uid}/finish`,{expected_step_version:step.version,minutes:Number(minutes),evidence});}}><ApplicationPageStack>
 <FormField label={`Actual minutes — ${step.name}`} help="Enter the actual time spent on this step in whole minutes." required disabled={disabled}><Input type="number" min={0} max={600000} step={1} required value={minutes} placeholder="e.g. 45" onChange={e=>{setMinutes(e.target.value);markDirty();}}/></FormField>
 <FormField label={`Completion evidence — ${step.name}`} help="Record what confirms that this production step is complete." required disabled={disabled}><Textarea required maxLength={2000} value={evidence} placeholder="e.g. All 24 units passed the final inspection" onChange={e=>{setEvidence(e.target.value);markDirty();}}/></FormField>
 <Button type="submit" variant="primary" disabled={disabled}>Finish {step.name}</Button></ApplicationPageStack></form>}
 </ApplicationPageStack></ApplicationCard>;
}
export function Production({api,record,canManage,disabled,run,markDirty,navigate}:{api:ManufacturingApi;record:ManufacturingRecord;canManage:boolean;disabled:boolean;run:(command:string,extra?:Record<string,unknown>)=>Promise<void>;markDirty:()=>void;navigate:(path:string)=>void}) {
 const [valuation,setValuation]=useState<{items:{movement_uid:string;kind:string;quantity:string;net_value:string;currency_code:string;finance_posted:boolean;entries:{amount:string;account:string}[]}[]}|null>(null),[error,setError]=useState('');
 useEffect(()=>{const controller=new AbortController();void api.request<NonNullable<typeof valuation>>({path:`${ROOT}/orders/${record.uid}/valuation/`,signal:controller.signal}).then(data=>{if(!controller.signal.aborted)setValuation(data);}).catch(cause=>{if(!controller.signal.aborted)setError(cause.message);});return()=>controller.abort();},[api,record.uid,record.version]);
 return <><ApplicationCard header={<h2>Production plan</h2>}><ApplicationPageStack>
 <p>{record.snapshot.bom_name} · {record.snapshot.company_name}</p><p>Finished output: {record.quantity} {record.snapshot.output.unit_name} of {record.snapshot.output.item_name}</p>
 <p>Components from {record.snapshot.source_name}; finished goods to {record.snapshot.destination_name}. Production location: {record.snapshot.production_location_name}.</p>
 {record.snapshot.components.map((c,i)=><p key={i}>{c.item_name}: {c.quantity} {c.unit_name}</p>)}
 <p>Production completes the entire batch. Cancellation is available only before work starts.</p>
 </ApplicationPageStack></ApplicationCard>
 <h2>Work operations</h2>{record.steps.map((step,index)=><Operation key={`${step.uid}:${step.version}`} step={step} available={canManage&&['ready','progress'].includes(record.state)&&record.steps.slice(0,index).every(s=>s.state==='done')} disabled={disabled} run={run} markDirty={markDirty}/>)}
 {record.movement_uids.length>0&&<ApplicationCard header={<h2>Stock movements and valuation</h2>}><ApplicationPageStack>
 <p>Component consumption and finished output use their stock policies' fixed standard costs. The difference excludes labor and overhead and is not actual production cost or profit.</p>
 {error&&<p role="alert">{error}</p>}{!valuation&&!error&&<p role="status">Loading stock movements…</p>}
 {valuation?.items.map((item,index)=><ApplicationCard key={item.movement_uid}><ApplicationPageStack><p>{item.kind==='production_in'?'Finished output':'Component consumption'}: {item.quantity} · {item.net_value} {item.currency_code}</p><p>{item.finance_posted?'Posted to Finance':'Not posted to Finance'}</p><Button onClick={()=>navigate(`/inventory/movements/${item.movement_uid}`)}>Open stock movement {index+1}</Button>{item.entries.map((entry,i)=><p key={i}>{entry.account}: {entry.amount} {item.currency_code}</p>)}</ApplicationPageStack></ApplicationCard>)}
 </ApplicationPageStack></ApplicationCard>}</>;
}
