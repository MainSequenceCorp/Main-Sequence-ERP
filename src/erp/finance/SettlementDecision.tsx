import { AliasReview, type MerchantAlias } from "../base/MerchantAlias";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button, type ButtonSize } from "@dev-mainsequence/command-center-sdk/controls";
import { normalizeDisplayName } from "../reference-display";
import { ApiError, ROOT, type FinanceApi, type FinanceRecord, type ImportPostingDecision } from "./api";
import { amountUnits, type SettlementMovement } from "./VendorSettlement";
import { ManualMatch, verifiedMatch, type ManualProposal, type MatchReadback } from "./ManualMatch";
import { RecurringSettlement } from "./RecurringSettlement";

type RelatedBill = {
  invoice_uid: string;
  version: number;
  party_uid: string;
  reference: string;
  supplier_reference?: string | null;
  document_date?: string;
  party_name: string;
  state: string;
  remaining: string;
  currency_code: string;
  reason: string;
};
export type Decision = {
  movement_uid: string;
  movement_version: number;
  bank_account_uid: string;
  operating_company_uid: string;
  bank_account_display_name?: string;
  policy_version: number;
  evidence_version: number;
  can_configure: boolean;
  source_evidence?: {
    bank?: string | { status?: string } | null;
    invoice?: string | { status?: string } | null;
    verified: boolean;
    reason?: string;
  };
  reason: string;
  eligible: boolean;
  excluded: boolean;
  unassigned_merchant?: boolean;
  observed_name?: string;
  payment_uid?: string | null;
  payment_allocations?: unknown[];
  reference_status?: string;
  next_check?: string | null;
  identity?: {
    merchant_alias?: MerchantAlias;
    basis?: string;
    bank_account_uid: string;
    operating_company_uid: string;
    decision: string;
    unassigned_merchant?: boolean;
    observed_party_uid: string;
    canonical_party_uid?: string | null;
    operating_company_display_name?: string;
    version: number;
    observed_party_display_name?: string;
    canonical_party_display_name?: string;
  } | null;
  candidate_bills: RelatedBill[];
  manual_proposal?: ManualProposal | null;
};

const reasons: Record<string, string> = {
  unassigned: "The merchant has no assigned supplier. Verify who received the payment.",
  unassigned_merchant: "No merchant was identified. Check this movement individually before assigning a supplier.",
  supplier_unverified: "The merchant has a provisional identity. Verify the legal supplier.",
  supplier_conflict: "The assigned merchant and the supplier evidence disagree.",
  no_posted_match: "No eligible posted bill was found. Check the supplier and posting status.",
  supplier_or_balance_conflict: "The supplier or remaining balance differs from the debit.",
  candidate_limit: "Too many possible bills were found. Review the supplier and reference.",
  reference_conflict: "The payment reference conflicts with the bill.",
  evidence_conflict: "The date, currency or amount differs from the original booking. Review the saved debit.",
  reference_mismatch: "The payment reference does not identify this bill.",
  manual_exclusion: "An operator excluded this debit from automatic matching.",
  ambiguous_bills: "Several bills could match this debit. Check the original payment evidence.",
  competing_payment: "Check for an existing payment before recording another.",
  recurring_disabled: "Matching recurring charges without a trusted reference is off.",
  stale_mapping: "The merchant assignment changed. Check the current supplier.",
  outside_window: "The bill falls outside the approved matching period.",
  split_charge: "Check whether this debit covers more than one bill or only a partial amount.",
  corroboration_required: "Finance needs independent proof of this recurring payment.",
  stale_evidence: "The supporting evidence is out of date. Review it again.",
  authority_required: "Check the account's reconciliation authorization.",
  expense_settled: "This debit has already settled an employee expense.",
  reversal: "This debit is a reversal. Review the original transaction.",
  not_eligible_debit: "Only an eligible, booked debit can settle a vendor bill.",
};

function summary(result: Decision) {
  if (result.payment_uid) return "Payment recorded. Check its allocations for the amount applied.";
  if (result.excluded) return "This debit is excluded from automatic matching.";
  if (result.eligible) return "Finance found an eligible match. No linked payment has been recorded yet.";
  if (result.manual_proposal?.status === "proposed") return "A posted bill is ready for manual review.";
  if (result.manual_proposal?.status === "draft") return "Posting required";
  return reasons[result.reason] ?? "Finance could not confirm a unique eligible match. Review the saved debit.";
}

type Readback = {
  decision: Decision;
  posting?: ImportPostingDecision;
  payment?: FinanceRecord;
  bills: Map<string, FinanceRecord>;
};

function relatedDraft(decision: Decision) {
  const p = decision.manual_proposal;
  if (p?.status === "draft") return decision.candidate_bills.find(bill =>
    bill.state === "draft" && bill.invoice_uid === p.invoice_uid && bill.version === p.invoice_version);
  if (!p && decision.candidate_bills.length === 1 && decision.candidate_bills[0].state === "draft") {
    return decision.candidate_bills[0];
  }
}

function billLabel(bill: RelatedBill) {
  return normalizeDisplayName(bill.supplier_reference, bill.invoice_uid)
    ?? normalizeDisplayName(bill.reference, bill.invoice_uid) ?? "Supplier bill";
}

function DecisionDetails({ decision: result, payment, bills, posting, movement, proposedBill }: Readback & {
  movement: SettlementMovement; proposedBill?: string;
}) {
  const draft = relatedDraft(result);
  const related = result.candidate_bills?.filter(bill => bill !== draft && bill.invoice_uid !== proposedBill);
  const active = payment?.allocations.filter(item => item.state === "active") ?? [];
  const allocation = active[0];
  const paidBill = allocation && bills.get(allocation.invoice_uid);
  const paid = payment && payment.uid === movement.payment_uid && payment.state === "posted" &&
    !payment.allocations_page_info?.hasNextPage && active.length === 1 && allocation.payment_uid === payment.uid &&
    amountUnits(payment.remaining) === 0n && amountUnits(allocation.amount) !== null &&
    amountUnits(allocation.amount) === amountUnits(movement.signed_amount.slice(1)) &&
    paidBill?.state === "posted" && paidBill.payment_status === "paid" && amountUnits(paidBill.remaining) === 0n &&
    paidBill.allocations.some(item => item.uid === allocation.uid && item.state === "active" && item.payment_uid === payment.uid);

  const identity = result.identity;
  const unassigned = result.unassigned_merchant || identity?.unassigned_merchant || result.reason === "unassigned_merchant";
  const observed = normalizeDisplayName(identity?.observed_party_display_name ?? result.observed_name);
  const supplier = normalizeDisplayName(identity?.canonical_party_display_name);
  const next = result.next_check ? Date.parse(result.next_check) : NaN;
  return <div className="finance-decision-details">
    {!proposedBill && <strong>{paid ? "Paid · One active allocation covers the full debit." : summary(result)}</strong>}
    {!result.payment_uid && result.payment_allocations?.length === 0 &&
      <span>No payment linked · 0 allocations</span>}
    {!proposedBill && observed && <span>Merchant · {observed}</span>}
    {!unassigned && identity?.observed_party_uid && <div>
      {!proposedBill && <>{identity.decision === "verified" ? "Verified supplier · " + (supplier ?? "Name unavailable")
        : identity.decision === "conflict" ? "Conflicting supplier evidence" : "Supplier not yet verified"} · </>}
      <a href={"/directory/business-entities/" + encodeURIComponent(identity.observed_party_uid)}>Check supplier assignment</a>
    </div>}
    {!proposedBill && !result.payment_uid && result.reference_status === "missing" &&
      <span>The bank details don’t say which invoice was paid. Check the supplier’s receipt or billing history.</span>}
    {!result.payment_uid && Number.isFinite(next) && !result.excluded &&
      <span>Next check · {new Date(next).toLocaleString()}</span>}
    {draft && <section aria-label="Draft bill">
      <strong>{billLabel(draft)} · {draft.document_date} · Outstanding {draft.remaining} {draft.currency_code}</strong>
      <p>{normalizeDisplayName(draft.party_name) ?? "Supplier unavailable"} · Draft, posting required</p>
      {posting?.reason === "manual" && <p>Review the draft and record it in the company’s accounts before matching the payment.</p>}
      {draft.reason === "supplier_mismatch" && <p>The bill and the bank movement have different suppliers.</p>}
      <a target="_blank" rel="noopener noreferrer" href={"/finance/invoices/" + encodeURIComponent(draft.invoice_uid)}>Review bill for posting</a>
      <p>Return here and refresh the decision after posting. The debit remains unmatched until a payment is recorded.</p>
    </section>}
    {!!related?.length && <div>
      <strong>{draft || proposedBill ? "Other related bills" : "Related bills"}</strong>
      <ul className="finance-related-bills">{related.map(bill => <li key={bill.invoice_uid}>
        <div className="finance-related-bills__heading">
          <a href={"/finance/invoices/" + encodeURIComponent(bill.invoice_uid)}>{billLabel(bill)}</a>
          {bill.remaining != null && <strong>Outstanding {bill.remaining} {bill.currency_code}</strong>}
        </div>
        <div>{normalizeDisplayName(bill.party_name) ?? "Supplier unavailable"}
          {bill.document_date && <> · {bill.document_date}</>} · {bill.state === "draft"
            ? "Draft, posting required" : bill.state === "posted" ? "Posted" : "Not eligible"}</div>
        {bill.remaining != null && (movement.currency_code !== bill.currency_code ||
          amountUnits(bill.remaining) !== amountUnits(movement.signed_amount.slice(1))) &&
          <div>The outstanding balance differs from the debit.</div>}
        {bill.reason === "amount_only" && <div>Only the amount matches. Confirm the legal supplier and reference.</div>}
        {bill.reason === "supplier_mismatch" && <div>The bill and the bank movement have different suppliers.</div>}
      </li>)}</ul>
    </div>}
    {payment && <div>
      <a href={"/finance/payments/" + encodeURIComponent(payment.uid)}>View recorded payment</a>
      {payment.remaining != null && <> · Unallocated {payment.remaining} {payment.currency_code}</>}
      <ul>{payment.allocations?.map(allocation => <li key={allocation.uid}>
        <a href={"/finance/invoices/" + encodeURIComponent(allocation.invoice_uid)}>
          {normalizeDisplayName(allocation.invoice_reference, allocation.invoice_uid) ?? "Open allocated bill"}
        </a> · {allocation.amount} {payment.currency_code} · {allocation.state === "reversed" ? "Reversed" : "Allocated"}
        {bills.has(allocation.invoice_uid) && <span> · Bill outstanding {bills.get(allocation.invoice_uid)?.remaining} {payment.currency_code}</span>}
      </li>)}</ul>
      {payment.allocations_page_info?.hasNextPage && <span>Open the payment for all allocations.</span>}
    </div>}
  </div>;
}

export function SettlementDecision({ api, movement, size, onReload, canManage, disabled, focused, compact, readback, onRecheck, canSettle, children }: {
  api: FinanceApi; movement: SettlementMovement & { bank_account_uid: string }; size: ButtonSize; onReload: () => void;
  children?: ReactNode;
  readback?: MatchReadback; onRecheck?: (expected: MatchReadback) => void; canSettle?: boolean;
  canManage: boolean; disabled: boolean; focused?: boolean; compact?: boolean;
}) {
  const toggle = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(!!focused || !!readback);
  const [data, setData] = useState<Readback>();
  const [revision, refresh] = useState(0);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const { signal } = controller;
    async function read() {
      const decision = await api.request<Decision>({
        path: ROOT + "/bank-movements/" + encodeURIComponent(movement.uid) + "/settlement-decision/", signal,
      });
      if (decision.movement_uid !== movement.uid || decision.movement_version !== movement.version ||
          decision.bank_account_uid !== movement.bank_account_uid ||
          (decision.payment_uid ?? null) !== (movement.payment_uid ?? null)) throw new Error("Movement changed");
      const identity = decision.identity;
      if (identity && (identity.bank_account_uid !== movement.bank_account_uid ||
          identity.operating_company_uid !== decision.operating_company_uid ||
          (identity.observed_party_uid ?? null) !== (movement.party_uid ?? null))) throw new Error("Supplier scope changed");
      const alias = identity?.merchant_alias;
      if (alias && (alias.movement_uid !== movement.uid || alias.movement_version !== movement.version ||
          alias.operating_company_uid !== decision.operating_company_uid || alias.bank_account_uid !== movement.bank_account_uid ||
          (alias.decision === "verified" && alias.canonical_party_uid !== identity?.canonical_party_uid))) {
        throw new Error("Merchant scope changed");
      }
      const payment = decision.payment_uid ? await api.request<FinanceRecord>({
        path: ROOT + "/payments/" + encodeURIComponent(decision.payment_uid) + "/", signal,
      }) : undefined;
      if (payment && (payment.uid !== decision.payment_uid ||
          payment.operating_company_uid !== decision.operating_company_uid ||
          payment.currency_code !== movement.currency_code)) throw new Error("Payment changed");
      const bills = new Map<string, FinanceRecord>();
      if (payment) {
        const ids = new Set(payment.allocations.map(item => item.invoice_uid));
        for (const id of ids) {
          const bill = await api.request<FinanceRecord>({
            path: ROOT + "/invoices/" + encodeURIComponent(id) + "/", signal,
          });
          if (bill.uid !== id || bill.operating_company_uid !== payment.operating_company_uid ||
              bill.currency_code !== payment.currency_code) throw new Error("Allocation changed");
          bills.set(id, bill);
        }
      }
      if (readback?.paymentUid && (payment?.uid !== readback.paymentUid ||
          !payment.allocations.some(item => item.invoice_uid === readback.invoiceUid && item.payment_uid === readback.paymentUid))) {
        throw new Error("The confirmed payment could not be verified");
      }
      let posting: ImportPostingDecision | undefined;
      const candidate = relatedDraft(decision);
      if (!payment && candidate) {
        const check = await api.request<ImportPostingDecision>({
          path: ROOT + "/invoices/" + encodeURIComponent(candidate.invoice_uid) + "/posting-decision/", signal,
        }).catch(() => undefined);
        if (check?.invoice_uid === candidate.invoice_uid && check.operating_company_uid === decision.operating_company_uid &&
            check.version === candidate.version && check.state === "draft" && check.supplier_uid === candidate.party_uid) {
          posting = check;
        }
      }
      if (!signal.aborted) setData({ decision, payment, bills, posting });
    }
    void read().catch(cause => {
      if (signal.aborted) return;
      setError(cause instanceof ApiError && [403, 404].includes(cause.status)
        ? "The matching decision is unavailable for this movement."
        : "The movement or decision could not be verified. Reload the saved movements.");
    });
    return () => controller.abort();
  }, [api, movement, open, revision, readback]);
  const match = open && !error && data && !data.payment && onRecheck ? verifiedMatch(data.decision, movement) : null;
  const compactRefresh = Boolean(compact && focused && match);
  const tools = <div className="posting-actions">
    {!focused && <a href={"/finance/bank-reconciliation?movement_uid=" + encodeURIComponent(movement.uid)}>Open this debit</a>}
    <Button variant="secondary" size="medium" iconOnly={compactRefresh} aria-label="Refresh decision" title="Refresh decision"
      disabled={disabled} onClick={() => {
      if (focused) onReload();
      else { setData(undefined); refresh(value => value + 1); }
    }}>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 5v6h-6m6 0a8 8 0 1 0-1.6 6" />
      </svg>
      {!compactRefresh && "Refresh decision"}
    </Button>
  </div>;
  const alias = data?.decision.identity?.merchant_alias;
  const assignment = data && !data.payment && alias && <AliasReview api={api} alias={alias} disabled={disabled}
    onReload={() => { setData(undefined); refresh(value => value + 1); }} />;
  return <>
    {(!focused || !match) && children}
    {(!focused || !open) && <Button ref={toggle} size={size} variant="secondary" aria-expanded={open} onClick={() => {
      setData(undefined); setError(""); setOpen(!open);
    }}>{open ? "Hide matching details" : movement.payment_uid ? "Payment details" : "Why unmatched?"}</Button>}
    {open && <div className="finance-bank-reconciliation__decision">
      {error ? <div role="alert">{error} <Button variant="secondary" size={size} onClick={onReload}>Reload movements</Button></div>
        : data ? <>
          {readback && !readback.paymentUid && !data.payment &&
            <span role="status">Finance declined the match. Review the refreshed decision before trying again.</span>}
          {match && onRecheck ? <>
            <ManualMatch api={api} movement={movement} match={match} tools={tools}
              disabled={disabled} canSettle={!!canSettle} onClose={() => {
                setOpen(false);
                requestAnimationFrame(() => toggle.current?.focus());
              }} onReload={onRecheck} />
            <details className="finance-review-more">
              <summary>Match details and related bills</summary>
              <DecisionDetails {...data} movement={movement} proposedBill={match.proposal.invoice_uid} />
            </details>
            {assignment && <details className="finance-review-more">
              <summary>Supplier alias</summary>
              {assignment}
            </details>}
          </> : <>
            {tools}
            {!data.payment && onRecheck && data.decision.manual_proposal?.status === "proposed" &&
              <p role="alert">The proposed match could not be verified. Refresh the decision.</p>}
            <DecisionDetails {...data} movement={movement} />
            {assignment}
          </>}
          {!data.payment && data.decision.identity?.basis !== "merchant_alias" && <RecurringSettlement api={api} decision={data.decision}
            movement={movement} canManage={canManage} disabled={disabled}
            onRefresh={() => { setData(undefined); refresh(value => value + 1); }} />}
        </>
          : <p role="status">Checking Finance…</p>}
    </div>}
  </>;
}
