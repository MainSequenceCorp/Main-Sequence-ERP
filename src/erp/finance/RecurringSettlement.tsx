import { useEffect, useRef, useState } from "react";
import { Button, Input, useFieldControlProps } from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationPageStack } from "@dev-mainsequence/command-center-sdk/layout";
import { ResourceActionConfirmationDialog, ResourcePicker, type ResourcePickerOption } from "@dev-mainsequence/command-center-sdk/views";
import { FormField } from "../FormField";
import { normalizeDisplayName } from "../reference-display";
import { ApiError, ROOT, type FinanceApi } from "./api";
import type { Decision } from "./SettlementDecision";
import type { SettlementMovement } from "./VendorSettlement";

type ProofKind = "mandate" | "billing_account";
type Rule = {
  bank_account_uid: string;
  operating_company_uid: string;
  observed_party_uid: string;
  canonical_party_uid?: string | null;
  identity: NonNullable<Decision["identity"]>;
  identity_version?: number | null;
  enabled: boolean;
  can_configure: boolean;
  unassigned_merchant?: boolean;
  version: number;
  proof_kind?: ProofKind;
  max_days?: number;
  accept_source_evidence?: boolean;
  scheme?: string | null;
};

type Props = {
  api: FinanceApi;
  decision: Decision;
  movement: SettlementMovement;
  canManage: boolean;
  disabled: boolean;
  onRefresh: () => void;
};

const policyPath = ROOT + "/recurring-settlement-policy/";
const kinds = { mandate: "Mandate", billing_account: "Billing account" };
const statuses: Record<string, string> = {
  absent: "Missing", missing: "Missing", unavailable: "Unavailable", unsupported: "Unsupported",
  verified: "Verified", accepted: "Received", observed: "Received", recorded: "Received",
  expired: "Expired", conflict: "Conflicting", stale: "Out of date", invalid: "Invalid",
  unverified: "Unverified", pending: "Pending", revoked: "Revoked",
};

function sourceLabel(side: NonNullable<Decision["source_evidence"]>["bank"]) {
  const status = typeof side === "string" ? side : side?.status;
  return status && statuses[status] || "Unconfirmed";
}

function Choice({ label, value, options, change, searchable = false }: {
  label: string; value: string; options: ResourcePickerOption[]; change: (value: string) => void; searchable?: boolean;
}) {
  const control = useFieldControlProps();
  return <ResourcePicker {...control} ariaLabel={label} fullWidth searchable={searchable}
    value={value || null} options={options} onValueChange={change} />;
}

export function RecurringSettlement(props: Props) {
  const { api, decision, onRefresh } = props;
  const { identity, source_evidence: source } = decision;
  const [rule, setRule] = useState<Rule>();
  const [unavailable, setUnavailable] = useState(false);
  const [limited, setLimited] = useState(false);
  const available = !!identity?.observed_party_uid && !decision.unassigned_merchant &&
    !identity.unassigned_merchant && decision.reason !== "unassigned_merchant" &&
    Number.isInteger(decision.policy_version) && Number.isInteger(decision.evidence_version);

  useEffect(() => {
    if (!available || !identity) return;
    const controller = new AbortController();
    const { signal } = controller;
    setRule(undefined);
    setUnavailable(false);
    setLimited(false);
    void api.request<Rule>({
      path: policyPath, signal,
      query: { bank_account_uid: decision.bank_account_uid, observed_party_uid: identity.observed_party_uid },
    }).then(reply => {
      if (signal.aborted) return;
      if (reply.bank_account_uid !== decision.bank_account_uid ||
          reply.operating_company_uid !== decision.operating_company_uid ||
          reply.observed_party_uid !== identity.observed_party_uid || reply.unassigned_merchant ||
          reply.identity?.observed_party_uid !== identity.observed_party_uid ||
          reply.identity?.bank_account_uid !== identity.bank_account_uid ||
          reply.identity?.operating_company_uid !== identity.operating_company_uid ||
          reply.identity?.canonical_party_uid !== identity.canonical_party_uid ||
          reply.identity?.version !== identity.version || reply.identity?.decision !== identity.decision ||
          reply.version !== decision.policy_version) throw new Error("Scope changed");
      setRule(reply);
    }).catch(cause => {
      if (signal.aborted) return;
      if (cause instanceof ApiError && [403, 404].includes(cause.status)) setLimited(true);
      else setUnavailable(true);
    });
    return () => controller.abort();
  }, [api, available, decision, identity]);

  if (!available || !identity || limited) return null;
  return <section className="finance-recurring" aria-label="Recurring matching">
    <ApplicationPageStack>
      <strong>Recurring matching{rule && (rule.enabled ? " · On" : " · Off")}</strong>
      {source && <div>
        {source.verified ? "Finance verified both sources." : "Independent evidence is incomplete."}
        <br/>Bank · {sourceLabel(source.bank)} · Invoice · {source.reason === "no_posted_match" && !source.invoice
          ? "No matching posted bill" : sourceLabel(source.invoice)}
      </div>}
      {unavailable ? <div role="alert">The current rule could not be verified. <Button variant="secondary" onClick={onRefresh}>Check again</Button></div>
        : rule ? <RuleActions {...props} rule={rule} identity={identity} />
          : <span role="status">Checking the merchant rule…</span>}
    </ApplicationPageStack>
  </section>;
}

type Action = "enable" | "disable" | "exclude" | "approve";

function decimal(value: string) {
  return value.includes(".") ? value.replace(/0+$/, "").replace(/\.$/, "") : value;
}

function RuleActions({ api, rule, decision, identity, movement, canManage, disabled, onRefresh }:
  Props & { rule: Rule; identity: NonNullable<Decision["identity"]> }) {
  const [action, edit] = useState<Action>();
  const [days, setDays] = useState(rule.max_days?.toString() ?? "");
  const [kind, setKind] = useState<string>(rule.proof_kind ?? "");
  const [automatic, setAutomatic] = useState(rule.accept_source_evidence === true);
  const [scheme, setScheme] = useState(rule.scheme ?? "");
  const [reason, setReason] = useState("");
  const [reference, setReference] = useState("");
  const [invoice, select] = useState("");
  const [bankRef, setBankRef] = useState("");
  const [billRef, setBillRef] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [pending, setPending] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [error, setError] = useState("");
  const active = useRef(false);

  const company = normalizeDisplayName(identity.operating_company_display_name, decision.operating_company_uid);
  const account = /[•⋯*…]/.test(decision.bank_account_display_name ?? "")
    ? normalizeDisplayName(decision.bank_account_display_name, decision.bank_account_uid) : null;
  const merchant = normalizeDisplayName(identity.observed_party_display_name, identity.observed_party_uid);
  const supplier = normalizeDisplayName(identity.canonical_party_display_name, identity.canonical_party_uid ?? undefined);
  const verified = !!supplier && !!identity.canonical_party_uid && identity.decision === "verified";
  const writable = canManage && decision.can_configure && rule.can_configure && !!company && !!account && !!merchant;
  const locked = pending || disabled || blocked;
  const supportsSources = typeof rule.accept_source_evidence === "boolean";
  const current = verified && rule.canonical_party_uid === identity.canonical_party_uid &&
    (rule.identity_version == null || rule.identity_version === identity.version);
  const candidates = decision.candidate_bills.flatMap(bill => {
    const label = normalizeDisplayName(bill.reference, bill.invoice_uid);
    if (!label || bill.state !== "posted" || bill.party_uid !== identity.canonical_party_uid ||
        bill.currency_code !== movement.currency_code || !bill.remaining ||
        decimal(bill.remaining) !== decimal(movement.signed_amount.slice(1))) return [];
    return [{ value: bill.invoice_uid, label, version: bill.version,
      subtitle: [supplier, bill.remaining, bill.currency_code].join(" · ") }];
  });
  const selected = candidates.find(bill => bill.value === invoice);
  const canApprove = rule.enabled && current && !!rule.proof_kind && candidates.length > 0 &&
    decision.reference_status === "missing" && (decision.excluded || decision.reason === "corroboration_required");
  const updatingRule = action === "enable" || action === "disable";
  const validRule = verified && (kind === "mandate" || kind === "billing_account") &&
    /^([1-9]|[1-8][0-9]|90)$/.test(days) && !!reference.trim() &&
    (!automatic || (supportsSources && /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(scheme.trim())));
  const matches = !!bankRef.trim() && bankRef.trim() === billRef.trim();
  const ready = writable && !locked && (updatingRule ? !!reason.trim() &&
    (action === "disable" ? rule.enabled : validRule)
    : !!reference.trim() && (action === "approve" ? canApprove && !!selected && matches :
      action === "exclude" && !decision.excluded));
  const scope = [company, account ?? "Masked account unavailable", merchant].filter(Boolean).join(" · ");
  const verb = action === "disable" ? "Turn off recurring matching" :
    action === "enable" ? rule.enabled ? "Replace recurring rule" : "Enable recurring matching" :
    action === "approve" ? decision.excluded ? "Lift hold and confirm evidence" : "Confirm evidence" : "Exclude this debit";

  function cancel() {
    edit(undefined); setConfirm(false); setError(""); setReference(""); setReason("");
    select(""); setBankRef(""); setBillRef(""); setDays(rule.max_days?.toString() ?? "");
    setKind(rule.proof_kind ?? ""); setScheme(rule.scheme ?? ""); setAutomatic(rule.accept_source_evidence === true);
  }

  async function submit() {
    if (active.current || !ready || !confirm || !action) return;
    active.current = true;
    setPending(true);
    setError("");
    try {
      const request_uid = crypto.randomUUID();
      if (updatingRule) {
        await api.request({
          method: "PUT", path: policyPath,
          body: { request_uid, expected_version: rule.version, bank_account_uid: rule.bank_account_uid,
            observed_party_uid: rule.observed_party_uid, enabled: action === "enable", reason: reason.trim(),
            ...(action === "enable" && { canonical_party_uid: identity.canonical_party_uid,
              proof_kind: kind, max_days: Number(days), evidence_reference: reference.trim(),
              ...(supportsSources && { accept_source_evidence: automatic,
                ...(automatic && { scheme: scheme.trim() }) }) }) },
        });
      } else {
        await api.request({
          method: "PUT", path: ROOT + "/bank-movements/" + encodeURIComponent(movement.uid) + "/settlement-evidence/",
          body: { request_uid, expected_version: decision.evidence_version,
            expected_movement_version: movement.version, expected_policy_version: rule.version,
            excluded: action === "exclude", evidence_reference: reference.trim(),
            ...(action === "approve" && { invoice_uid: selected?.value, expected_invoice_version: selected?.version,
              proof_kind: rule.proof_kind, bank_reference: bankRef.trim(), bill_reference: billRef.trim() }) },
        });
      }
      onRefresh();
    } catch (cause) {
      const uncertain = !(cause instanceof ApiError) || cause.status >= 500 || [401, 403, 404, 408, 409].includes(cause.status);
      setBlocked(uncertain);
      setError(uncertain ? "Reload the decision and check the saved rule or evidence before retrying." :
        "Finance rejected the change. Check the supplier, authorization and evidence.");
    } finally {
      active.current = false;
      setConfirm(false);
      setPending(false);
    }
  }

  const description = updatingRule
    ? action === "disable"
      ? "Turn off matching without a trusted reference for " + scope + "? Existing payments stay unchanged."
      : "Apply to " + scope + " for " + supplier + " within " + days + " days using " +
        (kind === "billing_account" ? "a billing account" : "a mandate") +
        (automatic ? " from both sources under " + scheme.trim() : " with separately approved evidence") +
        "? This rule affects all qualifying charges in this scope."
    : (action === "approve" ? verb + " for " + selected?.label + " and " : "Exclude ") +
      movement.booking_date + " · " + movement.signed_amount + " " + movement.currency_code + " · " + scope +
      (action === "approve" ? "? Finance may settle this debit on the next authorized check." :
        " from automatic matching? Other movements remain unchanged.");

  return <>
    <span>{scope}</span>
    {rule.enabled && <>
      <span>{rule.proof_kind ? kinds[rule.proof_kind] : "Proof type unavailable"} · {rule.max_days} days
        {rule.accept_source_evidence ? " · Independent source evidence · " + rule.scheme : " · Operator-approved evidence"}</span>
      {!current && <strong>Check the supplier assignment before relying on this rule.</strong>}
    </>}
    {!verified && <span>Verify this merchant’s supplier in Business Directory before enabling recurring matching.</span>}
    {!rule.enabled && <span>Automatic bank checks alone cannot match a debit without a trusted reference.</span>}
    {decision.evidence_version > 0 && <span>{decision.excluded
      ? "This debit is on hold for manual review." : "Finance has a saved evidence decision for this debit."}</span>}
    {blocked && <Button variant="secondary" onClick={onRefresh}>Reload rule and decision</Button>}
    {error && <span role="alert">{error}</span>}
    {writable && !action && !blocked && <div className="posting-actions">
      <Button variant="secondary" disabled={locked || !verified} onClick={() => edit("enable")}>
        {rule.enabled ? "Change recurring rule" : "Set up recurring matching"}
      </Button>
      {rule.enabled && <Button variant="secondary" disabled={locked} onClick={() => edit("disable")}>Turn off recurring matching</Button>}
      {canApprove && <Button variant="secondary" disabled={locked} onClick={() => edit("approve")}>
        {decision.excluded ? "Review evidence to lift hold" : "Review payment evidence"}
      </Button>}
      {!decision.excluded && <Button variant="secondary" disabled={locked} onClick={() => edit("exclude")}>
        Exclude this debit
      </Button>}
    </div>}
    {writable && action && !blocked && <form onSubmit={event => {
      event.preventDefault();
      if (ready) setConfirm(true);
    }}>
      <ApplicationPageStack>
        <strong>{verb}</strong>
        {action === "enable" && <>
          <span>Applies to qualifying charges from {supplier} on this account. Posting a bill is a separate decision.</span>
          <FormField required label="Proof type" disabled={locked}
            help="Choose the identifier independently documented on the invoice and bank transaction.">
            <Choice label="Proof type" value={kind} change={setKind}
              options={Object.entries(kinds).map(([value, label]) => ({ value, label }))} />
          </FormField>
          <FormField required label="Maximum days" disabled={locked}
            help="Allow 1 to 90 days between the bill date and the booking date.">
            <Input required type="number" min={1} max={90} step={1} value={days}
              placeholder="e.g. 7" onChange={event => setDays(event.target.value)} />
          </FormField>
          {supportsSources && <FormField required label="Evidence source" disabled={locked}
            help="Automatic matching requires independently verified evidence on both sides. Otherwise approve evidence separately for each debit.">
            <Choice label="Evidence source" value={automatic ? "sources" : "operator"}
              change={value => setAutomatic(value === "sources")} options={[
                { value: "operator", label: "Operator approval for each debit" },
                { value: "sources", label: "Verified bank and invoice evidence" },
              ]} />
          </FormField>}
          {automatic && supportsSources && <FormField required label="Identifier scheme" disabled={locked}
            help="Enter the exact shared scheme from the approved sources, including capitalization. Use letters, digits, periods, underscores or hyphens.">
            <Input required value={scheme} maxLength={64} placeholder="e.g. SEPA"
              onChange={event => setScheme(event.target.value)} />
          </FormField>}
        </>}
        {updatingRule && <FormField required label="Reason for change" disabled={locked}
          help="Explain why this account and merchant should use the new rule. Omit private banking details.">
          <Input required maxLength={255} placeholder="e.g. Subscription agreement renewed" value={reason}
            onChange={event => setReason(event.target.value)} />
        </FormField>}
        {action === "approve" && <>
          <FormField required label="Posted bill" disabled={locked}
            help="Choose the verified supplier’s posted bill with the same currency and full outstanding amount.">
            <Choice label="Posted bill" value={invoice} searchable options={candidates} change={select} />
          </FormField>
          <FormField required label="Bank reference" disabled={locked}
            help="Enter the mandate or billing account from the independent bank evidence.">
            <Input required autoComplete="off" maxLength={255} placeholder="e.g. AC-71290"
              value={bankRef} onChange={event => setBankRef(event.target.value)} />
          </FormField>
          <FormField required label="Bill reference" disabled={locked}
            error={bankRef.trim() && billRef.trim() && !matches ? "The references must match." : undefined}
            help="Read the identifier separately from the original bill. A similar merchant name is insufficient.">
            <Input required autoComplete="off" maxLength={255} placeholder="e.g. AC-71290"
              value={billRef} onChange={event => setBillRef(event.target.value)} />
          </FormField>
        </>}
        {action !== "disable" && <FormField required label="Evidence reference" disabled={locked}
          help={action === "exclude" ? "Cite the reason or review record for holding this debit. No payment will be created." :
            "Cite the approval or agreement supporting the change. Omit account numbers and raw payment identifiers."}>
          <Input required maxLength={255} placeholder="e.g. FIN-824" autoComplete="off" value={reference}
            onChange={event => setReference(event.target.value)} />
        </FormField>}
        <div className="posting-actions">
          <Button variant="secondary" type="submit" disabled={!ready}>Review change</Button>
          <Button variant="secondary" type="button" disabled={pending} onClick={cancel}>Cancel</Button>
        </div>
      </ApplicationPageStack>
    </form>}
    <ResourceActionConfirmationDialog open={confirm} title={verb} actionLabel={verb}
      description={description} confirmButtonLabel={verb} confirmDisabled={!ready}
      confirmationValue="" onConfirmationValueChange={() => {}} pending={pending}
      onClose={() => { if (!pending) setConfirm(false); }} onConfirm={() => void submit()} />
  </>;
}
