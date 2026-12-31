import { useEffect, useState } from "react";
import { Button } from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationCard } from "@dev-mainsequence/command-center-sdk/layout";
import { ReadOnlyField } from "../../FormField";
import { balanced, checkScope, link, sourcePath, validPreview, type Entry, type Intent, type ManualLine, type Preview } from "./model";
import { Pager, Pick, ProtectDraft, Read, Table, TextField, type Configured, type Scope } from "./shared";

function Lines({entry}: {entry: Entry | Preview}) {
  return <div className="books-stack">
    <p>{entry.date} · {entry.description} · {entry.currency}</p>
    <Table name="Journal lines" headings={["Account", "Description", "Party", "Debit", "Credit"]}>
      {entry.lines.map(line => <tr key={line.uid}>
        <th scope="row">{line.label}</th><td>{line.description}{line.sourceLine && <p>{line.sourceLine}</p>}</td>
        <td>{line.party || "—"}</td>
        <td>{line.amount.startsWith("-") ? "" : line.amount}</td>
        <td>{line.amount.startsWith("-") ? line.amount.slice(1) : ""}</td>
      </tr>)}
    </Table>
  </div>;
}

function Confirmation({preview, submit, cancel}: Pick<Scope, "submit"> & {preview: Preview; cancel: () => void}) {
  const german = !!preview.adjustment && document.documentElement.lang.split("-")[0] === "de";
  const expiry = Date.parse(preview.expires);
  const [expired, expire] = useState(!(expiry > Date.now()));
  useEffect(() => {
    const timer = window.setTimeout(() => expire(true), Math.max(0, expiry - Date.now()));
    return () => window.clearTimeout(timer);
  }, [expiry]);
  return <div className="books-stack">
    <h2>{german ? "Buchung vor Freigabe prüfen" : "Review journal before posting"}</h2>
    <Lines entry={preview} />
    {expired ? <p role="alert">{german ? "Die Vorschau ist abgelaufen. Bitte erneut anfordern." : "This preview expired. Request a fresh preview."}</p>
      : <p>{german ? "Gebuchte Einträge können nicht geändert werden. Bitte Datum und alle Positionen vor der Freigabe prüfen." : "Posted entries cannot be edited. Review the date and every line before confirming."}</p>}
    <div className="books-actions">
      <Button variant="primary" disabled={expired} onClick={() => expiry > Date.now()
        ? submit({kind: "post", token: preview.token}) : expire(true)}>{german ? "Buchung bestätigen" : "Confirm posting"}</Button>
      <Button onClick={cancel}>{german ? "Zurück zur Prüfung" : "Back to review"}</Button>
    </div>
  </div>;
}

export function PostingPreview({scope, intent, cancel, expected}: {scope: Scope; intent: Intent; cancel: () => void;
  expected?: {origin:{line_uid:string};date:string;lines:ManualLine[];reason:string}}) {
  const {company, api} = scope;
  return <Read identity={JSON.stringify(intent)} onFailureBack={cancel} load={async signal => {
    const preview = checkScope(company, await api.preview(company.uid, intent, signal));
    if (expected && (preview.lines.some(row => row.sourceLineUid !== expected.origin.line_uid) ||
      !validPreview(preview,{kind:"manual",date:expected.date,description:expected.reason,lines:expected.lines}))) throw new Error("Unmatched proposal");
    if (!validPreview(preview, intent)) throw new Error("Unusable preview");
    return preview;
  }}>{preview => <Confirmation preview={preview} submit={scope.submit} cancel={cancel} />}</Read>;
}

const blank = (): ManualLine => ({account: "", amount: "", description: ""});

function Draft({scope, original, cancel}: {scope: Configured; original?: Entry; cancel: () => void}) {
  const {config, company} = scope;
  const [date, setDate] = useState(company.today);
  const [description, describe] = useState("");
  const [kind, choose] = useState<"opening" | "manual">("manual");
  const [lines, change] = useState([blank(), blank()]);
  const [intent, preview] = useState<Intent>();
  const accounts = config.accounts.filter(row => row.posting && !row.archivedAt);
  const locked = !!config.lockedThrough && date <= config.lockedThrough;
  const valid = date && !locked && description.trim() && (original || (balanced(lines) && lines.every(line =>
    accounts.some(row => row.uid === line.account))));
  function update(index: number, patch: Partial<ManualLine>) {
    change(lines.map((row, i) => index === i ? {...row, ...patch} : row));
  }
  if (intent) return <><ProtectDraft /><PostingPreview scope={scope} intent={intent} cancel={() => preview(undefined)} /></>;
  return <form className="books-stack" onSubmit={event => {
    event.preventDefault();
    if (valid) preview(original ? {kind: "reverse", original: original.uid, date, reason: description.trim()}
      : {kind, description: description.trim(), date, lines});
  }}>
    <ProtectDraft />
    <h2>{original ? "Reverse " + original.display_name : "New journal entry"}</h2>
    <div className="books-grid">
      {!original && <Pick label="Entry type" help="Identify opening balances separately from current activity." value={kind}
        choices={[{uid: "manual", display_name: "Manual entry"}, {uid: "opening", display_name: "Opening balances"}]}
        onChange={value => choose(value === "opening" ? "opening" : "manual")} />}
      <TextField date label="Accounting date" value={date} onChange={setDate} help="Choose a date in an open period." />
      <TextField label={original ? "Reversal reason" : "Description"} value={description} onChange={describe}
        help={original ? "Explain why the full entry needs to be reversed." : "Describe the purpose of this entry."}
        placeholder={original ? "e.g. Duplicate accrual" : "e.g. December accrual"} />
    </div>
    {locked && <p role="alert">Posting is locked through {config.lockedThrough}.</p>}
    {original ? <Lines entry={original} /> : <>
      <p>Enter debits as positive amounts and credits as negative amounts in {company.currency}.</p>
      {lines.map((line, index) => <ApplicationCard key={index} header={<h3>Line {index + 1}</h3>}>
        <div className="books-grid">
          <Pick label="Account" help="Choose an active posting account." value={line.account} choices={accounts}
            onChange={account => update(index, {account})} />
          <TextField label="Signed amount" help="Use a decimal point. Enter a minus sign for credits."
            placeholder={index ? "e.g. -125.50" : "e.g. 125.50"} value={line.amount} onChange={amount => update(index, {amount})} />
          <TextField optional label="Line description" help="Explain this line when the journal description is insufficient."
            placeholder="e.g. Workshop supplies" value={line.description} onChange={value => update(index, {description: value})} />
        </div>
        {lines.length > 2 && <Button type="button" onClick={() => change(lines.filter((_, i) => i !== index))}>Remove line {index + 1}</Button>}
      </ApplicationCard>)}
      <div className="books-actions"><Button type="button" onClick={() => change([...lines, blank()])}>Add line</Button>
        <p role="status">{balanced(lines) ? "Debits and credits balance." : "Enter nonzero amounts that total zero."}</p>
      </div>
    </>}
    <div className="books-actions"><Button type="submit" variant="primary" disabled={!valid}>Preview journal</Button>
      <Button type="button" onClick={cancel}>Cancel</Button></div>
  </form>;
}

function Detail({scope, entry}: {scope: Scope; entry: Entry}) {
  const [reverse, ask] = useState(false);
  const {company, navigate, api} = scope;
  const canReverse = scope.capabilities.includes("finance.post") && entry.canReverse && !entry.reversal && !entry.original;
  const open = (id?: string) => navigate(link("journals", company.uid, ...(id ? [id] : [])));
  if (reverse && canReverse) return <Read identity="reverse" load={async signal =>
    checkScope(company, await api.configuration(company.uid, signal))}>
    {config => <Draft scope={{...scope, config}} original={entry} cancel={() => ask(false)} />}
  </Read>;
  return <div className="books-stack">
    <h2>{entry.display_name}</h2>
    <Lines entry={entry} />
    <div className="books-grid">
      <ReadOnlyField label="Posted by" value={entry.actor} help="The person or process that recorded this entry." />
      <ReadOnlyField label="Recorded at" value={entry.timestamp} help="Time the journal was committed." />
    </div>
    <div className="books-actions">
      <Button onClick={() => open()}>All entries</Button>
      {entry.source && <Button onClick={() => navigate(sourcePath(entry.source!))}>Open {entry.source.display_name}</Button>}
      {entry.original && <Button onClick={() => open(entry.original?.uid)}>Original · {entry.original.display_name}</Button>}
      {entry.reversal && <Button onClick={() => open(entry.reversal?.uid)}>View reversal · {entry.reversal.display_name.replace(/^Reversal · /, "")}</Button>}
      {canReverse && <Button onClick={() => ask(true)}>Reverse entry</Button>}
    </div>
  </div>;
}

export function Journals(scope: Scope & {uid?: string}) {
  const {company, api, navigate, uid} = scope;
  const [pages, change] = useState<string[]>([]);
  const [create, start] = useState(false);
  const post = scope.capabilities.includes("finance.post");
  if (uid) return <Read identity={uid} load={async signal => {
    const entry = checkScope(company, await api.entry(company.uid, uid, signal));
    if (entry.uid !== uid) throw new Error("Unexpected entry");
    return entry;
  }}>{entry => <Detail entry={entry} scope={scope} />}</Read>;
  if (create && post) return <Read identity="new" load={async signal => checkScope(company, await api.configuration(company.uid, signal))}>
    {config => <Draft scope={{...scope, config}} cancel={() => start(false)} />}
  </Read>;
  return <div className="books-stack">
    {post && <div><Button variant="primary" onClick={() => start(true)}>New journal entry</Button></div>}
    <Read identity={JSON.stringify(pages)} load={async signal =>
      checkScope(company, await api.journals(company.uid, pages.at(-1), signal))}>
      {result => <>
        {result.entries.length ? <Table name="Journal entries" headings={["Reference", "Accounting date", "Description"]}>
          {result.entries.map(entry => <tr key={entry.uid}>
            <th scope="row"><Button variant="ghost" onClick={() => navigate(link("journals", company.uid, entry.uid))}>{entry.display_name}</Button></th>
            <td>{entry.date}</td><td>{entry.description}</td>
          </tr>)}
        </Table> : <p role="status">No entries have been posted.</p>}
        <Pager pages={pages} next={result.next} change={change} />
      </>}
    </Read>
  </div>;
}
