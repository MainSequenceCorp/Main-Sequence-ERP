import { useEffect, useRef, useState, type ComponentProps } from "react";
import { Button, Input, Textarea, useFieldControlProps } from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationCard, ApplicationPageStack } from "@dev-mainsequence/command-center-sdk/layout";
import { ResourcePicker } from "@dev-mainsequence/command-center-sdk/views";
import { FormField, ReadOnlyField } from "../FormField";
import { ApiError, ROOT, type FinanceApi } from "./api";
import {
  choices, confirmed, contractFor, currentDecision, documentContract, documentContractV2, exportCitation,
  exportContract, isDocument, operationPath, pathFor, queryFor, selectDocumentContract, sourceLabel, validatePage,
  type Action, type DeliveryV2, type IntakePage, type Item, type Scope,
} from "./intake";

type Props = { api: FinanceApi; scope: Scope; canWrite?: boolean; onSaved?: (result: Item) => void };
const labels = new Map(Object.entries({
  existing: "Already recorded", pending_original: "Waiting for original", created: "Created",
  linked: "Linked", recorded: "Recorded", separate: "Kept separate", review: "Needs review",
  deferred: "Deferred", ready: "Ready", original: "Different original", segment: "Document section",
  terms: "Financial terms", buyer: "Buyer", supplier: "Supplier", reference: "Reference",
  currency: "Currency", purchase_order: "Purchase order", multiple_targets: "Several possible matches",
  document_kind: "Document type", historical_duplicate: "Possible earlier duplicate",
  pending_review: "Another copy needs review", purchase_receipt: "Purchase receipt", possible_duplicate: "Possible duplicate",
  purchase: "Purchase", debit: "Debit", credit: "Credit", refund: "Refund", repayment: "Repayment", reversal: "Reversal",
}));
const actionLabels = { link: "Link to existing", separate: "Keep separate", defer: "Defer" };
const actions = Object.keys(actionLabels) as Action[];

// In-memory only. A retry must reuse both the original UUID and its exact body.
type Attempt = { uid: string; version: number; action: Action; target: string;
  retry?: { row: DeliveryV2; body: Record<string, unknown> } };
const attempts = new WeakMap<FinanceApi, Map<string, Attempt>>();

function Choice(props: ComponentProps<typeof ResourcePicker>) {
  return <ResourcePicker {...useFieldControlProps()} {...props} />;
}

// Only link to a record whose current identity and company Finance has confirmed.
function useFinanceTarget(api: FinanceApi, kind?: string | null, uid?: string | null, company?: string,
  version?: number | null, exact = true) {
  const bill = kind === "invoice";
  const path = uid && (bill || kind === "expense")
    ? `/${bill ? "invoices" : "employee-expenses"}/${encodeURIComponent(uid)}` : "";
  const key = JSON.stringify([path, company, version, exact]);
  const [check, setCheck] = useState<{ api: FinanceApi; key: string; ok: boolean }>();
  useEffect(() => {
    if (!path || !company || !version) {
      setCheck(undefined);
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    api.request<{ uid: string; operating_company_uid: string; version: number }>({ path: ROOT + path + "/", signal })
      .then(record => {
        if (!signal.aborted) setCheck({ api, key, ok: record.uid === uid &&
          record.operating_company_uid === company && Number.isSafeInteger(record.version) &&
          (exact ? record.version === version : record.version >= version) });
      }).catch(() => { if (!signal.aborted) setCheck({ api, key, ok: false }); });
    return () => controller.abort();
  }, [api, key, path, uid, company, version, exact]);
  return { path, bill, verified: check?.api === api && check.key === key ? check.ok : undefined };
}

function Summary({ row }: { row: Item }) {
  if (isDocument(row)) {
    const differences = row.differences.map(code => labels.get(code) ?? "Check source details");
    const date = row.occurred_at && new Date(row.occurred_at);
    const summary = row.contract === documentContractV2 ? row.summary : undefined;
    return <>
      <h3>{row.reference || "Reference unavailable"} · {row.operating_company_display_name || "Company unavailable"}</h3>
      {summary && row.contract === documentContractV2 && <ReadOnlyField label="Submitted document"
        help="Compare the supplier, date and total with the submitted original. A matching amount alone cannot identify a purchase."
        value={[row.document_kind === "purchase_receipt" ? "Purchase receipt" :
          row.document_kind === "supplier_invoice" ? "Supplier invoice" : "Document",
          summary.supplier_display_name, summary.issue_date, [summary.currency, summary.gross_total].filter(Boolean).join(" "),
          row.segment > 1 && "Section " + row.segment].filter(Boolean).join(" · ")} />}
      <ReadOnlyField label="Delivery" help="The channel that supplied this copy and the outcome recorded by Finance."
        value={[sourceLabel(row), date && Number.isFinite(+date) && date.toLocaleString(),
          labels.get(row.status) ?? "Check status"].filter(Boolean).join(" · ")} />
      <ReadOnlyField label="Original file" help="Finance confirms the stored file separately from posting or payment."
        value={row.original_confirmed ? "Confirmed" : "Unconfirmed"} />
      {differences.length > 0 && <ReadOnlyField label="Items to check" value={differences.join(" · ")}
        help="Compare these details to decide whether the copies refer to the same purchase." />}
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

function SubmittedOriginal({ api, row, onConflict }: { api: FinanceApi; row: DeliveryV2; onConflict: () => void }) {
  const request = useRef<AbortController | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => () => request.current?.abort(), []);

  async function download() {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setFailed(false);
    try {
      const { blob, filename } = await api.downloadDeliveryOriginal(row.receipt_uid, row.version, controller.signal);
      if (controller.signal.aborted) return;
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      anchor.click();
    } catch (error) {
      if (controller.signal.aborted) return;
      if (error instanceof ApiError && [401, 403, 404, 409].includes(error.status)) onConflict();
      else setFailed(true);
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  return <div className="posting-actions">
    <Button variant="secondary" disabled={busy} onClick={() => void download()}>Download submitted original</Button>
    {failed && <p role="alert">Could not download the submitted original. Try again.</p>}
  </div>;
}

function ReviewEntry({ api, scope, row, canWrite, onSaved }: Props & { row: Item }) {
  const [blocked, setBlocked] = useState(false);
  if (blocked) return <p role="alert">This entry changed or is unavailable. Reload entries to check access and the latest version.</p>;
  return <ApplicationCard>
    <ApplicationPageStack>
      <Summary row={row} />
      {canWrite && row.contract === documentContractV2 && row.can_download_original &&
        <SubmittedOriginal api={api} row={row} onConflict={() => setBlocked(true)} />}
      {canWrite && !("target_uid" in scope) && row.actions.length > 0 &&
        <Decision api={api} scope={scope} row={row} onConflict={() => setBlocked(true)} onSaved={onSaved} />}
    </ApplicationPageStack>
  </ApplicationCard>;
}

function Decision({ api, scope, row, onSaved, onConflict }: Props & { row: Item; onConflict: () => void }) {
  const attemptKey = [row.contract, isDocument(row) ? row.operating_company_uid : row.bank_account_uid, row.receipt_uid].join("/");
  const [action, setAction] = useState<Action>();
  const [reason, setReason] = useState("");
  const [target, setTarget] = useState("");
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  const [retryable, setRetryable] = useState(false);
  const [pending, setPending] = useState(() => {
    const saved = attempts.get(api)?.get(attemptKey);
    return saved?.version === row.version ? saved : undefined;
  });
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  const options = choices(row);
  const selected = options.find(o => o.value === target);
  const match = action === "link" && row.contract === documentContractV2 && selected &&
    "target_kind" in selected.fields ? selected.fields : undefined;
  const comparison = useFinanceTarget(api, match?.target_kind, match?.target_uid,
    isDocument(row) ? row.operating_company_uid : undefined, match?.expected_target_version);
  const needsReference = action === "separate" && row.contract === documentContract;
  const canSave = action && row.actions.includes(action) && reason.trim() && reason.trim().length <= 500 &&
    (action !== "link" || selected) && (!match || comparison.verified) && (!needsReference || reference.trim());

  async function submit(retry = false) {
    if ((!pending && (!action || !canSave)) || active.current) return;
    const uid = pending?.uid ?? crypto.randomUUID();
    const body = pending?.retry?.body ?? { request_uid: uid, expected_version: row.version, action,
      reason: reason.trim(), ...(action === "link" ? selected?.fields : {}),
      ...(needsReference ? { distinct_reference: reference.trim() } : {}) };
    const attempt: Attempt | undefined = pending ?? (action && { uid, action, target, version: row.version,
      retry: row.contract === documentContractV2 ? { row, body } : undefined });
    if (!attempt) return;
    const records = attempts.get(api) ?? new Map<string, Attempt>();
    attempts.set(api, records);
    const controller = new AbortController();
    const { signal } = controller;
    active.current = controller;
    setBusy(true);
    setRetryable(false);
    const lookup = () => api.request<Item>({ path: operationPath(scope) + uid + "/", signal });
    const path = pathFor(scope) + encodeURIComponent(row.receipt_uid) + "/";
    const conflict = () => {
      records.delete(attemptKey);
      onConflict();
    };
    let checkingOperation = false;
    try {
      let result: Item;
      if (pending && !retry) {
        checkingOperation = true;
        result = await lookup();
      }
      else {
        if (attempt.retry) {
          const fresh = await api.request<Item>({ path, signal });
          if (signal.aborted) return;
          if (!currentDecision(attempt.retry.row, fresh, scope, attempt.action, attempt.target)) return conflict();
        }
        records.set(attemptKey, attempt);
        try {
          result = await api.request<Item>({ path: path + "decision/", method: "POST", body, signal });
        } catch (error) {
          if (signal.aborted) return;
          if (error instanceof ApiError && error.status < 500 && error.status !== 408) return conflict();
          checkingOperation = true;
          result = await lookup();
        }
      }
      if (signal.aborted) return;
      if (confirmed(attempt.retry?.row ?? row, result, scope, attempt.action, attempt.target)) {
        records.delete(attemptKey);
        onSaved?.(result);
      } else setPending(attempt);
    } catch (error) {
      if (signal.aborted) return;
      if ((!checkingOperation && !pending) ||
          (error instanceof ApiError && ([401, 403, 409].includes(error.status) ||
            (!checkingOperation && error.status === 404)))) {
        return conflict();
      }
      setRetryable(checkingOperation && !!attempt.retry && error instanceof ApiError && error.status === 404);
      setPending(attempt);
    } finally {
      active.current = null;
      if (!signal.aborted) setBusy(false);
    }
  }

  if (pending) return <>
    <p role="status">Finance has not confirmed this decision. Check the original request before trying again.</p>
    <Button disabled={busy} onClick={() => void submit()}>Check decision</Button>
    {retryable && <Button disabled={busy} onClick={() => void submit(true)}>Retry same decision</Button>}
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
    {match && (comparison.verified === undefined ? <p role="status">Checking the selected record…</p>
      : comparison.verified ? <a href={"/finance" + comparison.path} target="_blank" rel="noopener noreferrer">
        {comparison.bill ? "Compare supplier bill" : "Compare employee expense"}</a>
        : <p role="alert">Could not verify the selected record. Reload entries before linking.</p>)}
    {needsReference && <FormField required label="Distinct reference" disabled={busy}
      help="Use a verified reference that distinguishes this document from earlier copies.">
      <Input value={reference} maxLength={160} placeholder="e.g. AT-2026-104B" onChange={e => setReference(e.target.value)} />
    </FormField>}
    <FormField required label="Reason" disabled={busy} help="Explain the evidence for this decision or what still needs checking.">
      <Textarea value={reason} maxLength={500} placeholder={isDocument(row)
        ? "e.g. The supplier confirmed both copies refer to the same purchase." : "e.g. Checked both receipts against the card statement."}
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
  const selected = selectDocumentContract(props.api.contracts);
  const scopes: Scope[] = "bank_account_uid" in scope
    ? scope.source ? [scope] : [scope, { ...scope, source: "export" }]
    : selected ? [{ ...scope, contract: selected }] : [];
  return <>{scopes.filter(item => props.api.contracts.includes(contractFor(item))).map(item =>
    <ScopedReviews key={JSON.stringify(item)} {...props} scope={item} />)}</>;
}

function SavedDecision({ api, result }: { api: FinanceApi; result: Item }) {
  const delivery = isDocument(result) ? result : undefined;
  const { verified, path, bill } = useFinanceTarget(api, delivery?.target_kind, delivery?.target_uid,
    delivery?.operating_company_uid, delivery?.target_version, false);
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
  const title = history ? "Source history" : "review" in scope
    ? scope.contract === documentContractV2 ? "Document import review" : "Invoice import review"
    : exports ? "Transaction exports" : "Statement entries";
  return <ApplicationCard header={<h2>{title}</h2>}>
    <ApplicationPageStack>
      {exports && <p>Partial account activity · Balance not verified. An export alone cannot confirm payment of a bill.</p>}
      {saved && !error && <SavedDecision key={saved.receipt_uid + "/" + saved.version} api={api} result={saved} />}
      {error ? <p role="alert">{error}</p> : !data ? <p role="status">Loading records…</p> :
        !data.items.length ? <p>No entries found.</p> : data.items.map(row =>
          <ReviewEntry key={row.receipt_uid + "/" + row.version} api={api} scope={scope} row={row}
            canWrite={canWrite} onSaved={result => {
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
