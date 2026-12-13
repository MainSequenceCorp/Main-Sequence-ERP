import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Input, useFieldControlProps, type ButtonSize } from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationCard, ApplicationPageStack } from "@dev-mainsequence/command-center-sdk/layout";
import { ResourceActionConfirmationDialog, ResourcePicker, type ResourcePickerOption } from "@dev-mainsequence/command-center-sdk/views";
import { FormField } from "../FormField";
import { normalizeDisplayName } from "../reference-display";
import { ApiError, ROOT, type FinanceApi } from "./api";
import type { MerchantAlias } from "../base/MerchantAlias";
import { Reference } from "./Reference";

export type SettlementMovement = {
  uid: string;
  version: number;
  party_uid: string | null;
  payment_uid: string | null;
  signed_amount: string;
  currency_code: string;
  booking_date: string;
  bank_account_uid: string;
  evidence: { counterparty_fingerprint?: string | null; counterparty_name?: string; remittance_text?: string };
};

type Bill = { invoice_uid: string; version: number; reference: string; supplier_reference?: string | null; remaining: string; currency_code: string };
type Payment = {
  payment_uid: string; version: number; reference: string; external_reference?: string | null;
  document_date: string; total: string; remaining: string; currency_code: string; applied_allocations: unknown[];
};
type Candidates = {
  movement_uid: string; movement_version: number; payment_uid: string | null;
  candidate_parties: { party_uid: string; label: string }[];
  candidate_bills: Bill[]; candidate_payments: Payment[]; next_cursor: string | null;
};

export type VendorSettlementResult = { movement_uid: string; payment_uid: string; unallocated_amount: string };
type Allocation = { invoice_uid: string; expected_version: number; amount: string };
type SettlementCommand = {
  alias_uid?: string; expected_alias_version?: number;
  request_uid: string; expected_movement_version: number; party_uid: string;
  payment_choice: { mode: "create" } | { mode: "use_existing"; payment_uid: string; expected_payment_version: number };
  allocations: Allocation[];
};

const newPayment = "create";

function amountUnits(value: string) {
  if (!/^(?:0|[1-9]\d{0,17})(?:\.\d{1,12})?$/.test(value)) return null;
  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole + fraction.padEnd(12, "0"));
}

function Choice({ label, value, options, onChange }: {
  label: string; value: string; options: ResourcePickerOption[]; onChange: (value: string) => void;
}) {
  const control = useFieldControlProps();
  return <ResourcePicker {...control} ariaLabel={label} fullWidth searchable value={value || null}
    options={options} onValueChange={onChange} />;
}

function retainPage<T>(current: T[], next: T[], identify: (item: T) => string) {
  return Array.from(new Map([...current, ...next].map(item => [identify(item), item])).values());
}

export function VendorSettlement({ api, movement, size, onClose, onReload, onSaved }: {
  api: FinanceApi; movement: SettlementMovement; size: ButtonSize; onClose: () => void;
  onReload: () => void; onSaved: (result: VendorSettlementResult) => void;
}) {
  const checkAlias = !movement.payment_uid && !movement.evidence.counterparty_fingerprint &&
    !movement.evidence.counterparty_name && !!movement.evidence.remittance_text;
  const [checking, setChecking] = useState(checkAlias);
  const [alias, setAlias] = useState<MerchantAlias>();
  const [party, setParty] = useState(checkAlias ? "" : movement.party_uid ?? "");
  const [candidates, setCandidates] = useState<Candidates>();
  const [paymentChoice, selectPayment] = useState(movement.payment_uid ?? newPayment);
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [readRevision, retry] = useState(0);
  const [loading, setLoading] = useState(false);
  const [readingError, setReadingError] = useState("");
  const [confirmation, setConfirmation] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [stale, setStale] = useState(false);
  const [uncertain, setUncertain] = useState<SettlementCommand>();
  const heading = useRef<HTMLHeadingElement>(null);
  const path = `${ROOT}/bank-movements/${encodeURIComponent(movement.uid)}/reconciliation/`;
  const loadCandidates = useCallback((cursor?: string | null, signal?: AbortSignal) => api.request<Candidates>({
    path: path + "vendor-candidates/", method: "POST", signal,
    body: { expected_movement_version: movement.version, party_uid: party, ...(cursor ? { cursor } : {}) },
  }), [api, movement.version, party, path]);

  useEffect(() => { heading.current?.focus(); }, []);
  useEffect(() => {
    if (!checkAlias) return;
    const controller = new AbortController();
    const { signal } = controller;
    void api.request<MerchantAlias | null>({
      path: ROOT + "/bank-movements/" + encodeURIComponent(movement.uid) + "/merchant-alias/", signal,
    }).then(reply => {
      if (signal.aborted) return;
      if (!reply) setParty(movement.party_uid ?? "");
      else if (reply.movement_uid === movement.uid && reply.movement_version === movement.version &&
          reply.bank_account_uid === movement.bank_account_uid && reply.decision === "verified" &&
          reply.canonical_party_uid && normalizeDisplayName(reply.canonical_party_display_name)) {
        setAlias(reply);
        setParty(reply.canonical_party_uid);
      }
    }).catch(cause => {
      if (signal.aborted) return;
      if (cause instanceof ApiError && cause.status === 404) setParty(movement.party_uid ?? "");
      else setReadingError("Merchant alias unavailable. Check the supplier before selecting a vendor.");
    }).finally(() => { if (!signal.aborted) setChecking(false); });
    return () => controller.abort();
  }, [api, checkAlias, movement]);
  useEffect(() => {
    if (!party) return;
    const controller = new AbortController();
    setLoading(true);
    setReadingError("");
    void loadCandidates(null, controller.signal).then(result => {
      if (controller.signal.aborted) return;
      setCandidates(result);
      selectPayment(result.payment_uid ?? newPayment);
    }).catch(cause => {
      if (controller.signal.aborted) return;
      setReadingError(cause instanceof Error ? cause.message : "Couldn’t load vendor payment candidates.");
      if (cause instanceof ApiError && cause.status === 409) setStale(true);
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [loadCandidates, party, readRevision]);

  async function loadMore() {
    if (!candidates?.next_cursor) return;
    setLoading(true);
    setReadingError("");
    try {
      const next = await loadCandidates(candidates.next_cursor);
      setCandidates({ ...next,
        candidate_bills: retainPage(candidates.candidate_bills, next.candidate_bills, item => item.invoice_uid),
        candidate_payments: retainPage(candidates.candidate_payments, next.candidate_payments, item => item.payment_uid),
      });
    } catch (cause) {
      setReadingError(cause instanceof Error ? cause.message : "Couldn’t load more vendor records.");
      if (cause instanceof ApiError && cause.status === 409) setStale(true);
    } finally { setLoading(false); }
  }

  const payments = candidates?.candidate_payments ?? [];
  const bills = candidates?.candidate_bills ?? [];
  const linkedPayment = candidates?.payment_uid ?? movement.payment_uid;
  const payment = payments.find(item => item.payment_uid === (linkedPayment ?? paymentChoice));
  const canCreate = !linkedPayment && paymentChoice === newPayment;
  const capacity = amountUnits(payment?.remaining ?? movement.signed_amount.slice(1));
  const billInputs = bills.map(bill => {
    const amount = (amounts[bill.invoice_uid] ?? "").trim();
    const units = amountUnits(amount);
    const remaining = amountUnits(bill.remaining);
    const error = !amount ? undefined : units === null || units === 0n ? "Enter a positive amount."
      : remaining !== null && units > remaining ? "This exceeds the outstanding bill balance." : undefined;
    return { bill, amount, units, error };
  });
  const entered = billInputs.filter(item => item.amount);
  const allocations = entered.map(({ bill, amount }) => ({ invoice_uid: bill.invoice_uid, expected_version: bill.version, amount }));
  const total = entered.reduce((sum, item) => sum + (item.units ?? 0n), 0n);
  const balanceError = capacity !== null && total > capacity ? "The allocations exceed the available payment amount." : undefined;
  const canLinkWithoutAllocations = !linkedPayment && (payment?.applied_allocations.length ?? 0) > 0;
  const hasPaymentDecision = canCreate ? allocations.length > 0 : Boolean(payment && (allocations.length || canLinkWithoutAllocations));
  const eligible = Boolean(candidates && party && hasPaymentDecision && !loading && !stale && !balanceError
    && !entered.some(item => item.error) && allocations.length <= 25);
  const locked = checking || loading || saving || stale || Boolean(uncertain);
  const paymentOptions = [...(!linkedPayment ? [{ value: newPayment, label: "Record a new vendor payment" }] : []),
    ...payments.map(item => ({
      value: item.payment_uid,
      label: normalizeDisplayName(item.reference, item.payment_uid) ?? normalizeDisplayName(item.external_reference, item.payment_uid) ?? `Vendor payment from ${item.document_date}`,
      subtitle: `${item.total} ${item.currency_code} · Unallocated ${item.remaining} ${item.currency_code}`,
    })),
  ];

  const readAttempt = (command: SettlementCommand) => api.request<VendorSettlementResult>({
    path: `${ROOT}/intake/operations/${encodeURIComponent(command.request_uid)}/`,
  });

  async function confirm() {
    if (!uncertain && (!eligible || !candidates)) return;
    const command: SettlementCommand = uncertain ?? {
      request_uid: crypto.randomUUID(), expected_movement_version: candidates!.movement_version, party_uid: party,
      payment_choice: payment ? { mode: "use_existing", payment_uid: payment.payment_uid, expected_payment_version: payment.version } : { mode: "create" },
      ...(alias && { alias_uid: alias.alias_uid, expected_alias_version: alias.version }),
      allocations,
    };
    setSaving(true);
    setError("");
    try {
      const result = await api.request<VendorSettlementResult>({ path: path + "vendor-settlement/", method: "POST", body: command });
      onSaved(result);
    } catch (cause) {
      if (cause instanceof ApiError && cause.status < 500) {
        setUncertain(undefined);
        setError(cause.message);
        if (cause.status === 409) setStale(true);
      } else {
        try { onSaved(await readAttempt(command)); }
        catch {
          setUncertain(command);
          setError("Finance did not confirm the result. Check the saved settlement or retry the same request.");
        }
      }
    } finally { setSaving(false); }
  }

  async function checkAttempt() {
    if (!uncertain) return;
    setSaving(true);
    setError("");
    try { onSaved(await readAttempt(uncertain)); }
    catch (cause) {
      setError(cause instanceof ApiError && cause.status === 404 ? "Finance has no saved result for this request yet."
        : "Couldn’t check the settlement result. Retry the same request.");
    } finally { setSaving(false); }
  }

  return <ApplicationCard header={<h2 ref={heading} tabIndex={-1}>Reconcile vendor payment</h2>}>
    <ApplicationPageStack>
      <p>{movement.booking_date} · {movement.signed_amount} {movement.currency_code}
        {movement.evidence.counterparty_name ? ` · ${movement.evidence.counterparty_name}` : ""}</p>
      {movement.evidence.remittance_text && <p>{movement.evidence.remittance_text}</p>}
      {checking && <span role="status">Checking merchant alias…</span>}
      {alias && <span>Confirmed merchant · {alias.descriptor}</span>}
      <FormField label="Vendor" required disabled={locked || Boolean(movement.payment_uid && movement.party_uid)}
        help="Choose the vendor that received this bank payment.">
        <Reference api={api} resource="parties" label="Vendor" value={party}
          selectedLabel={alias?.canonical_party_display_name ?? candidates?.candidate_parties.find(item => item.party_uid === party)?.label}
          onChange={value => {
            setAlias(undefined);
            setParty(value);
            setAmounts({});
            setCandidates(undefined);
            setReadingError("");
            setLoading(Boolean(value));
          }} />
      </FormField>
      {loading && <p role="status">Loading eligible bills and payments…</p>}
      {readingError && <p role="alert">{readingError}</p>}
      {readingError && party && !candidates && !stale && <Button size={size} onClick={() => retry(value => value + 1)}>Retry candidates</Button>}
      {stale && <Button size={size} onClick={onReload}>Reload saved movements</Button>}
      {candidates && <>
        <FormField label="Vendor payment" required disabled={locked || Boolean(linkedPayment)}
          help="Link a compatible posted payment or record the payment already made for this debit.">
          <Choice label="Vendor payment" value={linkedPayment ?? paymentChoice} options={paymentOptions} onChange={selectPayment} />
        </FormField>
        {!bills.length && <p>No eligible posted vendor bills with an outstanding balance were found.</p>}
        {billInputs.map(({ bill, amount, error: amountError }) => {
          const label = normalizeDisplayName(bill.supplier_reference, bill.invoice_uid) ?? normalizeDisplayName(bill.reference, bill.invoice_uid);
          if (!label) return null;
          return <FormField key={bill.invoice_uid} label={`Allocate to ${label}`} disabled={locked} error={amountError}
            help={`${bill.remaining} ${bill.currency_code} is outstanding. Leave blank to skip this bill.`}>
            <Input inputMode="decimal" placeholder="e.g. 24.00" value={amounts[bill.invoice_uid] ?? amount}
              onChange={event => setAmounts(current => ({ ...current, [bill.invoice_uid]: event.target.value }))} />
          </FormField>;
        })}
        {balanceError && <p role="alert">{balanceError}</p>}
        {allocations.length > 25 && <p role="alert">Allocate to up to 25 bills per settlement.</p>}
        {candidates.next_cursor && <Button size={size} disabled={locked} onClick={() => void loadMore()}>More bills and payments</Button>}
        <Button size={size} variant="primary" disabled={!eligible && !uncertain || saving}
          onClick={() => setConfirmation(true)}>{uncertain ? "Check or retry settlement" : "Review settlement"}</Button>
      </>}
      <Button size={size} variant="ghost" disabled={saving} onClick={onClose}>Close vendor review</Button>
    </ApplicationPageStack>
    <ResourceActionConfirmationDialog open={confirmation} title="Confirm vendor settlement" actionLabel="Record vendor settlement"
      confirmButtonLabel={uncertain ? "Retry same settlement" : "Record settlement"} confirmDisabled={stale}
      description="Apply this bank debit to the selected vendor payment and bill amounts. Finance records the payment already made."
      confirmationValue="" onConfirmationValueChange={() => {}} onClose={() => { if (!saving) setConfirmation(false); }}
      pending={saving} error={error || undefined} onConfirm={confirm}>
      {uncertain && <Button size={size} disabled={saving} onClick={() => void checkAttempt()}>Check saved settlement</Button>}
      {stale && <Button size={size} onClick={onReload}>Reload saved movements</Button>}
    </ResourceActionConfirmationDialog>
  </ApplicationCard>;
}
