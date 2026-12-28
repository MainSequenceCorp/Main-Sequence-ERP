import { useEffect, useRef, useState } from "react";
import { Button } from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationCard } from "@dev-mainsequence/command-center-sdk/layout";
import { ResourceActionConfirmationDialog } from "@dev-mainsequence/command-center-sdk/views";
import { documentTitle } from "./DocumentSummary";
import { ReadOnlyField } from "../FormField";
import {
  ApiError, ROOT, inboxSource, type FinanceApi, type FinanceRecord,
  type ImportPostingDecision, type ImportPostingPolicy,
} from "./api";

const postingReasons: Record<string, string> = {
  manual: "This bill requires manual posting.",
  disabled: "Automatic posting is off. You can post this bill manually.",
  posted: "Posted. Payment is tracked separately.",
  already_posted: "This bill has already been posted.",
  approved: "This bill meets the current posting checks.",
  revoked: "The posting authorization was withdrawn. Check the current policy.",
  authority_required: "An operator with posting authority must review this bill.",
  purchasing_review: "Check the purchase order and receipt before posting.",
  draft_changed: "The draft has changed since import. Review the saved terms.",
  source_proof_required: "Check the invoice in the source email before automatic posting.",
  human_correction: "Someone corrected accounting terms. Manual approval is required.",
  incomplete_evidence: "Complete the missing invoice evidence before posting.",
  source_inactive: "The Inbox source is inactive. Check the connection and permissions.",
  source_conflict: "Resolve conflicting source documents before posting.",
  supplier_unverified: "Automatic posting requires a confirmed invoice issuer in Business Directory.",
  supplier_conflict: "The invoice issuer conflicts with the supplier assignment in Business Directory.",
  outside_policy: "The supplier, date, currency or operator is outside the authorized rule.",
  closed_period: "The accounting period is closed. Review the invoice date with Finance.",
  amount_limit: "This bill exceeds the automatic posting limit.",
  tax_review: "The tax rates need manual review.",
  original_changed: "The invoice file changed. Check the replacement before posting.",
  reference_required: "Verify the supplier invoice number before posting.",
  duplicate: "Check for an existing bill with the same supplier reference.",
  terms_changed: "Review changes to the saved financial terms before posting.",
};

function explanation(decision: ImportPostingDecision) {
  if (decision.state === "posted") return postingReasons.posted;
  return postingReasons[decision.reason] ?? (decision.eligible
    ? postingReasons.approved : "Finance requires review before posting this bill.");
}

function matchesBill(decision: ImportPostingDecision, bill: FinanceRecord) {
  return decision.invoice_uid === bill.uid && decision.version === bill.version &&
    decision.state === bill.state && decision.source === inboxSource &&
    decision.operating_company_uid === bill.operating_company_uid &&
    decision.supplier_uid === bill.party_uid && decision.currency_uid === bill.currency_uid;
}

type Props = {
  bill: FinanceRecord;
  disabled: boolean;
  reload: () => void;
};

type PostingCheck = { decision: ImportPostingDecision; policy?: ImportPostingPolicy } | { failed: true };

export function useImportPosting(api: FinanceApi, bill: FinanceRecord | null, canPost: boolean) {
  const [result, setResult] = useState<{ bill: FinanceRecord; check: PostingCheck }>();
  useEffect(() => {
    if (!bill || !(bill.snapshot as { import_posting?: unknown } | undefined)?.import_posting) return;
    const controller = new AbortController();
    const signal = controller.signal;
    async function read(bill: FinanceRecord) {
      const decision = await api.request<ImportPostingDecision>({
        path: ROOT + "/invoices/" + encodeURIComponent(bill.uid) + "/posting-decision/", signal,
      });
      if (!matchesBill(decision, bill)) throw new Error("Bill changed");
      if (signal.aborted) return;
      setResult({ bill, check: { decision } });
      if (canPost && bill.state === "draft" && decision.can_recheck) {
        const policy = await api.importPolicy(bill.operating_company_uid, signal).catch(() => undefined);
        if (!signal.aborted && policy &&
            policy.version === decision.policy_version) setResult({ bill, check: { decision, policy } });
      }
    }
    void read(bill).catch(() => { if (!signal.aborted) setResult({ bill, check: { failed: true } }); });
    return () => controller.abort();
  }, [api, bill, canPost]);
  return result?.bill === bill ? result.check : undefined;
}

export function ImportInformation({ check }: { check: PostingCheck }) {
  if ("failed" in check || check.decision.source !== inboxSource) return null;
  return <details className="finance-import">
    <summary>Import information</summary>
    <ReadOnlyField label="Imported from" value="Google Workspace"
      help="The service that supplied this bill to Finance." />
  </details>;
}

export function ImportPosting({ bill, check, ...actions }: Props & { check: PostingCheck }) {
  if ("failed" in check) return <ApplicationCard>
    <p role="status">Could not load the invoice checks.</p>
    <Button variant="secondary" disabled={actions.disabled} onClick={actions.reload}>Reload bill</Button>
  </ApplicationCard>;
  const { decision } = check;
  const manual = decision.reason === "manual" || decision.reason === "disabled";
  const showReason = bill.state === "draft" && !manual && !decision.eligible;
  const conflict = decision.supplier?.decision === "conflict" && decision.supplier.source === "finance.mail-import" &&
    decision.supplier.operating_company_uid === bill.operating_company_uid;
  const needsProof = bill.state === "draft" && decision.evidence_status === "source_proof_required";
  if (!showReason && !conflict && !needsProof) return null;
  return <ApplicationCard>
    {showReason && <p role="status">{explanation(decision)}</p>}
    {conflict && !(showReason && decision.reason === "supplier_conflict") &&
      <p role="status">{postingReasons.supplier_conflict}</p>}
    {needsProof && !(showReason && decision.reason === "source_proof_required") &&
      <p role="status">{postingReasons.source_proof_required}</p>}
  </ApplicationCard>;
}

type RecheckProps = Props & {
  api: FinanceApi;
  policy: ImportPostingPolicy;
  onBusy: (busy: boolean) => void;
  onResult: (message: string) => void;
  onError: (message: string, mustReload: boolean) => void;
};

export function Recheck({ api, bill, disabled, policy, reload, onBusy, onResult, onError }: RecheckProps) {
  const [pending, setPending] = useState(false);
  const [preview, setPreview] = useState<ImportPostingDecision>();
  const active = useRef(false);
  const locked = pending || disabled;
  const canExecute = policy.enabled && policy.source_active !== false && preview?.eligible === true &&
    matchesBill(preview, bill) && preview.policy_version === policy.version;
  async function submit(execute: boolean) {
    if (active.current || locked || bill.state !== "draft" || (execute && !canExecute)) return;
    active.current = true;
    setPending(true);
    onBusy(true);
    onResult("");
    try {
      const reply = await api.request<ImportPostingDecision>({
        path: ROOT + "/invoices/" + encodeURIComponent(bill.uid) + "/posting-recheck/",
        method: "POST",
        body: { expected_version: bill.version, expected_policy_version: policy.version,
          request_uid: crypto.randomUUID(), execute },
      });
      if (execute) { setPreview(undefined); reload(); return; }
      if (!matchesBill(reply, bill) || reply.policy_version !== policy.version) throw new Error("Decision changed");
      if (!policy.enabled && (reply.reason === "manual" || reply.reason === "disabled")) {
        onResult(postingReasons.disabled);
      } else if (policy.source_active === false) {
        onResult(postingReasons.source_inactive);
      } else if (!reply.eligible) {
        onResult(explanation(reply));
      } else if (policy.enabled) {
        setPreview(reply);
      } else {
        throw new Error("Rule changed");
      }
    } catch (cause) {
      const uncertain = !(cause instanceof ApiError) || cause.status >= 500 || [403, 409].includes(cause.status);
      setPreview(undefined);
      onError(uncertain ? "Reload the bill to check its current status before trying again."
        : "Finance could not check this bill against the posting rule.", uncertain);
    } finally {
      active.current = false;
      setPending(false);
      onBusy(false);
    }
  }
  return <>
    <Button variant="secondary" disabled={locked} pending={pending} onClick={() => void submit(false)}>Recheck posting</Button>
    <ResourceActionConfirmationDialog open={canExecute} title="Post this bill under the current rule?"
      actionLabel="Post bill" confirmButtonLabel="Post bill" pending={pending}
      confirmDisabled={locked} confirmationValue="" onConfirmationValueChange={() => {}}
      onClose={() => { if (!pending) setPreview(undefined); }} onConfirm={() => void submit(true)}
      description={`${documentTitle(bill, true)} meets the rule for ${bill.company_name}. Recording ${bill.total} ${bill.currency_code} locks the financial terms. Payment stays separate.`} />
  </>;
}
