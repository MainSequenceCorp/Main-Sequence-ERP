import { useEffect, useRef, useState } from "react";
import { Button, Field, Input } from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationCard, ApplicationPage, ApplicationPageHeader, ApplicationPageStack, useCommandCenterViewport } from "@dev-mainsequence/command-center-sdk/layout";
import { ResourcePicker } from "@dev-mainsequence/command-center-sdk/views";
import { recordDisplayName } from "../reference-display";
import { ApiError, FinanceApi, ROOT } from "./api";
import { Reference } from "./Reference";
import { VendorSettlement, type SettlementMovement } from "./VendorSettlement";
import { SettlementDecision } from "./SettlementDecision";
import "./bank-reconciliation.css";

type Account = { uid: string; masked_label: string };
type Transaction = {
  signed_amount: string; currency_code: string; booking_date: string | null;
  booking_status: "booked" | "pending"; correction?: string | null; counterparty_name?: string; remittance_text?: string;
  structured_reference?: string; end_to_end_reference?: string; counterparty_fingerprint?: string | null;
};
type Invoice = { uid: string; version: number; party_uid: string; name: string; remaining: string };
type Payment = { uid: string; name: string; display_name?: string; total?: string; currency_code?: string };
type Movement = SettlementMovement & {
  bank_account_uid: string;
  state: string;
  reverses_movement_uid?: string | null;
  evidence: Transaction;
};
type Review = {
  review_uid?: string; mapping_version?: number; expected_movement_version?: number;
  candidate_invoices: Invoice[]; candidate_payments: Payment[]; candidate_movements: Movement[];
  candidate_party_uids: string[]; outcome?: string;
};
export type Submitted = { reference: string; commit_reference: string; binding: string; kind: "source" | "resolve";
  evidence: { uid?: string; masked_label?: string; requires_existing_account?: boolean; transaction?: Transaction } };
type Selection = { movement: Movement } | { submitted: Submitted };
type Result = { movement_uid: string; outcome: string; payment_uid: string | null; unallocated_amount: string | null };

const message = (cause: unknown) => cause instanceof Error ? cause.message : "Bank reconciliation is unavailable.";

function canSettleDebit(movement: Movement) {
  return Number.isInteger(movement.version) && movement.version > 0 && movement.signed_amount.startsWith("-")
    && movement.evidence.booking_status === "booked" && !movement.evidence.correction && !movement.reverses_movement_uid
    && (movement.state === "needs_review" || movement.state === "unmatched");
}

export function BankReconciliation({ api, capabilities, readSubmitted }: { api: FinanceApi; capabilities: string[]; readSubmitted: (signal?: AbortSignal) => Promise<{ items: Submitted[] }> }) {
  const [submissions, setSubmissions] = useState<Submitted[]>([]);
  const [revision, setRevision] = useState(0);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [accountUid, setAccountUid] = useState("");
  const actionSize = useCommandCenterViewport().coarsePointer ? "medium" : "small";
  const [duplicate, setDuplicate] = useState("");
  const [separateReason, setSeparateReason] = useState("");
  const [movements, setMovements] = useState<Movement[]>([]);
  const [movementPage, setMovementPage] = useState(0);
  const [savedRevision, refreshSaved] = useState(0);
  const [vendorMovement, setVendorMovement] = useState<Movement>();
  const vendorAction = useRef<HTMLButtonElement>(null);
  const [review, setReview] = useState<Review | null>(null);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [party, setParty] = useState("");
  const [allocations, setAllocations] = useState<Record<string, string>>({});
  const [existingPayment, setExistingPayment] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [savedError, setSavedError] = useState("");
  const [aliasSaved, setAliasSaved] = useState(false);
  const pending = useRef<{ payload: string; uid: string } | null>(null);
  const canConfigure = capabilities.includes("finance.configure");
  const canWrite = capabilities.includes("finance.write");
  const canPost = capabilities.includes("finance.post");
  const selectedTransaction = selection && ("movement" in selection ? selection.movement.evidence : selection.submitted.evidence.transaction);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try { await action(); }
    catch (cause) { setError(message(cause)); }
    finally { setBusy(false); }
  }

  useEffect(() => {
    const controller = new AbortController();
    readSubmitted(controller.signal).then(data => {
      if (!controller.signal.aborted) setSubmissions(data.items.filter(item => item.kind === "resolve"));
    })
      .catch(cause => { if (!controller.signal.aborted) setError(message(cause)); });
    return () => controller.abort();
  }, [readSubmitted, revision]);

  useEffect(() => {
    const controller = new AbortController();
    void api.request<{ items: Account[] }>({ path: ROOT + "/bank-accounts/", signal: controller.signal })
      .then(data => {
        if (controller.signal.aborted) return;
        setAccounts(data.items);
        setAccountUid(uid => data.items.some(account => account.uid === uid) ? uid : data.items[0]?.uid || "");
      })
      .catch(cause => { if (!controller.signal.aborted) setSavedError(message(cause)); });
    return () => controller.abort();
  }, [api, revision]);

  useEffect(() => {
    if (!accountUid) return;
    const controller = new AbortController();
    void api.request<{ items: Movement[] }>({
      path: ROOT + "/bank-movements/", query: { bank_account_uid: accountUid, page_index: movementPage },
      signal: controller.signal,
    }).then(data => {
      if (controller.signal.aborted) return;
      if (data.items.some(item => item.bank_account_uid !== accountUid)) {
        setMovements([]);
        setSavedError("The movements do not match the selected bank account. Refresh the list.");
        return;
      }
      setMovements(data.items);
      setSavedError("");
    })
      .catch(cause => { if (!controller.signal.aborted) setSavedError(message(cause)); });
    return () => controller.abort();
  }, [accountUid, api, movementPage, result, savedRevision]);

  function clearReview() {
    setAliasSaved(false);
    setReview(null); setSelection(null); setAllocations({}); setExistingPayment("");
  }

  async function startReview(target: Selection) {
    setAliasSaved(false);
    setDuplicate(""); setSeparateReason("");
    setSelection(target); setAllocations({}); setExistingPayment(""); setReview(null); setResult(null);
    const data = "movement" in target ? await api.request<Review>({
      path: ROOT + "/bank-movements/" + target.movement.uid + "/reconciliation/reviews/",
      method: "POST", query: { party_uid: party || null },
    }) : (await api.request<{ items: Review[] }>({ path: ROOT + "/intake/resolve/", method: "POST",
      body: { binding: target.submitted.binding, claim_tokens: [target.submitted.reference], party_uid: party || null } })).items[0];
    if (!party && data.candidate_party_uids?.length === 1) setParty(data.candidate_party_uids[0]);
    setReview(data);
  }

  async function commit(action: string) {
    if (!selection || !review?.review_uid) return;
    const path = "movement" in selection ? ROOT + "/bank-movements/" + selection.movement.uid + "/reconciliation/" : ROOT + "/intake/commit/";
    const body = {
      review_uid: review.review_uid, action, party_uid: party || null,
      target_movement_uid: action === "link_duplicate" ? duplicate : null,
      separate_movement_reason: action !== "link_duplicate" && review.outcome === "duplicate_candidate" ? separateReason.trim() || null : null,
      target_payment_uid: action === "link_existing_payment" ? existingPayment : null,
      allocations: action === "post_customer_receipt" ? review.candidate_invoices
        .filter(invoice => allocations[invoice.uid])
        .map(invoice => ({ invoice_uid: invoice.uid, expected_version: invoice.version, amount: allocations[invoice.uid] })) : [],
      ...("movement" in selection ? { expected_movement_version: review.expected_movement_version }
        : { binding: selection.submitted.binding, commit_claim: selection.submitted.commit_reference, expected_mapping_version: review.mapping_version }),
    };
    const payload = JSON.stringify([path, body]);
    const uid = pending.current?.payload === payload ? pending.current.uid : crypto.randomUUID();
    pending.current = { uid, payload };
    let outcome: Result;
    try { outcome = await api.request<Result>({ path, body: { ...body, request_uid: uid }, method: "POST" }); }
    catch (cause) {
      if (cause instanceof ApiError && cause.status < 500) throw cause;
      try { outcome = await api.request<Result>({ path: ROOT + "/intake/operations/" + uid + "/" }); }
      catch { throw cause; }
    }
    pending.current = null;
    setResult(outcome); clearReview();
  }

  async function saveAlias() {
    if (!selection || !("movement" in selection) || !review?.expected_movement_version || !party) return;
    await api.request({
      path: ROOT + "/bank-movements/" + selection.movement.uid + "/counterparty-alias/",
      method: "POST",
      body: { party_uid: party, expected_movement_version: review.expected_movement_version, request_uid: crypto.randomUUID() },
    });
    setAliasSaved(true);
  }

  const currentParty = review?.candidate_invoices?.filter(invoice => invoice.party_uid === party) ?? [];
  const evidenceOnly = selectedTransaction && (
    selectedTransaction.signed_amount.startsWith("-") || !!selectedTransaction.correction
  );
  function closeVendorReview() {
    setVendorMovement(undefined);
    requestAnimationFrame(() => vendorAction.current?.focus());
  }
  return <ApplicationPage className="finance-bank-reconciliation" maxWidth="content"><ApplicationPageHeader title="Bank reconciliation" /><ApplicationPageStack>
    {error && <p role="alert">{error}</p>}
    {result && <ApplicationCard header={<h2>Reconciliation saved</h2>}>
      <p role="status">{result.outcome.replaceAll("_", " ")}
        {result.unallocated_amount !== null ? " · Unallocated " + result.unallocated_amount : ""}
      </p>
      {result.payment_uid && <a href={"/finance/payments/" + result.payment_uid}>Open recorded payment</a>}
    </ApplicationCard>}
    <ApplicationCard header={<h2>Transactions to review</h2>}>
      <div><Button size={actionSize} disabled={busy || Boolean(vendorMovement)} onClick={() => {
        setRevision(value => value + 1);
        refreshSaved(value => value + 1);
      }}>Refresh</Button></div>
      {!submissions.length && <p>No transactions to review.</p>}
      {submissions.map(item => <div key={item.binding + item.reference}>
        {item.evidence.transaction?.booking_date} · {item.evidence.transaction?.signed_amount} {item.evidence.transaction?.currency_code}
        <Button disabled={busy || Boolean(vendorMovement)} onClick={() => void run(() => startReview({ submitted: item }))}>Review transaction</Button>
      </div>)}
    </ApplicationCard>
    <ApplicationCard header={<h2>Saved movements</h2>}>
      <ApplicationPageStack>
        {savedError && <p role="alert">{savedError}</p>}
        {accounts.length > 0 && <Field label="Finance bank account">
          <ResourcePicker ariaLabel="Finance bank account" fullWidth value={accountUid} disabled={Boolean(vendorMovement)}
            onValueChange={value => { setAccountUid(value); setMovementPage(0); setMovements([]); }}
            options={accounts.map(account => ({ value: account.uid, label: account.masked_label }))} />
        </Field>}
        {!accountUid || !movements.length || movements[0].bank_account_uid !== accountUid ? <p>No movements on this page.</p> : <ul className="finance-bank-reconciliation__rows">{movements.map(movement => <li key={movement.uid}>
          {movement.booking_date} · {movement.signed_amount} {movement.currency_code} · {movement.state.replaceAll("_", " ")}
          {recordDisplayName({ name: movement.evidence.counterparty_name }) &&
            <> · {movement.evidence.counterparty_name}</>}
          {movement.payment_uid && <a href={"/finance/payments/" + movement.payment_uid}>Open payment</a>}
          {movement.signed_amount.startsWith("-") && movement.evidence.booking_status === "booked" &&
            <SettlementDecision key={[movement.uid, movement.version, savedRevision, result?.movement_uid].join("/")}
              api={api} movement={movement} size={actionSize}
              canManage={canConfigure && canPost && canSettleDebit(movement)}
              disabled={busy || Boolean(vendorMovement || selection)}
              onReload={() => refreshSaved(value => value + 1)} />}
          {(!movement.payment_uid || (canConfigure && movement.evidence.counterparty_fingerprint)) &&
            <Button variant="secondary" disabled={busy || Boolean(vendorMovement)} onClick={() => void run(() => startReview({ movement }))}>Review saved movement</Button>}
          {canPost && canSettleDebit(movement) && <Button size={actionSize} variant="secondary" disabled={busy || Boolean(vendorMovement)}
            onClick={event => {
              vendorAction.current = event.currentTarget;
              clearReview();
              setResult(null);
              setVendorMovement(movement);
            }}>Reconcile vendor payment</Button>}
        </li>)}</ul>}
        {movementPage > 0 && <Button disabled={Boolean(vendorMovement)} onClick={() => setMovementPage(value => value - 1)}>Previous movements</Button>}
        {movements.length === 25 && <Button disabled={Boolean(vendorMovement)} onClick={() => setMovementPage(value => value + 1)}>Next movements</Button>}
      </ApplicationPageStack>
    </ApplicationCard>
    {vendorMovement && <VendorSettlement key={vendorMovement.uid} api={api} movement={vendorMovement} size={actionSize}
      onClose={closeVendorReview} onReload={() => { closeVendorReview(); refreshSaved(value => value + 1); }}
      onSaved={settlement => {
        setResult({ ...settlement, outcome: "Vendor settlement saved" });
        closeVendorReview();
      }} />}
    {selection && <ApplicationCard header={<h2>Review reconciliation</h2>}>
      <ApplicationPageStack>
        {selectedTransaction && <p>{selectedTransaction.booking_date ?? "Pending"} · {selectedTransaction.signed_amount} {selectedTransaction.currency_code}
          {selectedTransaction.counterparty_name ? " · " + selectedTransaction.counterparty_name : ""}</p>}
        {selectedTransaction?.remittance_text && <p>{selectedTransaction.remittance_text}</p>}
        {review?.outcome === "already_recorded" ? <p role="status">This source booking is already recorded.</p> :
         review?.outcome === "correction_review" ? <p role="status">The bank changed a previously recorded booking. Review its saved movement.</p> :
         review?.outcome === "manual_review" ? <p role="status">Wait for a booked movement before recording payment.</p> : <>
          <Field label="Customer"><Reference api={api} resource="parties" label="Customer" optional value={party}
            onChange={value => { setParty(value); setReview(null); setAliasSaved(false); }} /></Field>
          <Button disabled={busy} onClick={() => void run(() => startReview(selection))}>Find matching invoices</Button>
          {canConfigure && "movement" in selection && selectedTransaction?.counterparty_fingerprint && <>
            <Button disabled={!party || !review?.expected_movement_version || busy || aliasSaved}
              onClick={() => void run(saveAlias)}>Save counterparty mapping</Button>
            {aliasSaved && <p role="status">Counterparty mapping saved.</p>}
          </>}
          {review?.review_uid && canWrite && !("movement" in selection && selection.movement.payment_uid) && <>
            {review.outcome === "duplicate_candidate" && <>
              <Field label="Possible duplicate"><ResourcePicker ariaLabel="Possible duplicate" value={duplicate} onValueChange={setDuplicate}
                options={review.candidate_movements.map(row => ({
                  value: row.uid,
                  label: `${row.booking_date} · ${row.signed_amount} ${row.currency_code}`,
                  subtitle: row.evidence?.counterparty_name || row.state,
                }))} /></Field>
              <Button disabled={busy || !duplicate} onClick={() => void run(() => commit("link_duplicate"))}>Link duplicate movement</Button>
              <Field label="Reason for recording a separate movement"><Input value={separateReason} maxLength={500}
                onChange={event => setSeparateReason(event.target.value)} /></Field>
            </>}
            <Button disabled={busy || (review.outcome === "duplicate_candidate" && !separateReason.trim())} onClick={() => void run(() => commit("record_evidence"))}>Save evidence for review</Button>
            {canPost && !evidenceOnly && <>
              {review.candidate_payments.length > 0 && <>
                <Field label="Existing payment"><ResourcePicker fullWidth ariaLabel="Existing payment" value={existingPayment}
                  onValueChange={setExistingPayment} options={review.candidate_payments.map(item => ({
                    value: item.uid,
                    label: recordDisplayName(item) ?? "Unnamed payment",
                    subtitle: item.total && item.currency_code ? `${item.total} ${item.currency_code}` : undefined,
                  }))} /></Field>
                <Button disabled={!existingPayment || busy || (review.outcome === "duplicate_candidate" && !separateReason.trim())} onClick={() => void run(() => commit("link_existing_payment"))}>Link existing payment</Button>
              </>}
              {currentParty.map(invoice => <Field key={invoice.uid} label={invoice.name + " · outstanding " + invoice.remaining}>
                <Input inputMode="decimal" value={allocations[invoice.uid] ?? ""}
                  onChange={event => setAllocations({ ...allocations, [invoice.uid]: event.target.value })} />
              </Field>)}
              <Button variant="primary" disabled={!party || busy || (review.outcome === "duplicate_candidate" && !separateReason.trim())} onClick={() => void run(() => commit("post_customer_receipt"))}>
                Record and allocate receipt
              </Button>
            </>}
          </>}
         </>}
        <Button variant="ghost" onClick={clearReview}>Close review</Button>
      </ApplicationPageStack>
    </ApplicationCard>}
  </ApplicationPageStack></ApplicationPage>;
}
