import { useEffect, useRef, useState, type ComponentProps } from "react";
import { Button, Input, Textarea, useFieldControlProps } from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationCard, ApplicationPageStack } from "@dev-mainsequence/command-center-sdk/layout";
import { ResourcePicker } from "@dev-mainsequence/command-center-sdk/views";
import { FormField, ReadOnlyField } from "../FormField";
import { ApiError, ROOT, type FinanceApi } from "./api";
import {
  choices, confirmed, contractFor, documentContract, exportCitation, exportContract, operationPath, pathFor,
  queryFor, validatePage,
  type Action, type IntakePage, type Item, type Scope,
} from "./intake";

type Props = { api: FinanceApi; scope: Scope; canWrite?: boolean; onSaved?: (result: Item) => void };
const labels = new Map(Object.entries({
  existing: "Already recorded", pending_original: "Waiting for original", created: "Created",
  linked: "Linked", recorded: "Recorded", separate: "Kept separate", review: "Needs review",
  deferred: "Deferred", ready: "Ready", original: "Different original", segment: "Document section",
  terms: "Financial terms", buyer: "Buyer", supplier: "Supplier", reference: "Reference",
  currency: "Currency", purchase_order: "Purchase order", multiple_targets: "Several possible matches",
  document_kind: "Document type", historical_duplicate: "Possible earlier duplicate",
  purchase: "Purchase", debit: "Debit", credit: "Credit", refund: "Refund", repayment: "Repayment", reversal: "Reversal",
}));
const actionLabels = { link: "Link to existing", separate: "Keep separate", defer: "Defer" };
const actions = Object.keys(actionLabels) as Action[];

// Keep only operation references across paging and list refreshes in this Finance session.
// The API instance changes with the actor. A refreshed version supersedes the old decision.
type Attempt = { uid: string; version: number; action: Action; target: string };
const attempts = new WeakMap<FinanceApi, Map<string, Attempt>>();

function Choice(props: ComponentProps<typeof ResourcePicker>) {
  return <ResourcePicker {...useFieldControlProps()} {...props} />;
}

function Summary({ row }: { row: Item }) {
  if (row.contract === documentContract) {
    const differences = row.differences.map(code => labels.get(code) ?? "Check source details");
    const date = row.occurred_at && new Date(row.occurred_at);
    return <>
      <h3>{row.reference || "Reference unavailable"} · {row.operating_company_display_name || "Company unavailable"}</h3>
      <ReadOnlyField label="Delivery" help="The channel that supplied this copy and the outcome recorded by Finance."
        value={[row.source === "drive" ? "Google Drive" : "Gmail", date && Number.isFinite(+date) && date.toLocaleString(),
          labels.get(row.status) ?? "Check status"].filter(Boolean).join(" · ")} />
      <ReadOnlyField label="Original file" help="Finance confirms the stored file separately from posting or payment."
        value={row.original_confirmed ? "Confirmed" : "Unconfirmed"} />
      {differences.length > 0 && <ReadOnlyField label="Items to check" value={differences.join(" · ")}
        help="These details need review before you can decide whether the copies refer to the same invoice." />}
    </>;
  }
  return <>
    <h3>{row.booking_date} · {row.signed_amount} {row.currency_code}</h3>
    {row.contract === exportContract
      ? <ReadOnlyField label="Export location" help="Check the original CSV record or JSON path. CSV record numbers include the header."
          value={<span style={{ overflowWrap: "anywhere" }}><bdi>{exportCitation(row)}</bdi>
            {" · "}{labels.get(row.entry_kind) ?? "Check type"} · {labels.get(row.outcome) ?? "Check status"}</span>} />
      : <ReadOnlyField label="Uploaded statement" help="Use the original page and row to check this booking. An upload alone cannot confirm payment."
          value={["Page " + row.page + ", row " + row.row_locator, labels.get(row.entry_kind), labels.get(row.outcome)]
            .filter(Boolean).join(" · ")} />}
    {row.reason && <p>{row.reason}</p>}
  </>;
}

function ReviewEntry({ api, scope, row, canWrite, onSaved }: Props & { row: Item }) {
  const [blocked, setBlocked] = useState(false);
  if (blocked) return <p role="alert">This entry changed or is unavailable. Reload entries to check access and the latest version.</p>;
  return <ApplicationCard>
    <ApplicationPageStack>
      <Summary row={row} />
      {canWrite && row.actions.length > 0 &&
        <Decision api={api} scope={scope} row={row} onConflict={() => setBlocked(true)} onSaved={onSaved} />}
    </ApplicationPageStack>
  </ApplicationCard>;
}

function Decision({ api, scope, row, onSaved, onConflict }: Props & { row: Item; onConflict: () => void }) {
  const attemptKey = row.contract + "/" + row.receipt_uid;
  const [action, setAction] = useState<Action>();
  const [reason, setReason] = useState("");
  const [target, setTarget] = useState("");
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState(() => {
    const saved = attempts.get(api)?.get(attemptKey);
    return saved?.version === row.version ? saved : undefined;
  });
  const active = useRef(false);
  const options = choices(row);
  const selected = options.find(o => o.value === target);
  const needsReference = action === "separate" && row.contract === documentContract;
  const canSave = action && row.actions.includes(action) && reason.trim() &&
    (action !== "link" || selected) && (!needsReference || reference.trim());

  async function submit() {
    if ((!pending && (!action || !canSave)) || active.current) return;
    const attempt = pending ?? (action && { uid: crypto.randomUUID(), action, target, version: row.version });
    if (!attempt) return;
    const { uid } = attempt;
    const records = attempts.get(api) ?? new Map<string, Attempt>();
    attempts.set(api, records);
    records.set(attemptKey, attempt);
    active.current = true;
    setBusy(true);
    const lookup = () => api.request<Item>({ path: operationPath(scope) + uid + "/" });
    try {
      let result: Item;
      if (pending) result = await lookup();
      else {
        try {
          result = await api.request<Item>({
            path: pathFor(scope) + encodeURIComponent(row.receipt_uid) + "/decision/", method: "POST",
            body: { request_uid: uid, expected_version: row.version, action, reason: reason.trim(),
              ...(action === "link" ? selected?.fields : {}), ...(needsReference ? { distinct_reference: reference.trim() } : {}) },
          });
        } catch (error) {
          if (error instanceof ApiError && error.status < 500 && error.status !== 408) {
            records.delete(attemptKey);
            onConflict();
            return;
          }
          result = await lookup();
        }
      }
      if (confirmed(row, result, scope, attempt.action, attempt.target)) {
        records.delete(attemptKey);
        onSaved?.(result);
      } else setPending(attempt);
    } catch (error) {
      if (error instanceof ApiError && error.status === 403) onConflict();
      else setPending(attempt);
    } finally {
      active.current = false;
      setBusy(false);
    }
  }

  if (pending) return <>
    <p role="status">Finance has not confirmed this decision. Check the original request before trying again.</p>
    <Button disabled={busy} onClick={() => void submit()}>Check decision</Button>
  </>;
  if (!action) return <div className="posting-actions">
    {actions.filter(a => row.actions.includes(a) && (a !== "link" || options.length > 0)).map(a =>
      <Button key={a} variant="secondary" onClick={() => setAction(a)}>{actionLabels[a]}</Button>)}
    {row.actions.includes("link") && !options.length && <p>No distinct match available. Check the original evidence.</p>}
  </div>;
  return <>
    {action === "link" && <FormField required label="Existing record" disabled={busy}
      help="Compare the original with the selected record. A matching amount alone cannot identify it.">
      <Choice fullWidth ariaLabel="Existing record" searchable options={options} value={target} onValueChange={setTarget} />
    </FormField>}
    {needsReference && <FormField required label="Distinct reference" disabled={busy}
      help="Use a verified reference that distinguishes this document from earlier copies.">
      <Input value={reference} maxLength={160} placeholder="e.g. AT-2026-104B" onChange={e => setReference(e.target.value)} />
    </FormField>}
    <FormField required label="Reason" disabled={busy} help="Explain the evidence for this decision or what still needs checking.">
      <Textarea value={reason} maxLength={500} placeholder={row.contract === documentContract
        ? "e.g. The supplier confirmed both copies refer to the same invoice." : "e.g. Checked both receipts against the card statement."}
        onChange={e => setReason(e.target.value)} />
    </FormField>
    <div className="posting-actions">
      <Button variant="primary" disabled={!canSave || busy} onClick={() => void submit()}>
        {action === "link" ? "Confirm link" : action === "separate" ? "Confirm separate record" : "Confirm deferral"}
      </Button>
      <Button disabled={busy} onClick={() => { setAction(undefined); setReason(""); setTarget(""); setReference(""); }}>Cancel</Button>
    </div>
  </>;
}

export function IntakeReviews(props: Props) {
  const { scope } = props;
  const scopes: Scope[] = "bank_account_uid" in scope && !scope.source
    ? [scope, { ...scope, source: "export" }] : [scope];
  return <>{scopes.filter(item => props.api.contracts.includes(contractFor(item))).map(item =>
    <ScopedReviews key={JSON.stringify(item)} {...props} scope={item} />)}</>;
}

function SavedDecision({ api, result }: { api: FinanceApi; result: Item }) {
  const [verified, setVerified] = useState<boolean>();
  const bill = result.contract === documentContract && result.target_kind === "invoice";
  const path = result.contract === documentContract && result.target_uid &&
    (bill || result.target_kind === "expense")
    ? `/${bill ? "invoices" : "employee-expenses"}/${encodeURIComponent(result.target_uid)}` : "";
  useEffect(() => {
    if (!path || result.contract !== documentContract) return;
    const controller = new AbortController();
    const { signal } = controller;
    api.request<{ uid: string; operating_company_uid: string; version: number }>({ path: ROOT + path + "/", signal })
      .then(record => {
        if (!signal.aborted) setVerified(record.uid === result.target_uid &&
          record.operating_company_uid === result.operating_company_uid && record.version >= (result.target_version ?? 1));
      }).catch(() => { if (!signal.aborted) setVerified(false); });
    return () => controller.abort();
  }, [api, path, result]);
  return <p role="status">Finance confirmed the decision.{" "}
    {path && (verified === undefined ? "Checking the saved record…" : verified
      ? <a href={"/finance" + path}>{bill ? "Open supplier bill" : "Open employee expense"}</a>
      : "Could not verify the saved record. Check your access before continuing.")}
  </p>;
}

function ScopedReviews({ api, scope, canWrite, onSaved }: Props) {
  const [page, setPage] = useState(0);
  const [revision, refresh] = useState(0);
  const [data, setData] = useState<IntakePage>();
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<Item>();
  const history = "target_uid" in scope;
  const exports = contractFor(scope) === exportContract;
  const path = pathFor(scope);
  // The keyed parent remounts this view whenever the record or account changes.
  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    setData(undefined);
    setError("");
    api.request<IntakePage>({ path, signal, query: { ...queryFor(scope), page_index: page } }).then(reply => {
      if (signal.aborted) return;
      const current = validatePage(reply, scope, page);
      if (page && !current.items.length) setPage(page - 1);
      else setData(current);
    }).catch(() => { if (!signal.aborted) setError("Could not verify these records. Check your access and reload."); });
    return () => controller.abort();
  }, [api, page, revision, path]);

  if ((history || exports) && data && !data.items.length && !saved) return null;
  const title = history ? "Source history" : "review" in scope ? "Invoice import review"
    : exports ? "Transaction exports" : "Statement entries";
  return <ApplicationCard header={<h2>{title}</h2>}>
    <ApplicationPageStack>
      {exports && <p>Partial account activity · Balance not verified. An export alone cannot confirm payment of a bill.</p>}
      {saved && !error && <SavedDecision key={saved.receipt_uid + "/" + saved.version} api={api} result={saved} />}
      {error ? <p role="alert">{error}</p> : !data ? <p role="status">Loading records…</p> :
        !data.items.length ? <p>No entries found.</p> : data.items.map(row =>
          <ReviewEntry key={row.receipt_uid + "/" + row.version} api={api} scope={scope} row={row}
            canWrite={!history && canWrite} onSaved={result => {
              setSaved(result); refresh(v => v + 1); onSaved?.(result);
            }} />)}
      <div className="posting-actions">
        {page > 0 && <Button onClick={() => setPage(page - 1)}>Previous page</Button>}
        {data?.has_next && <Button onClick={() => setPage(page + 1)}>Next page</Button>}
        <Button onClick={() => { setSaved(undefined); refresh(v => v + 1); }}>Reload entries</Button>
      </div>
    </ApplicationPageStack>
  </ApplicationCard>;
}
