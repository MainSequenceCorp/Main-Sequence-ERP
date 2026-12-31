import { useState } from "react";
import { Button } from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationCard } from "@dev-mainsequence/command-center-sdk/layout";
import { Changes, ScopedAccess, type Save, type Settings } from "../../ScopedAccess";
import { PostingPreview } from "./Journals";
import { balanced, checkScope, enabledExtension, explanation, link, sourcePath, type Choice, type Configuration,
  type Extension, type ManualLine } from "./model";
import { Pick, ProtectDraft, TextField, type Scope } from "./shared";
import { AssetRegister, type Register } from "./Register";

export type Origin = {invoice_uid:string; line_uid:string; version:number; source_version:number};
export type Posted = Choice & {origin:Origin; entry:string; net:string; tax:string};
type Proposal = {origin:Origin; date:string; reason:string; obligation:string; currency:string; evidence:string;
  rule:string; translations?:Record<string,string>; lines:ManualLine[]};
type Decision = {uid:string; version:number; recorded:string; status:"pending"|"rejected"|"posted"|"reversed";
  request_uid:string; proposal?:Proposal; reason?:string; entry?:string; company:string; producer?:{workflow:string}};
type ReviewProps = {scope:Scope; save:Save; decisions:Decision[]; config:Configuration; sources:Posted[]};
type Panel = Exclude<Extension,"posted-lines">;
const labels = {adjustments:"Adjustments",assets:"Asset register",grants:"Connector access"};
const german = () => document.documentElement.lang.split("-")[0] === "de";

export function Decisions({scope, area}: {scope:Scope;area?: Panel}) {
  const {company, api, capabilities} = scope;
  const [selected, open] = useState<Panel|undefined>(area);
  const available = (Object.keys(labels) as Panel[]).filter(key => api.extension && enabledExtension(api.contracts ?? [],key) &&
    (key !== "grants" || capabilities.includes("finance.configure")));
  if (!available.length) return null;
  if (!selected || !available.includes(selected)) return <div className="books-actions">
    {available.map(key => <Button key={key} onClick={() => open(key)}>{labels[key]}</Button>)}
  </div>;
  const read = <T,>(kind:Extension, signal:AbortSignal) => api.extension!<T>(company.uid, kind, signal);
  const send = (body:Record<string,unknown>) => api.extension!(company.uid, selected, undefined, body);
  return <section className="books-stack">
    <div><Button onClick={() => open(undefined)}>Close {labels[selected].toLowerCase()}</Button></div>
    {selected === "grants" ? <Changes key={selected} load={signal => read<Settings>("grants",signal)} send={send}>
      {(data,save) => <ScopedAccess settings={data} save={save} />}</Changes>
    : selected === "assets" ? <Changes key={selected} send={send} load={async signal => {
        const [register,sources] = await Promise.all([read<Register>("assets",signal),read<Posted[]>("posted-lines",signal)]);
        if (register.currency !== company.currency || register.events.some(e => e.company !== company.uid)) throw new Error();
        return {register,sources};
      }}>{(data,save) => <AssetRegister scope={scope} save={save} {...data} />}</Changes>
    : <Changes key={selected} send={send} load={async signal => {
        const [decisions, config, sources] = await Promise.all([read<Decision[]>("adjustments",signal),
          api.configuration(company.uid,signal),read<Posted[]>("posted-lines",signal)]);
        if (decisions.some(item => item.company !== company.uid)) throw new Error();
        return {decisions,config:checkScope(company,config),sources};
      }}>{(data,save) => <Adjustments scope={scope} save={save} {...data} />}</Changes>}
  </section>;
}

function Adjustments(props:ReviewProps) {
  const {scope, decisions, config, sources, save} = props;
  const [editing, edit] = useState<Decision | "new">();
  const [preview, review] = useState<Decision>();
  const [rejecting, reject] = useState<Decision>();
  const [reason, explain] = useState("");
  const post = scope.capabilities.includes("finance.post");
  const write = scope.capabilities.includes("finance.write");
  if (preview && post) return <PostingPreview scope={scope} intent={{kind:"adjustment", uid:preview.uid, version:preview.version}}
    expected={preview.proposal} cancel={() => review(undefined)} />;
  if (editing && write) return <Propose {...props} previous={editing === "new" ? undefined : editing} cancel={() => edit(undefined)} />;
  return <div className="books-stack">
    <h2>{german() ? "Korrekturbuchungen" : "Adjustments"}</h2>
    <p>{german() ? "Erst die Freigabe erzeugt eine Buchung. Die Lieferantenrechnung bleibt unverändert." :
      "Only confirmation posts an entry. Supplier tax and the amount owed stay unchanged."}</p>
    {write && <div><Button disabled={!sources.length} onClick={() => edit("new")}>Propose adjustment</Button>
      {!sources.length && <p>No posted supplier lines available.</p>}</div>}
    {!decisions.length && <p>No decisions yet.</p>}
    {decisions.map(d => {
      const current = !decisions.some(n => n.uid === d.uid && n.version > d.version);
      const pending = current && d.status === "pending";
      const p = d.proposal;
      const title = p?.obligation ?? decisions.find(item => item.uid === d.uid && item.proposal)?.proposal?.obligation;
      const line = sources.find(s => s.uid === p?.origin.line_uid);
      const status = !current && d.status === "pending" ? (german() ? "Früherer Vorschlag" : "Previous proposal")
        : german() ? {pending:"Ausstehend",posted:"Gebucht",rejected:"Abgelehnt",reversed:"Storniert"}[d.status] : d.status;
      return <ApplicationCard key={d.request_uid} header={<h3>{title} · {status} · v{d.version}</h3>}>
        <p>{new Date(d.recorded).toLocaleString()} · {d.producer ? "Connector proposal" : "Direct decision"}</p>
        {p ? <>
          <p>{explanation(p,document.documentElement.lang)} · {p.date} · {p.currency}</p>
          <p>Evidence · {p.evidence} · Rule · {p.rule}</p>
          <Button onClick={() => scope.navigate(sourcePath({kind:"invoice",uid:p.origin.invoice_uid}))}>
            {line?.display_name || "Open original bill"} · posting v{p.origin.source_version} · document v{p.origin.version}</Button>
          {line && <p>Net {line.net} · Supplier tax {line.tax}</p>}
          {p.lines.map((l,i) => <p key={i}>{config.accounts.find(a => a.uid === l.account)?.display_name || "Unavailable account"} · {l.amount} · {l.description}</p>)}
        </> : <p>{d.reason}</p>}
        <div className="books-actions">
          {d.entry && <Button onClick={() => scope.navigate(link("journals",scope.company.uid,d.entry!))}>Open journal entry</Button>}
          {pending && post && <Button variant="primary" onClick={() => review(d)}>{german() ? "Buchung prüfen" : "Preview adjustment"}</Button>}
          {pending && post && <Button onClick={() => {reject(d); explain("");}}>{german() ? "Ablehnen" : "Reject"}</Button>}
          {pending && write && line && <Button onClick={() => edit(d)}>Revise proposal</Button>}
          {current && d.status === "rejected" && write && <Button onClick={() => {
            const prior = decisions.find(item => item.uid === d.uid && item.proposal);
            if (prior) edit({...prior,version:d.version});
          }}>Revise rejected proposal</Button>}
        </div>
        {rejecting === d && <div className="books-actions">
          <TextField label={german() ? "Grund für die Ablehnung" : "Reason for rejection"} value={reason} onChange={explain} help="Explain what needs to change." />
          <Button disabled={!reason.trim()} onClick={() => save({kind:"reject",uid:d.uid,expected_version:d.version,reason})}>{german() ? "Ablehnung bestätigen" : "Confirm rejection"}</Button>
          <Button onClick={() => reject(undefined)}>Cancel</Button>
        </div>}
      </ApplicationCard>;
    })}
  </div>;
}

function Propose({scope,config,sources,save,previous,cancel}:ReviewProps & {previous?:Decision;cancel:()=>void}) {
  const p = previous?.proposal;
  const [line, choose] = useState(p?.origin.line_uid ?? "");
  const [obligation, identify] = useState(p?.obligation ?? "");
  const [date, when] = useState(p?.date ?? scope.company.today);
  const [reason, explain] = useState(p?.reason ?? "");
  const [rule, classify] = useState(p?.rule ?? "");
  const [evidence, cite] = useState(p?.evidence ?? "");
  const blank = () => ({account:"",amount:"",description:""});
  const [rows, set] = useState(p?.lines ?? [blank(),blank()]);
  const source = sources.find(s => s.uid === line);
  const accounts = config.accounts.filter(a => a.posting && !a.archivedAt &&
    !config.defaults.some(d => ["payable","receivable","employee_payable"].includes(d.uid) && d.account === a.uid));
  const ready = source && /^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,95}$/.test(obligation) && balanced(rows) && rows.every(r => r.account);
  return <form className="books-stack" onSubmit={e => {
    e.preventDefault();
    if (ready && source) save({kind:"propose",origin:source.origin,obligation,date,reason,rule,evidence,lines:rows,
      expected_version:previous?.version ?? 0,currency:scope.company.currency});
  }}>
    <ProtectDraft />
    <h2>Propose adjustment</h2>
    {p ? <p>{source?.display_name} · {obligation}</p> : <>
      <Pick label="Posted bill line" choices={sources} value={line} onChange={choose} help="Choose the original charge." />
      <TextField label="Obligation" help="Use the same reference for this obligation across all submissions. Use letters, digits, dots, underscores or hyphens."
        placeholder="e.g. service-levy" value={obligation} onChange={identify} /></>}
    {source && <p>Net {source.net} · Supplier tax {source.tax} · {scope.company.currency}</p>}
    <div className="books-grid">
      <TextField label="Accounting date" date value={date} onChange={when} help="Choose an open period." />
      <TextField label="Reason" value={reason} onChange={explain} help="Explain the separate entry." />
      <TextField label="Rule reference" value={rule} onChange={classify} help="Identify the interpretation and version used." />
      <TextField label="Evidence reference" value={evidence} onChange={cite} help="Reference the supporting record without credentials." />
    </div>
    {rows.map((r,i) => {
      const update = (patch:Partial<ManualLine>) => set(rows.map((other,j) => i===j ? {...r,...patch} : other));
      return <div key={i} className="books-grid">
        <Pick label={"Posting account " + (i+1)} choices={accounts} value={r.account} onChange={account => update({account})} help="Choose an active posting account." />
        <TextField label="Signed amount" value={r.amount} onChange={amount => update({amount})} help="Enter a positive debit or negative credit." />
        <TextField optional label="Memo" value={r.description} onChange={description => update({description})} help="Describe this line." />
        {rows.length>2 && <Button type="button" onClick={() => set(rows.filter((_,j) => j!==i))}>Remove line</Button>}
      </div>;
    })}
    <div className="books-actions">
      <Button type="button" onClick={() => set([...rows,blank()])}>Add line</Button>
      <Button type="submit" variant="primary" disabled={!ready}>Submit proposal</Button>
      <Button type="button" onClick={cancel}>Cancel</Button>
    </div>
  </form>;
}
