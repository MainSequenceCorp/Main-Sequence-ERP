import { useEffect, useState } from "react";
import { Button } from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationCard } from "@dev-mainsequence/command-center-sdk/layout";
import { Pick, ProtectDraft, TextField } from "../ReviewFields";
import { Changes, ScopedAccess, type Save, type Settings } from "../ScopedAccess";
import { ROOT, type PeopleApi, type WorkforceRecord } from "./api";

const labels = {agreement:"Agreements", compensation:"Compensation", payroll:"Payroll access"};
const contracts = {agreement:"people.agreements@v1", compensation:"people.compensation@v1", payroll:"people.payroll@v1"};
type Area = keyof typeof labels;
type Kind = Exclude<Area,"payroll">;
type Segment = {start:string; end:string|null; evidence:string; hours?:string; unit?:string; currency?:string; basis?:string;
  amount?:string; recurrence?:"once"|"recurring"; condition?:string};
type Term = {request_uid:string;subject_uid:string;version:number;name:string;recorded:string;reason:string;agreement_uid?:string;segments:Segment[]};
type History = {items:Term[]};
type Props = {api:PeopleApi; employee:WorkforceRecord};
const latest = (items:Term[]) => items.filter(item => !items.some(n => n.subject_uid===item.subject_uid && n.version>item.version));

export function PrivateTerms({employee,api}:Props) {
  const [rights, allow] = useState<string[]>([]);
  const [area, open] = useState<Area>();
  const root = ROOT + "/employees/" + encodeURIComponent(employee.uid) + "/terms/";
  const company = employee.operating_company_uid;
  useEffect(() => {
    if (!Object.values(contracts).some(name => api.contracts.includes(name))) return;
    const controller = new AbortController();
    const {signal} = controller;
    void api.request<string[]>({path:root+"rights/",query:{company},signal}).then(value => {
      if (!signal.aborted) allow(value);
    }).catch(() => {if (!signal.aborted) allow([]);});
    return () => controller.abort();
  },[api,company,root]);
  const permitted = (Object.keys(labels) as Area[]).filter(key => api.contracts.includes(contracts[key]) &&
    rights.includes(key + (key==="payroll" ? ".write" : ".read")));
  if (!permitted.length) return null;
  if (!area || !permitted.includes(area)) return <div className="erp-review-grid">
    {permitted.map(key => <Button key={key} onClick={() => open(key)}>{labels[key]}</Button>)}
  </div>;
  const send = (body:Record<string,unknown>) => api.request({path:area==="payroll" ? root+"grants/" : root,query:{company},body,method:"POST"});
  const history = (kind:Kind,signal:AbortSignal) => api.request<History>({path:root,query:{company,kind},signal});
  const write = employee.state==="active" && rights.includes(area+".write") && permitted.includes("agreement");
  return <section className="erp-review">
    <div><Button onClick={() => open(undefined)}>Close private records</Button></div>
    {area==="payroll" ? <Changes send={send} load={signal => api.request<Settings>({path:root+"grants/",query:{company},signal})}>
      {(data,save) => <ScopedAccess payroll settings={data} save={save} />}</Changes>
    : <Changes key={area} send={send} load={async signal => {
        const {items} = await history(area,signal);
        const agreements = area==="compensation" && write ? latest((await history("agreement",signal)).items) : [];
        return {items,agreements};
      }}>{(data,save) => <Schedules kind={area} {...data} write={write} save={save} />}</Changes>}
  </section>;
}

type ScheduleProps = {kind:Kind; items:Term[]; agreements:Term[]; write:boolean; save:Save};
function Schedules({kind,items,agreements,write,save}:ScheduleProps) {
  const [editing, edit] = useState<Term|"new">();
  const pay = kind==="compensation";
  if (editing) return <Editor kind={kind} agreements={agreements} save={save} previous={editing==="new" ? undefined : editing}
    cancel={() => edit(undefined)} />;
  const current = latest(items);
  return <div className="erp-review">
    <h2>{labels[kind]}</h2>
    {write && <div><Button disabled={pay && !agreements.length} onClick={() => edit("new")}>
      {pay ? "Add pay component" : "Add agreement"}</Button>{pay && !agreements.length && <p>Record an agreement first.</p>}</div>}
    {!items.length && <p>No recorded schedules.</p>}
    {items.slice().reverse().map(term => <ApplicationCard key={term.request_uid} header={<h3>{term.name} · v{term.version}</h3>}>
      <p>{current.includes(term) ? "Current revision" : "Earlier revision"} · {new Date(term.recorded).toLocaleString()} · {term.reason}</p>
      {term.agreement_uid && <p>{agreements.find(a => a.subject_uid===term.agreement_uid)?.name}</p>}
      {term.segments.map(s => <p key={s.start}>{s.start} – {s.end ?? "ongoing"} · {pay ?
        [s.amount,s.currency,s.basis,s.recurrence,s.condition].filter(Boolean).join(" · ") : s.hours+" hours per "+s.unit} · {s.evidence}</p>)}
      {current.includes(term) && write && <Button onClick={() => edit(term)}>Revise schedule</Button>}
    </ApplicationCard>)}
  </div>;
}

function Editor({kind,agreements,save,previous,cancel}:Pick<ScheduleProps,"kind"|"agreements"|"save"> & {previous?:Term;cancel:()=>void}) {
  const pay = kind==="compensation";
  const blank = ():Segment => ({start:"",end:null,evidence:"",...(pay ? {recurrence:"recurring" as const} : {})});
  const [name, rename] = useState(previous?.name ?? "");
  const [reason, explain] = useState("");
  const [agreement, choose] = useState(previous?.agreement_uid ?? "");
  const [parts, change] = useState(previous?.segments ?? [blank()]);
  const valid = (!pay || agreement) && parts.every((p,i) => p.start && (!p.end || p.end >= p.start) &&
    (!i || (!!parts[i-1].end && parts[i-1].end! < p.start)) && (p.recurrence!=="once" || p.end===p.start));
  return <form className="erp-review" onSubmit={event => {
    event.preventDefault();
    if (valid) save({kind,subject_uid:previous?.subject_uid ?? crypto.randomUUID(),expected_version:previous?.version ?? 0,
      name,reason,segments:parts,...(pay ? {agreement_uid:agreement} : {})});
  }}>
    <ProtectDraft />
    <h2>{labels[kind]} · {previous ? "Revise schedule" : "New schedule"}</h2>
    <p>Include every interval in date order. To end a schedule, set the final end date. Earlier revisions remain available.</p>
    <div className="erp-review-grid">
      <TextField label="Name" value={name} onChange={rename} help="Use a distinct description for this schedule." />
      {pay && !previous && <Pick label="Agreement" value={agreement} choices={agreements.map(a =>
        ({uid:a.subject_uid,display_name:a.name+" · "+a.segments[0].start}))} onChange={choose} help="Choose the agreement covering this component." />}
      <TextField label="Reason" value={reason} onChange={explain} help="Describe the agreement, change or correction." />
    </div>
    {parts.map((s,i) => {
      const set = (patch:Partial<Segment>) => change(parts.map((part,index) => i===index ? {...s,...patch} : part));
      return <ApplicationCard key={i} header={<h3>Interval {i+1}</h3>}>
        <div className="erp-review-grid">
          <TextField date label="Starts" value={s.start} onChange={start => set({start})} help="First day these terms apply." />
          <TextField optional date label="Ends" value={s.end ?? ""} onChange={end => set({end:end || null})} help="Last day included. For a single payment use its start date." />
          {pay ? <>
            <TextField label="Amount" value={s.amount ?? ""} onChange={amount => set({amount})} help="Exact contractual amount, such as 3100.00." />
            <TextField label="Currency" value={s.currency ?? ""} onChange={currency => set({currency:currency.toUpperCase()})} help="Three-letter currency code, such as EUR." />
            <TextField label="Rate basis" value={s.basis ?? ""} onChange={basis => set({basis})} help="For example, per month or per hour." />
            <Pick label="Recurrence" value={s.recurrence ?? ""} onChange={value => set({recurrence:value==="once" ? "once" : "recurring"})}
              choices={[{uid:"recurring",display_name:"Recurring"},{uid:"once",display_name:"Once"}]} help="A single occurrence must begin and end on the same day." />
            <TextField optional label="Condition" value={s.condition ?? ""} onChange={condition => set({condition})} help="Describe when this component applies." />
          </> : <>
            <TextField label="Contractual hours" value={s.hours ?? ""} onChange={hours => set({hours})} help="Hours in each agreed period, such as 35." />
            <TextField label="Time unit" value={s.unit ?? ""} onChange={unit => set({unit})} help="For example, week or month." />
          </>}
          <TextField label="Evidence reference" value={s.evidence} onChange={evidence => set({evidence})} help="Reference a restricted supporting record." />
          {parts.length>1 && <Button type="button" onClick={() => change(parts.filter((_,index) => index!==i))}>Remove interval</Button>}
        </div>
      </ApplicationCard>;
    })}
    <div className="erp-review-grid">
      <Button type="button" onClick={() => change([...parts,blank()])}>Add interval</Button>
      <Button type="submit" variant="primary" disabled={!valid}>Save schedule</Button>
      <Button type="button" onClick={cancel}>Cancel</Button>
    </div>
  </form>;
}
