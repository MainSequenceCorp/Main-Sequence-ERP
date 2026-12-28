import { useState } from "react";
import { Button } from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationCard } from "@dev-mainsequence/command-center-sdk/layout";
import { ReadOnlyField } from "../../FormField";
import { assignmentCommand, checkScope, eligible, link, sourcePath, taxValid, type Assignment, type Review, type SourceKey } from "./model";
import { PostingPreview } from "./Journals";
import { Pick, ProtectDraft, Read, TextField, type Configured } from "./shared";

export function SourceReview({source, ...scope}: Configured & {source: SourceKey}) {
  return <Read identity={JSON.stringify(source)} load={async signal => {
    const response = checkScope(scope.company, await scope.api.review(scope.company.uid, source, signal));
    if (response.source.kind !== source.kind || response.source.uid !== source.uid) throw new Error("Unexpected source");
    return response;
  }}>{review => <Assignments {...scope} saved={review} />}</Read>;
}

function Assignments({saved, ...scope}: Configured & {saved: Review}) {
  const {company, capabilities, config, navigate, submit} = scope;
  const [draft, set] = useState(saved);
  const [preview, show] = useState(false);
  const {source, funding, rows} = draft;
  const write = source.kind !== "movement" && saved.editable && capabilities.includes("finance.write");
  const post = source.kind !== "movement" && saved.canPost && capabilities.includes("finance.post")
    && !saved.blockers.length && saved === draft;
  const eligibleFor = (id: string | null, types: Assignment["types"]) =>
    !id || config.accounts.some(row => row.uid === id && eligible(row, types));
  const invalid = rows.some(row => !eligibleFor(row.account, row.types) || (row.tax &&
    (!eligibleFor(row.tax.account, row.tax.types) || !taxValid(row.tax))))
    || (funding?.selected && !funding.options.some(item => item.uid === funding.selected));
  function update(row: Assignment, patch: Partial<Assignment>) {
    set({...draft, rows: rows.map(item => item.uid === row.uid ? {...row, ...patch} : item)});
  }
  function account(label: string, value: string | null, types: Assignment["types"], onChange: (id: string | null) => void) {
    const help = "Use the account reviewed for this amount. Only eligible posting accounts can be selected.";
    return write ? <Pick label={label} value={value} help={help} optional="Unassigned"
      choices={config.accounts.filter(item => eligible(item, types))} onChange={id => onChange(id || null)} />
      : <ReadOnlyField label={label} value={value ? config.accounts.find(item => item.uid === value)?.display_name || "Unavailable account" : "Unassigned"} help={help} />;
  }
  if (preview && post) return <PostingPreview scope={scope} cancel={() => show(false)}
    intent={{kind: "source", source: {uid: source.uid, kind: source.kind}, version: source.version}} />;
  return <div className="books-stack">
    {draft !== saved && <ProtectDraft />}
    <div className="books-actions">
      <h2>{source.display_name}</h2>
      <Button onClick={() => navigate(sourcePath(source))}>Back to source</Button>
    </div>
    {saved.entries.map(item => <div key={item.uid}>
      <Button onClick={() => navigate(link("journals", company.uid, item.uid))}>Open {item.display_name}</Button>
    </div>)}
    {funding && (write ? <Pick label="Funding account" help="Choose the account used to make or receive this payment."
      value={funding.selected} choices={funding.options} optional="Unassigned"
      onChange={id => set({...draft, funding: {...funding, selected: id || null}})} />
      : <ReadOnlyField label="Funding account" help="The account used for this payment."
          value={funding.options.find(item => item.uid === funding.selected)?.display_name ?? "Unassigned"} />)}
    {rows.map(row => {
      const tax = row.tax;
      return <ApplicationCard key={row.uid} header={<h3>{row.display_name}</h3>}>
        <div className="books-grid">
          <ReadOnlyField label="Gross amount" value={row.gross + " " + draft.currency} help="The saved amount including tax." />
          {account("Line account", row.account, row.types, id => update(row, {account: id}))}
          {tax && <>
            <ReadOnlyField label="Document tax" value={tax.amount} help="The tax amount supplied on the document." />
            {write && !tax.fullAmountRequired ? <TextField label="Assigned tax" value={tax.assigned} placeholder="e.g. 18.25"
              help="Enter the approved amount to post separately, up to the document tax."
              onChange={assigned => update(row, {tax: {...tax, assigned}})} />
              : <ReadOnlyField label="Assigned tax" value={tax.assigned} help={tax.fullAmountRequired
                ? "The full customer invoice tax is posted separately." : "Amount approved for separate posting."} />}
            {account("Tax account", tax.account, tax.types, id => update(row, {tax: {...tax, account: id}}))}
            {write && !taxValid(tax) && <p role="alert">Check the tax amount and choose an account for any positive share.</p>}
          </>}
        </div>
      </ApplicationCard>;
    })}
    {draft === saved ? saved.blockers.map((message, index) => <p role="status" key={index}>{message}</p>)
      : <p role="status">Save the assignments to check posting readiness.</p>}
    <div className="books-actions">
      {write && <Button variant="primary" disabled={draft === saved || !!invalid}
        onClick={() => submit(assignmentCommand(draft))}>Save assignments</Button>}
      {write && draft !== saved && <Button onClick={() => set(saved)}>Discard changes</Button>}
      {post && !invalid && <Button variant="primary" onClick={() => show(true)}>Preview journal</Button>}
    </div>
  </div>;
}
