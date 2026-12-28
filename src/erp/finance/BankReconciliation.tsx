import { useEffect, useMemo, useRef, useState, type ComponentProps } from "react";
import { Badge, Button, Input, useFieldControlProps } from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationCard, ApplicationPage, ApplicationPageHeader, ApplicationPageStack, useCommandCenterViewport } from "@dev-mainsequence/command-center-sdk/layout";
import { ResourceListPage, ResourcePicker } from "@dev-mainsequence/command-center-sdk/views";
import { recordDisplayName } from "../reference-display";
import { ApiError, FinanceApi, ROOT } from "./api";
import { FormField } from "../FormField";
import { Reference } from "./Reference";
import { VendorSettlement, type SettlementMovement } from "./VendorSettlement";
import type { MatchReadback } from "./ManualMatch";
import { SettlementDecision, type Decision } from "./SettlementDecision";
import { movementList, movementPageSize, readMovementPage, submittedList } from "./bank-lists";
import { IntakeReviews } from "./IntakeReviews";
import { CardRepayment } from "./CardRepayment";
import { repaymentContract, type Review as RepaymentView } from "./card-repayment";
import "./bank-reconciliation.css";

function ReconciliationChoice(props: ComponentProps<typeof ResourcePicker>) {
  const control = useFieldControlProps();
  return <ResourcePicker {...control} {...props} />;
}

type Account = { uid: string; masked_label: string };
export type Transaction = {
  entry_kind?: string | null;
  signed_amount: string; currency_code: string; booking_date: string | null;
  booking_status: "booked" | "pending"; correction?: string | null; counterparty_name?: string; remittance_text?: string;
  structured_reference?: string; end_to_end_reference?: string; counterparty_fingerprint?: string | null;
};
type Invoice = { uid: string; version: number; party_uid: string; name: string; remaining: string };
type Payment = { uid: string; name: string; display_name?: string; total?: string; currency_code?: string };
export type Movement = SettlementMovement & {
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
  const queue = useMemo(() => submittedList(readSubmitted), [readSubmitted]);
  const [revision, setRevision] = useState(0);
  const [accounts, setAccounts] = useState<Account[]>();
  const [accountUid, setAccountUid] = useState("");
  const { coarsePointer, breakpoint } = useCommandCenterViewport();
  const actionSize = coarsePointer ? "medium" : "small";
  const [duplicate, setDuplicate] = useState("");
  const [separateReason, setSeparateReason] = useState("");
  const saved = useMemo(() => movementList(api, accountUid), [api, accountUid]);
  const [movement, setMovement] = useState<Movement>();
  const returnToRow = useRef<HTMLElement | null>(null);
  const backToList = useRef<HTMLButtonElement>(null);
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const [savedRevision, refreshSaved] = useState(0);
  const [readback, setReadback] = useState<MatchReadback>();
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
    if (movement && !movementUid) backToList.current?.focus();
  }, [movement?.uid, movementUid]);

  useEffect(() => {
    if (selection) reviewHeading.current?.focus();
  }, [selection]);

  useEffect(() => {
    const controller = new AbortController();
    if (movementUid != null) {
      const { signal } = controller;
      setSavedError("");
      setMovement(undefined);
      async function locate(uid: string) {
        if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(uid)) throw new Error("Invalid movement");
        const path = ROOT + "/bank-movements/" + uid;
        // Settlement eligibility is intentionally unavailable for a matched
        // transfer. Use the person-scoped booking projection on capable APIs.
        const decision = api.contracts.includes(repaymentContract)
          ? await api.request<RepaymentView>({ path: path + "/card-repayment/", query: { page_index: 0 }, signal })
            .then(view => {
              if (view.contract !== repaymentContract) throw new Error("Invalid transfer contract");
              return view.movement;
            })
          : await api.request<Decision>({ path: path + "/settlement-decision/", signal });
        if (decision.movement_uid !== uid || !decision.bank_account_uid) throw new Error("Invalid scope");
        const bank_account_uid = decision.bank_account_uid;
        // Finance exposes saved movements by account and page, not by record ID.
        for (let page_index = 0; page_index <= 100000 && !signal.aborted; page_index++) {
          const items = await readMovementPage(api, bank_account_uid, page_index, signal);
          if (signal.aborted) return;
          const movement = items.find(item => item.uid === uid);
          if (movement) {
            setAccountUid(bank_account_uid);
            setMovement(movement);
            return;
          }
          if (items.length < movementPageSize) break;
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
        setSavedError("");
        setAccounts(data.items);
        setAccountUid(uid => data.items.some(account => account.uid === uid) ? uid : data.items[0]?.uid || "");
      })
      .catch(cause => { if (!controller.signal.aborted) setSavedError(message(cause)); });
    return () => controller.abort();
  }, [api, revision, movementUid, movementUid == null ? 0 : savedRevision, movementUid == null ? null : result]);

  function clearReview() {
    setAliasSaved(false);
    setParty("");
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

  function renderMovement(movement: Movement) {
    const canReview = !movement.payment_uid || (canConfigure && movement.evidence.counterparty_fingerprint);
    const canSettle = canPost && canSettleDebit(movement);
    const summary = <div className="finance-movement-summary">
      <strong>{movement.signed_amount} {movement.currency_code}</strong>
      <time dateTime={movement.booking_date}>{movement.booking_date}</time>
      {recordDisplayName({ name: movement.evidence.counterparty_name })}
      <Badge>{movement.state.replaceAll("_", " ")}</Badge>
      {movement.payment_uid && <a href={"/finance/payments/" + movement.payment_uid}>Open payment</a>}
    </div>;
    const actions = (canReview || canSettle) && <div className="posting-actions">
      {canReview && <Button variant="secondary" disabled={busy || Boolean(vendorMovement)}
        onClick={() => void run(() => startReview({ movement }))}>Review saved movement</Button>}
      {canSettle && <Button size={actionSize} variant="secondary" disabled={busy || Boolean(vendorMovement)}
        onClick={event => {
          vendorAction.current = event.currentTarget;
          clearReview();
          setResult(null);
          setVendorMovement(movement);
        }}>Reconcile vendor payment</Button>}
    </div>;
    return <CardRepayment api={api} movement={movement} canWrite={canWrite}
      disabled={busy || Boolean(vendorMovement || selection)}
      onReload={status => {
        setReadback(undefined);
        setResult(status ? { outcome: status === "confirmed" ? "Internal transfer matched" : "Transfer match undone",
          movement_uid: movement.uid, payment_uid: null, unallocated_amount: null } : null);
        refreshSaved(value => value + 1);
      }}>
      {movement.signed_amount.startsWith("-") && movement.evidence.booking_status === "booked" ?
        <SettlementDecision key={[movement.uid, movement.version, savedRevision, result?.movement_uid].join("/")}
          api={api} movement={movement} size={actionSize} focused={movement.uid === movementUid} compact={breakpoint === "xs"}
          readback={readback?.movementUid === movement.uid ? readback : undefined}
          onRecheck={expected => {
            setReadback(expected);
            refreshSaved(value => value + 1);
          }}
          canSettle={canSettle}
          canManage={canConfigure && canSettle}
          disabled={busy || Boolean(vendorMovement || selection)}
          onReload={() => refreshSaved(value => value + 1)}>{summary}</SettlementDecision> : summary}
      {focused && actions ? <details className="finance-review-more">
        <summary>Other actions</summary>
        {actions}
      </details> : actions}
    </CardRepayment>;
  }

  return <ApplicationPage className="erp-control-surface finance-bank-reconciliation" maxWidth="content">
    <ApplicationPageHeader title="Bank reconciliation" actions={focused ?
      <a className="finance-movements-link" href="/finance/bank-reconciliation">
        <span aria-hidden="true">←</span> All saved movements
      </a> : <a className="finance-movements-link" href="/docs/finance/bank-reconciliation/">Help</a>} />
    <ApplicationPageStack>
    {error && <p role="alert">{error}</p>}
    {result && <ApplicationCard header={<h2>Reconciliation saved</h2>}>
      <p role="status">{result.outcome.replaceAll("_", " ")}
        {result.unallocated_amount !== null ? " · Unallocated " + result.unallocated_amount : ""}
      </p>
      {result.payment_uid && <a href={"/finance/payments/" + result.payment_uid}>Open recorded payment</a>}
    </ApplicationCard>}
    <div data-onboarding-anchor="bank-saved">
      {savedError && <p role="alert">{savedError} <Button variant="secondary" size={actionSize}
        onClick={() => focused ? refreshSaved(value => value + 1) : setRevision(value => value + 1)}>Reload movements</Button></p>}
      {!focused && !savedError && !accounts && <p role="status">Loading bank accounts…</p>}
      {!focused && !savedError && accounts && <div hidden={!!movement}>
        <ResourceListPage key={accountUid} definition={saved} embedded tablePresentation="auto" searchable={false}
          refreshable pageSize={movementPageSize} refreshKey={savedRevision + "/" + revision}
          toolbarLeading={accounts.length > 0 && <div className="finance-booking-account"><FormField label="Finance bank account"
            help="Choose the account whose saved movements you want to review." disabled={Boolean(vendorMovement)}>
            <ReconciliationChoice ariaLabel="Finance bank account" fullWidth value={accountUid}
              onValueChange={value => { clearReview(); setAccountUid(value); setMovement(undefined); }}
              options={accounts.map(account => ({ value: account.uid, label: account.masked_label }))} />
          </FormField></div>}
          emptyContent={accounts.length ? "No movements on this page." : "No bank accounts available."}
          onResult={({ items }) => setMovement(current => current && items.find(item => item.uid === current.uid))}
          onRowActivate={item => {
            if (busy || vendorMovement || selection) return;
            returnToRow.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
            setMovement(item);
          }} />
      </div>}
      {focused && !movement && !savedError && <p role="status">Looking up saved debit…</p>}
      {movement && movement.bank_account_uid === accountUid && !savedError && <ApplicationCard header={!focused && <Button ref={backToList} variant="ghost"
        disabled={busy || Boolean(vendorMovement)} onClick={() => {
          clearReview();
          setMovement(undefined);
          requestAnimationFrame(() => returnToRow.current?.focus());
        }}>← Back to saved movements</Button>}>
        <ApplicationPageStack>
          {renderMovement(movement)}
        </ApplicationPageStack>
      </ApplicationCard>}
    </div>
    {!focused && <div data-onboarding-anchor="bank-review">
      <ResourceListPage definition={queue} embedded tablePresentation="auto" searchable={false}
        refreshable refreshKey={revision} emptyContent="No transactions to review."
        onRowActivate={item => {
          if (busy || vendorMovement || selection) return;
          setMovement(undefined);
          void run(() => startReview({ submitted: item }));
        }} />
    </div>}
    {accountUid && !vendorMovement && !selection && !savedError && <IntakeReviews api={api} canWrite={canWrite}
      scope={{ bank_account_uid: accountUid, movement_uid: movementUid ?? undefined }}
      onSaved={() => refreshSaved(value => value + 1)} />}
    {vendorMovement && <VendorSettlement key={vendorMovement.uid} api={api} movement={vendorMovement} size={actionSize}
      onClose={closeVendorReview} onReload={() => { closeVendorReview(); refreshSaved(value => value + 1); }}
      onSaved={settlement => {
        refreshSaved(value => value + 1);
        setResult({ ...settlement, outcome: "Vendor settlement saved" });
        closeVendorReview();
      }} />}
    {selection && <ApplicationCard header={<h2 ref={reviewHeading} tabIndex={-1}>Review reconciliation</h2>}>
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
