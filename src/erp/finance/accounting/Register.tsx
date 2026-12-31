import { useState } from "react";
import { Button } from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationCard } from "@dev-mainsequence/command-center-sdk/layout";
import type { Save } from "../../ScopedAccess";
import type { Posted, Origin } from "./Decisions";
import { sourcePath, type Choice } from "./model";
import { Pick, ProtectDraft, TextField, type Scope } from "./shared";

const kinds = {purchase:"Purchase",opening:"Opening cost",service:"In service",improvement:"Improvement",disposal:"Disposal"};
type Kind = keyof typeof kinds;
type Event = {company:string; asset_uid:string; request_uid:string; name:string; kind:Kind; effective:string; cost:string;
  evidence:string; useful_life?:string; corrects?:string; allocations:(Origin & {amount:string})[]};
export type Register = {version:number; currency:string; assets:(Choice & {remaining:string;retired:boolean;in_service:boolean})[]; events:Event[]};
type Props = {scope:Scope; save:Save; register:Register; sources:Posted[]};

export function AssetRegister(props:Props) {
  const {scope, register, sources} = props;
  const [editing, edit] = useState<Event|"new">();
  const [through, until] = useState("");
  const correct = scope.capabilities.includes("finance.configure");
  const write = scope.capabilities.includes("finance.write");
  if (editing) return <EventEditor {...props} previous={editing === "new" ? undefined : editing} cancel={() => edit(undefined)} />;
  return <section className="books-stack">
    <h2>Asset register</h2>
    <p>Current costs in {register.currency}. Recording an event leaves the journal unchanged.</p>
    <div className="books-actions">
      {write && <Button onClick={() => edit("new")}>Record asset event</Button>}
      <TextField optional date label="History through" value={through} onChange={until} help="Limit the event list by effective date. Balances show the latest recorded costs." />
    </div>
    {!register.assets.length && <p>No assets recorded.</p>}
    {register.assets.map(asset => <ApplicationCard key={asset.uid} header={<h3>{asset.display_name} · {asset.remaining} {register.currency}</h3>}>
      <p>{asset.retired ? "Retired" : asset.in_service ? "In service" : "Acquired"}</p>
      {register.events.filter(e => e.asset_uid === asset.uid && (!through || e.effective <= through)).map(event => {
        const replaced = register.events.some(e => e.corrects === event.request_uid);
        return <div key={event.request_uid}>
          <p>{event.effective} · {kinds[event.kind]} · {event.cost} {event.corrects && " · Correction"} {replaced && " · Superseded"}</p>
          <p>Evidence · {event.evidence} {event.useful_life && " · Useful life " + event.useful_life}</p>
          <div className="books-actions">
            {event.allocations.map(item => <Button key={item.line_uid} onClick={() => scope.navigate(sourcePath({kind:"invoice",uid:item.invoice_uid}))}>
              {sources.find(s => s.uid === item.line_uid)?.display_name ?? "Original bill"} · {item.amount} · v{item.source_version}</Button>)}
            {correct && !replaced && <Button onClick={() => edit(event)}>Correct event</Button>}
          </div>
        </div>;
      })}
    </ApplicationCard>)}
  </section>;
}

function EventEditor({scope,save,register,sources,previous,cancel}:Props & {previous?:Event;cancel:()=>void}) {
  const [kind, select] = useState<Kind>(previous?.kind ?? "purchase");
  const [asset, choose] = useState(previous?.asset_uid ?? "");
  const [name, rename] = useState(previous?.name ?? "");
  const [cost, amount] = useState(previous?.cost ?? "");
  const [effective, when] = useState(previous?.effective ?? scope.company.today);
  const [evidence, cite] = useState(previous?.evidence ?? "");
  const [life, describe] = useState(previous?.useful_life ?? "");
  const [parts, change] = useState(previous?.allocations.map(a => ({line:a.line_uid,amount:a.amount})) ?? []);
  const opening = kind === "purchase" || kind === "opening";
  const allocated = kind === "purchase" || kind === "improvement";
  const existing = register.assets.find(a => a.uid === asset);
  const ready = (opening ? !!name.trim() : !!existing) && (!allocated || parts.every(p => sources.some(s => s.uid === p.line)));
  return <form className="books-stack" onSubmit={event => {
    event.preventDefault();
    if (ready) save({kind,expected_version:register.version,asset_uid:previous?.asset_uid ?? (opening ? crypto.randomUUID() : asset),
      name:opening ? name : existing?.display_name,currency:register.currency,effective,cost:kind === "service" ? "0" : cost,
      evidence,useful_life:life || null,corrects:previous?.request_uid,
      allocations:allocated ? parts.map(p => ({...sources.find(s => s.uid === p.line)!.origin,amount:p.amount})) : []});
  }}>
    <ProtectDraft />
    <h2>{previous ? "Correct " + kinds[kind] : "Record asset event"}</h2>
    <div className="books-grid">
      {!previous && <Pick label="Event" value={kind} choices={Object.entries(kinds).map(([uid,display_name]) => ({uid,display_name}))}
        onChange={value => {select(value as Kind); change([]);}} help="Select the change to record." />}
      {opening ? <TextField label="Asset name" value={name} onChange={rename} help="Use a recognizable name with a distinct inventory or serial reference." />
        : previous ? <p>{existing?.display_name}</p> : <Pick label="Asset" choices={register.assets.filter(a => !a.retired)}
          value={asset} onChange={choose} help="Choose the asset affected by this event." />}
      <TextField date label="Effective date" value={effective} onChange={when} help="When this change took effect." />
      {kind !== "service" && <TextField label={"Cost in " + register.currency} help="Use a positive cost. For disposals enter the amount removed." value={cost} onChange={amount} />}
      <TextField label="Evidence reference" value={evidence} onChange={cite} help="Identify the record supporting this event." />
      <TextField optional label="Useful life" value={life} onChange={describe} help="Record a supported estimate and unit, if available." />
    </div>
    {allocated && <>
      {parts.map((p,i) => <div key={i} className="books-grid">
        <Pick label="Bill line" choices={sources} value={p.line} onChange={line => change(parts.map((a,j) => i===j ? {...a,line} : a))}
          help="Choose an original posted line." />
        <TextField label="Allocated cost" value={p.amount} onChange={amount => change(parts.map((a,j) => i===j ? {...a,amount} : a))}
          help="Split the net cost across assets. All portions here must sum to the event cost." />
        <Button type="button" onClick={() => change(parts.filter((_,j) => j!==i))}>Remove allocation</Button>
      </div>)}
      <div><Button type="button" disabled={!sources.length} onClick={() => change([...parts,{line:"",amount:""}])}>Allocate bill line</Button></div>
    </>}
    <div className="books-actions">
      <Button type="submit" variant="primary" disabled={!ready}>Save event</Button>
      <Button type="button" onClick={cancel}>Cancel</Button>
    </div>
  </form>;
}
