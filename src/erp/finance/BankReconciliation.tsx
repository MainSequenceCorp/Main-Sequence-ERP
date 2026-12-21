import { useEffect, useRef, useState, type ComponentProps } from "react";
import { Button, Input, useFieldControlProps } from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationCard, ApplicationPage, ApplicationPageHeader, ApplicationPageStack, useCommandCenterViewport } from "@dev-mainsequence/command-center-sdk/layout";
import { ResourcePicker } from "@dev-mainsequence/command-center-sdk/views";
import { recordDisplayName } from "../reference-display";
import { ApiError, FinanceApi, ROOT } from "./api";
import { FormField } from "../FormField";
import { Reference } from "./Reference";
import { VendorSettlement, type SettlementMovement } from "./VendorSettlement";
import { SettlementDecision, type Decision } from "./SettlementDecision";
import { IntakeReviews } from "./IntakeReviews";
import "./bank-reconciliation.css";

function ReconciliationChoice(props: ComponentProps<typeof ResourcePicker>) {
  const control = useFieldControlProps();
  return <ResourcePicker {...control} {...props} />;
}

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
type PendingReview = { uid: string; binding?: string; target?: string };

function reviewKey(row: Selection) {
  return "movement" in row ? row.movement.uid
    : JSON.stringify([row.submitted.binding, row.submitted.reference]);
}

const message = (cause: unknown) => cause instanceof Error ? cause.message : "Bank reconciliation is unavailable.";

function canSettleDebit(movement: Movement) {
  return Number.isInteger(movement.version) && movement.version > 0 && movement.signed_amount.startsWith("-")
    && movement.evidence.booking_status === "booked" && !movement.evidence.correction && !movement.reverses_movement_uid
    && (movement.state === "needs_review" || movement.state === "unmatched");
}

export function BankReconciliation({ api, capabilities, readSubmitted, movementUid }: { movementUid?: string | null; api: FinanceApi; capabilities: string[]; readSubmitted: (signal?: AbortSignal) => Promise<{ items: Submitted[] }> }) {
  const [submissions, setSubmissions] = useState<Submitted[]>([]);
  const [revision, setRevision] = useState(0);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [accountUid, setAccountUid] = useState("");
  const { coarsePointer } = useCommandCenterViewport();
  const actionSize = coarsePointer ? "medium" : "small";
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
  const [unconfirmed, setUnconfirmed] = useState(new Map<string, PendingReview>());
  const pending = selection && unconfirmed.get(reviewKey(selection));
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
    if (movementUid != null) return;
    const controller = new AbortController();
    readSubmitted(controller.signal).then(data => {
      if (!controller.signal.aborted) setSubmissions(data.items.filter(item => item.kind === "resolve"));
    })
      .catch(cause => { if (!controller.signal.aborted) setError(message(cause)); });
    return () => controller.abort();
  }, [readSubmitted, revision, movementUid]);

  useEffect(() => {
    const controller = new AbortController();
    if (movementUid != null) {
      const { signal } = controller;
      setSavedError("");
      setMovements([]);
      async function locate(uid: string) {
        if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(uid)) throw new Error("Invalid movement");
        const decision = await api.request<Decision>({
          path: ROOT + "/bank-movements/" + uid + "/settlement-decision/", signal,
        });
        if (decision.movement_uid !== uid || !decision.bank_account_uid) throw new Error("Invalid scope");
        const bank_account_uid = decision.bank_account_uid;
        // Finance exposes saved movements by account and page, not by record ID.
        for (let page_index = 0; page_index <= 100000 && !signal.aborted; page_index++) {
          const { items } = await api.request<{ items: Movement[] }>({
            path: ROOT + "/bank-movements/", query: { bank_account_uid, page_index }, signal,
          });
          if (signal.aborted) return;
          if (items.some(item => item.bank_account_uid !== bank_account_uid)) break;
          const movement = items.find(item => item.uid === uid);
          if (movement) {
            setAccountUid(bank_account_uid);
            setMovements([movement]);
            return;
          }
          if (items.length < 25) break;
        }
        throw new Error("Movement unavailable");
      }
      void locate(movementUid).catch(() => {
        if (!signal.aborted) setSavedError("This saved debit is unavailable. Check your access or reload the movement.");
      });
      return () => controller.abort();
    }
    void api.request<{ items: Account[] }>({ path: ROOT + "/bank-accounts/", signal: controller.signal })
      .then(data => {
        if (controller.signal.aborted) return;
        setAccounts(data.items);
        setAccountUid(uid => data.items.some(account => account.uid === uid) ? uid : data.items[0]?.uid || "");
      })
      .catch(cause => { if (!controller.signal.aborted) setSavedError(message(cause)); });
    return () => controller.abort();
  }, [api, revision, movementUid, movementUid == null ? 0 : savedRevision, movementUid == null ? null : result]);

  useEffect(() => {
    if (!accountUid || movementUid != null) return;
    setMovements([]);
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
  }, [accountUid, api, movementPage, result, savedRevision, movementUid]);

  function clearReview() {
    setAliasSaved(false);
    setReview(null); setSelection(null); setAllocations({}); setExistingPayment("");
  }

  async function startReview(target: Selection) {
    setAliasSaved(false);
    setDuplicate(""); setSeparateReason("");
    setSelection(target); setAllocations({}); setExistingPayment(""); setReview(null); setResult(null);
    if (unconfirmed.has(reviewKey(target))) return;
    const data = "movement" in target ? await api.request<Review>({
      path: ROOT + "/bank-movements/" + target.movement.uid + "/reconciliation/reviews/",
      method: "POST", query: { party_uid: party || null },
    }) : (await api.request<{ items: Review[] }>({ path: ROOT + "/intake/resolve/", method: "POST",
      body: { binding: target.submitted.binding, claim_tokens: [target.submitted.reference], party_uid: party || null } })).items[0];
    if (!party && data.candidate_party_uids?.length === 1) setParty(data.candidate_party_uids[0]);
    setReview(data);
  }

  function finishReview(key: string, attempt: PendingReview, outcome: Result) {
    if (!outcome?.movement_uid || !outcome.outcome ||
        (attempt.target && outcome.movement_uid !== attempt.target)) {
      throw new Error("Finance has not confirmed the selected movement.");
    }
    setUnconfirmed(previous => {
      const next = new Map(previous);
      next.delete(key);
      return next;
    });
    setResult(outcome);
    clearReview();
    setRevision(value => value + 1);
  }

  async function checkReview(key: string, attempt: PendingReview) {
    const outcome = await api.request<Result>({
      path: ROOT + "/intake/operations/" + attempt.uid + "/",
      query: { binding: attempt.binding },
    });
    finishReview(key, attempt, outcome);
  }

  async function commit(action: string) {
    if (!selection || !review?.review_uid || pending || busy) return;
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
    const key = reviewKey(selection);
    const attempt = {
      uid: crypto.randomUUID(),
      binding: "submitted" in selection ? selection.submitted.binding : undefined,
      target: action === "link_duplicate" ? duplicate : undefined,
    };
    try {
      const outcome = await api.request<Result>({ path, body: { ...body, request_uid: attempt.uid }, method: "POST" });
      finishReview(key, attempt, outcome);
    }
    catch (cause) {
      if (cause instanceof ApiError && cause.status < 500 && cause.status !== 408) {
        if ([403, 404, 409].includes(cause.status)) clearReview();
        throw cause;
      }
      // Only this row needs recovery. Do not retain the claim or replay a write.
      setUnconfirmed(previous => new Map(previous).set(key, attempt));
      await checkReview(key, attempt);
    }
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
  const focused = movementUid != null;
  return <ApplicationPage className="erp-control-surface finance-bank-reconciliation" maxWidth="content">
    <ApplicationPageHeader title="Bank reconciliation" actions={focused ?
      <a className="finance-movements-link" href="/finance/bank-reconciliation">
        <span aria-hidden="true">←</span> All saved movements
      </a> : undefined} />
    <ApplicationPageStack>
    {error && <p role="alert">{error}</p>}
    {result && <ApplicationCard header={<h2>Reconciliation saved</h2>}>
      <p role="status">{result.outcome.replaceAll("_", " ")}
        {result.unallocated_amount !== null ? " · Unallocated " + result.unallocated_amount : ""}
      </p>
      {result.payment_uid && <a href={"/finance/payments/" + result.payment_uid}>Open recorded payment</a>}
    </ApplicationCard>}
    {movementUid == null ? <ApplicationCard header={<h2>Transactions to review</h2>}>
      <div><Button variant="secondary" size={actionSize} disabled={busy || Boolean(vendorMovement)} onClick={() => {
        setRevision(value => value + 1);
        refreshSaved(value => value + 1);
      }}>Refresh</Button></div>
      {!submissions.length && <p>No transactions to review.</p>}
      {submissions.map(item => <div key={item.binding + item.reference}>
        {item.evidence.transaction?.booking_date} · {item.evidence.transaction?.signed_amount} {item.evidence.transaction?.currency_code}
        <Button variant="secondary" disabled={busy || Boolean(vendorMovement)} onClick={() => void run(() => startReview({ submitted: item }))}>Review transaction</Button>
      </div>)}
    </ApplicationCard> : null}
    <ApplicationCard header={focused ? undefined : <h2>Saved movements</h2>}>
      <ApplicationPageStack>
        {savedError && <p role="alert">{savedError} <Button variant="secondary" size={actionSize}
          onClick={() => refreshSaved(value => value + 1)}>Reload movements</Button></p>}
        {accounts.length > 0 && <FormField label="Finance bank account" help="Choose the account whose saved movements you want to review." disabled={Boolean(vendorMovement)}>
          <ReconciliationChoice ariaLabel="Finance bank account" fullWidth value={accountUid}
            onValueChange={value => { setAccountUid(value); setMovementPage(0); setMovements([]); }}
            options={accounts.map(account => ({ value: account.uid, label: account.masked_label }))} />
        </FormField>}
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
        {movementPage > 0 && <Button variant="secondary" disabled={Boolean(vendorMovement)} onClick={() => setMovementPage(value => value - 1)}>Previous movements</Button>}
        {movements.length === 25 && <Button variant="secondary" disabled={Boolean(vendorMovement)} onClick={() => setMovementPage(value => value + 1)}>Next movements</Button>}
      </ApplicationPageStack>
    </ApplicationCard>
    {accountUid && !vendorMovement && !selection && !savedError && <IntakeReviews api={api} canWrite={canWrite}
      scope={{ bank_account_uid: accountUid, movement_uid: movementUid ?? undefined }}
      onSaved={() => refreshSaved(value => value + 1)} />}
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
        {pending ? <>
          <p role="status">Finance has not confirmed this transaction yet. Check the result before making another decision. You can review other transactions.</p>
          <Button variant="secondary" disabled={busy} onClick={() => void run(() => checkReview(reviewKey(selection), pending))}>Check result</Button>
        </> : review?.outcome === "already_recorded" ? <p role="status">This source booking is already recorded.</p> :
         review?.outcome === "correction_review" ? <p role="status">The bank changed a previously recorded booking. Review its saved movement.</p> :
         review?.outcome === "manual_review" ? <p role="status">Wait for a booked movement before recording payment.</p> : <>
          <FormField label="Customer" help="Choose the customer who made this payment to find their invoices."><Reference api={api} resource="parties" label="Customer" optional value={party}
            onChange={value => { setParty(value); setReview(null); setAliasSaved(false); }} /></FormField>
          <Button variant="secondary" disabled={busy} onClick={() => void run(() => startReview(selection))}>Find matching invoices</Button>
          {canConfigure && "movement" in selection && selectedTransaction?.counterparty_fingerprint && <>
            <Button variant="secondary" disabled={!party || !review?.expected_movement_version || busy || aliasSaved}
              onClick={() => void run(saveAlias)}>Save counterparty mapping</Button>
            {aliasSaved && <p role="status">Counterparty mapping saved.</p>}
          </>}
          {review?.review_uid && canWrite && !("movement" in selection && selection.movement.payment_uid) && <>
            {review.outcome === "duplicate_candidate" && <>
              <FormField label="Possible duplicate" help="Choose a saved movement only if it represents the same bank transaction."><ReconciliationChoice ariaLabel="Possible duplicate" value={duplicate} onValueChange={setDuplicate}
                options={review.candidate_movements.map(row => ({
                  value: row.uid,
                  label: `${row.booking_date} · ${row.signed_amount} ${row.currency_code}`,
                  subtitle: row.evidence?.counterparty_name || row.state,
                }))} /></FormField>
              <Button variant="secondary" disabled={busy || !duplicate} onClick={() => void run(() => commit("link_duplicate"))}>Link duplicate movement</Button>
              <FormField label="Reason for recording a separate movement" help="Explain how you checked that these are two separate transactions."><Input placeholder="e.g. Separate charges on two receipts" value={separateReason} maxLength={500}
                onChange={event => setSeparateReason(event.target.value)} /></FormField>
            </>}
            <Button variant="secondary" disabled={busy || (review.outcome === "duplicate_candidate" && !separateReason.trim())} onClick={() => void run(() => commit("record_evidence"))}>Save evidence for review</Button>
            {canPost && !evidenceOnly && <>
              {review.candidate_payments.length > 0 && <>
                <FormField label="Existing payment" help="Choose the recorded payment that corresponds to this bank entry."><ReconciliationChoice fullWidth ariaLabel="Existing payment" value={existingPayment}
                  onValueChange={setExistingPayment} options={review.candidate_payments.map(item => ({
                    value: item.uid,
                    label: recordDisplayName(item) ?? "Unnamed payment",
                    subtitle: item.total && item.currency_code ? `${item.total} ${item.currency_code}` : undefined,
                  }))} /></FormField>
                <Button variant="secondary" disabled={!existingPayment || busy || (review.outcome === "duplicate_candidate" && !separateReason.trim())} onClick={() => void run(() => commit("link_existing_payment"))}>Link existing payment</Button>
              </>}
              {currentParty.map(invoice => <FormField key={invoice.uid} help="Enter the amount of this receipt to apply to the invoice." label={invoice.name + " · outstanding " + invoice.remaining}>
                <Input inputMode="decimal" placeholder="e.g. 25.00" value={allocations[invoice.uid] ?? ""}
                  onChange={event => setAllocations({ ...allocations, [invoice.uid]: event.target.value })} />
              </FormField>)}
              <Button variant="primary" disabled={!party || busy || (review.outcome === "duplicate_candidate" && !separateReason.trim())} onClick={() => void run(() => commit("post_customer_receipt"))}>
                Record and allocate receipt
              </Button>
            </>}
          </>}
         </>}
        <Button variant="secondary" disabled={busy} onClick={clearReview}>Close review</Button>
      </ApplicationPageStack>
    </ApplicationCard>}
  </ApplicationPageStack></ApplicationPage>;
}
