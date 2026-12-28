import { useId, useRef, useState, type ReactNode } from "react";
import { Button } from "@dev-mainsequence/command-center-sdk/controls";
import { ReadOnlyField } from "../FormField";
import { SupplierLink } from "./SupplierLink";
import { normalizeDisplayName } from "../reference-display";
import { ApiError, ROOT, type FinanceApi } from "./api";
import type { Decision } from "./SettlementDecision";
import { amountUnits, type SettlementCommand, type SettlementMovement, type VendorSettlementResult } from "./VendorSettlement";

type Proposed = {
  status: "proposed";
  reason: string;
  can_confirm: boolean;
  proposal_fingerprint: string;
  movement_uid: string;
  movement_version: number;
  booking_date: string;
  booking_label: string;
  party_uid: string;
  party_display_name: string;
  invoice_uid: string;
  invoice_version: number;
  invoice_reference: string;
  document_date: string;
  amount: string;
  currency_code: string;
  alias_uid?: string | null;
  alias_version?: number | null;
  payment_choice: SettlementCommand["payment_choice"];
  allocations: SettlementCommand["allocations"];
};

export type ManualProposal = Proposed | {
  status: "draft";
  reason: string;
  invoice_uid: string;
  invoice_version: number;
} | {
  status: "blocked" | "automatic" | "confirmed";
  reason: string;
};

function matchesDebit(p: Proposed, decision: Decision, movement: SettlementMovement) {
  const identity = decision.identity;
  const alias = identity?.merchant_alias;
  const allocation = p.allocations?.[0];
  const amount = amountUnits(p.amount);
  const choice = p.payment_choice;
  if (p.reason !== "payment_proof_missing" || decision.excluded || decision.eligible || decision.payment_uid || movement.payment_uid ||
      identity?.decision !== "verified" || !p.party_uid || identity.canonical_party_uid !== p.party_uid ||
      p.movement_uid !== movement.uid || p.movement_version !== movement.version ||
      p.booking_date !== movement.booking_date || p.currency_code !== movement.currency_code ||
      !movement.signed_amount.startsWith("-") || amount === null || amount <= 0n ||
      amount !== amountUnits(movement.signed_amount.slice(1)) || !p.invoice_uid || !p.invoice_version ||
      !p.proposal_fingerprint || !p.document_date || !allocation || p.allocations.length !== 1 ||
      allocation.invoice_uid !== p.invoice_uid || allocation.expected_version !== p.invoice_version ||
      amountUnits(allocation.amount) !== amount) return false;
  if (choice?.mode !== "create" && !(choice?.mode === "use_existing" &&
      choice.payment_uid && choice.expected_payment_version > 0)) return false;
  if (identity.basis === "merchant_alias" || p.alias_uid || p.alias_version != null) {
    return alias?.decision === "verified" && !!p.alias_uid && p.alias_uid === alias.alias_uid &&
      p.alias_version === alias.version && alias.canonical_party_uid === p.party_uid;
  }
  return true;
}

export type MatchReadback = { movementUid: string; paymentUid?: string; invoiceUid?: string };
type Command = SettlementCommand & { proposal_fingerprint: string };

export function verifiedMatch(decision: Decision, movement: SettlementMovement) {
  const p = decision.manual_proposal;
  if (p?.status !== "proposed") return null;
  const alias = decision.identity?.merchant_alias;
  const merchant = normalizeDisplayName(alias?.descriptor ?? p.booking_label);
  const company = normalizeDisplayName(alias?.operating_company_display_name ?? decision.identity?.operating_company_display_name);
  const account = normalizeDisplayName(alias?.bank_account_display_name ?? decision.bank_account_display_name);
  const supplier = normalizeDisplayName(p.party_display_name, p.party_uid);
  const candidate = decision.candidate_bills.find(bill => bill.invoice_uid === p.invoice_uid);
  const invoiceNumber = normalizeDisplayName(candidate?.supplier_reference, p.invoice_uid);
  const reference = invoiceNumber ?? normalizeDisplayName(p.invoice_reference, p.invoice_uid);
  if (!merchant || !supplier || !company || !account || !reference || !matchesDebit(p, decision, movement) ||
      (candidate && (candidate.version !== p.invoice_version || candidate.state !== "posted" ||
        candidate.currency_code !== p.currency_code || amountUnits(candidate.remaining) !== amountUnits(p.amount)))) {
    return null;
  }
  return { proposal: p, merchant, company, account, supplier, reference, invoiceNumber, missingReference: decision.reference_status === "missing" };
}

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
});

function MatchDate({ date }: { date: string }) {
  const parsed = Date.parse(date);
  return <time dateTime={date}>{Number.isFinite(parsed) ? dateFormat.format(parsed) : date}</time>;
}

export function ManualMatch({ api, movement, match, tools, canSettle, disabled, onClose, onReload }: {
  api: FinanceApi; movement: SettlementMovement; match: NonNullable<ReturnType<typeof verifiedMatch>>; tools: ReactNode;
  canSettle: boolean; disabled: boolean; onClose: () => void; onReload: (expected: MatchReadback) => void;
}) {
  const [pending, setPending] = useState(false);
  const [uncertain, setUncertain] = useState<Command>();
  const [error, setError] = useState("");
  const submitting = useRef(false);
  const explanationId = useId();
  const { proposal: p, company, account, merchant, supplier, reference } = match;
  const allowed = canSettle && p.can_confirm === true;
  const amount = p.amount + " " + p.currency_code;
  const base = ROOT + "/bank-movements/" + encodeURIComponent(movement.uid) + "/reconciliation/";

  async function submit(proposal: Proposed, checkOnly = false) {
    if (submitting.current || disabled || !allowed || (checkOnly && !uncertain)) return;
    const command: Command = uncertain ?? {
      request_uid: crypto.randomUUID(), expected_movement_version: proposal.movement_version,
      proposal_fingerprint: proposal.proposal_fingerprint, party_uid: proposal.party_uid,
      payment_choice: proposal.payment_choice, allocations: proposal.allocations,
      ...(proposal.alias_uid && proposal.alias_version != null
        ? { alias_uid: proposal.alias_uid, expected_alias_version: proposal.alias_version } : {}),
    };
    submitting.current = true;
    setPending(true);
    setError("");
    const lookup = () => api.request<VendorSettlementResult>({
      path: ROOT + "/intake/operations/" + command.request_uid + "/",
    });
    try {
      let result: VendorSettlementResult | undefined;
      if (uncertain) {
        try { result = await lookup(); }
        catch (cause) {
          if (checkOnly || !(cause instanceof ApiError && cause.status === 404)) throw cause;
        }
      }
      if (!result && !checkOnly) {
        try {
          result = await api.request<VendorSettlementResult>({
            path: base + "vendor-settlement/", method: "POST", body: command,
          });
        } catch (cause) {
          if (cause instanceof ApiError && cause.status < 500 && cause.status !== 408) {
            onReload({ movementUid: movement.uid });
            return;
          }
          result = await lookup();
        }
      }
      if (result?.movement_uid !== movement.uid || !result.payment_uid) throw new Error("Result unavailable");
      onReload({ movementUid: movement.uid, paymentUid: result.payment_uid, invoiceUid: proposal.invoice_uid });
    } catch {
      setUncertain(command);
      setError("Finance has not confirmed the result. Check the saved settlement before retrying this same request.");
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  return <section aria-label="Proposed match" className="finance-match">
    <header className="finance-match__header">
      <div>
        <h2>Proposed match</h2>
        <div className="finance-match__scope">{company} <span>{account}</span></div>
      </div>
      {tools}
    </header>
    <div className="finance-match__comparison">
      <section aria-label="Bank debit">
        <h3>
          <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 9h18L12 3 3 9Zm0 12h18M5 18h14M6 12v4m6-4v4m6-4v4" /></svg>
          Bank debit
        </h3>
        <div className="finance-match__amount">−{amount}</div>
        <div className="finance-match__facts">
          <ReadOnlyField label="Merchant" value={merchant} help="The merchant name shown on the bank charge." />
          <ReadOnlyField label="Booked" value={<MatchDate date={p.booking_date} />}
            help="The date the bank recorded the charge." />
        </div>
      </section>
      <section aria-label="Posted bill">
        <h3>
          <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 3h14v18l-3.5-2-3.5 2-3.5-2L5 21V3Zm4 5h6m-6 4h6" /></svg>
          Posted bill <a href={"/finance/invoices/" + encodeURIComponent(p.invoice_uid)}>{reference}</a>
        </h3>
        <div className="finance-match__amount">{amount} <span>outstanding</span></div>
        <div className="finance-match__facts">
          <ReadOnlyField label="Verified supplier" value={<SupplierLink uid={p.party_uid} name={supplier} />}
            help="The supplier linked to this merchant. You still need to check which bill the charge paid." />
          <ReadOnlyField label="Issued" value={<MatchDate date={p.document_date} />}
            help="The date the supplier issued this bill." />
        </div>
      </section>
    </div>
    <div className="finance-match__review">
      <div id={explanationId}>
        <p><strong>Did this charge pay {match.invoiceNumber ? `invoice ${match.invoiceNumber}` : "this bill"}?</strong></p>
        <p>The supplier and amount match, but {match.missingReference
          ? "the bank details don’t say which invoice was paid."
          : "those details alone don’t tell you which invoice was paid."}{" "}
          Check the supplier’s receipt or billing history.</p>
        <p>Confirming {p.payment_choice.mode === "create"
          ? `records the ${amount} payment for this bill only.`
          : `applies the existing ${amount} payment to this bill only.`} No money will be sent.</p>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="posting-actions">
        {allowed ? <>
          {uncertain && <Button variant="secondary" size="large" disabled={disabled || pending}
            onClick={() => void submit(p, true)}>Check saved settlement</Button>}
          <Button size="large" variant="primary" aria-describedby={explanationId} pending={pending} disabled={disabled || pending}
            onClick={() => void submit(p)}>{uncertain ? "Retry same settlement" : "Confirm match"}</Button>
        </> : <span>Confirmation requires posting permission.</span>}
        {!uncertain && <Button variant="secondary" size="large" disabled={pending} onClick={onClose}>Leave unmatched</Button>}
      </div>
    </div>
  </section>;
}
