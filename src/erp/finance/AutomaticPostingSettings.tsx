import { useEffect, useRef, useState } from "react";
import { Button, Input } from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationCard, ApplicationPage, ApplicationPageHeader, ApplicationPageStack } from "@dev-mainsequence/command-center-sdk/layout";
import { ResourceActionConfirmationDialog } from "@dev-mainsequence/command-center-sdk/views";
import { FormField, ReadOnlyField } from "../FormField";
import { normalizeDisplayName, recordDisplayName } from "../reference-display";
import { Reference } from "./Reference";
import { SupplierLink } from "./SupplierLink";
import { ApiError, ROOT, importPolicyPath, inboxSource, type FinanceApi, type ImportPostingPolicy } from "./api";
import "./document.css";

type Props = { api: FinanceApi; canPost: boolean };
type CompanyPage = { items: { uid: string; archived_at?: string | null }[]; pageInfo: { hasNextPage: boolean } };

export function AutomaticPostingSettings({ api, canPost }: Props) {
  const [company, setCompany] = useState("");
  const [soleCompany, setSoleCompany] = useState("");
  const [revision, refresh] = useState(0);
  const [policy, setPolicy] = useState<ImportPostingPolicy>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setLoading(true);
    setError("");
    setPolicy(undefined);
    async function read() {
      if (!company) {
        const { items, pageInfo } = await api.request<CompanyPage>({
          path: ROOT + "/references/companies/", query: { page_size: 2 }, signal,
        });
        if (signal.aborted) return;
        if (!items.length) { setError("No operating companies are available."); return; }
        if (items.length === 1 && !pageInfo.hasNextPage && !items[0].archived_at) {
          const label = recordDisplayName(items[0]);
          if (label) { setSoleCompany(label); setCompany(items[0].uid); }
        }
        return;
      }
      const result = await api.importPolicy(company, signal);
      if (!signal.aborted) setPolicy(result);
    }
    void read().catch((cause: unknown) => {
      if (!signal.aborted) setError(cause instanceof ApiError && cause.status === 403
        ? "You don’t have access to this company’s automatic posting rule."
        : "Could not load automatic posting settings.");
    }).finally(() => { if (!signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [api, company, revision]);

  const reload = () => { setEditing(false); setPolicy(undefined); refresh(current => current + 1); };
  return <ApplicationPage maxWidth="content" className="erp-control-surface">
    <ApplicationPageHeader title="Automatic posting" actions={<a href="/docs/finance/automatic-posting/" target="_blank" rel="noopener noreferrer">Help</a>} />
    <div className="finance-document">
      <ApplicationCard header={<h2>Google Workspace Inbox</h2>}>
        <ApplicationPageStack>
          <p>Choose which newly imported bills Finance can record in the accounts automatically. Existing drafts and payments stay unchanged.</p>
          {soleCompany
            ? <ReadOnlyField label="Operating company" value={soleCompany} help="The company whose accounts this rule applies to." />
            : (company || !loading) && <FormField required label="Operating company" disabled={editing}
                help="Choose the company whose imported bills you want to manage.">
                <Reference api={api} resource="companies" label="Operating company" value={company}
                  onChange={next => { if (next !== company) { setPolicy(undefined); setCompany(next); } }} />
              </FormField>}
          {loading && <p role="status">Loading settings…</p>}
          {error && <div className="posting-actions"><p role="alert">{error}</p>
            <Button variant="secondary" onClick={reload}>Reload settings</Button></div>}
          {policy && policy.operating_company_uid === company && <CompanyRule api={api} policy={policy}
            canPost={canPost} reload={reload} onEditing={setEditing} />}
        </ApplicationPageStack>
      </ApplicationCard>
    </div>
  </ApplicationPage>;
}

const decimal = /^(?:0|[1-9][0-9]{0,17})(?:\.[0-9]{1,12})?$/;

function CompanyRule({ api, policy, canPost, reload, onEditing }: Props & {
  policy: ImportPostingPolicy; reload: () => void; onEditing: (value: boolean) => void;
}) {
  const [action, setAction] = useState<"enable" | "disable">();
  const [confirm, setConfirm] = useState(false);
  const [pending, setPending] = useState(false);
  const active = useRef(false);
  const [error, setError] = useState("");
  const [blocked, setBlocked] = useState(false);
  const [supplier, setSupplier] = useState(policy.supplier_uid ?? "");
  const [supplierName, setSupplierName] = useState(normalizeDisplayName(policy.supplier_display_name, policy.supplier_uid) ?? "");
  const [start, setStart] = useState(policy.period_start ?? "");
  const [end, setEnd] = useState(policy.period_end ?? "");
  const [maximum, setMaximum] = useState(policy.maximum ?? "");
  const [rates, setRates] = useState(policy.tax_rates?.join(", ") ?? "");
  const [reason, setReason] = useState("");
  const company = normalizeDisplayName(policy.operating_company_display_name, policy.operating_company_uid);
  const operator = normalizeDisplayName(policy.current_actor_display_name, policy.current_actor_uid);
  const currentOperator = normalizeDisplayName(policy.actor_display_name, policy.actor_uid);
  const currency = normalizeDisplayName(policy.currency_code, policy.currency_uid);
  const canEdit = canPost && policy.can_configure && !!policy.current_actor_uid && !!company;
  const canEnable = !!currency && !!policy.currency_uid && !!operator && policy.source_active !== false;
  const taxRates = rates.split(",").map(rate => rate.trim());
  const ratesValid = taxRates.length <= 100 && taxRates.every(rate => decimal.test(rate) && Number(rate) <= 100);
  const maximumValid = decimal.test(maximum.trim()) && Number(maximum) > 0;
  const enabling = action === "enable";
  const ready = canEdit && !!action && !blocked && !!reason.trim() &&
    (enabling ? canEnable && !!supplier && !!supplierName && !!start && end >= start && maximumValid && ratesValid
      : policy.enabled);
  const changeLabel = policy.enabled ? "Replace rule" : "Enable automatic posting";
  const submitLabel = enabling ? changeLabel : "Turn off automatic posting";

  function edit(next: "enable" | "disable") {
    setAction(next);
    onEditing(true);
  }
  async function save() {
    if (!confirm || !ready || active.current) return;
    active.current = true;
    setPending(true);
    setError("");
    try {
      await api.request({
        path: importPolicyPath, method: "PUT",
        body: { operating_company_uid: policy.operating_company_uid, source: inboxSource,
          expected_version: policy.version, request_uid: crypto.randomUUID(), enabled: enabling,
          reason: reason.trim(), ...(enabling && { supplier_uid: supplier, currency_uid: policy.currency_uid,
            actor_uid: policy.current_actor_uid, period_start: start, period_end: end,
            maximum: maximum.trim(), tax_rates: taxRates }) },
      });
      reload();
    } catch (cause) {
      const uncertain = !(cause instanceof ApiError) || cause.status >= 500 || [403, 409].includes(cause.status);
      setBlocked(uncertain);
      setError(uncertain ? "Reload the saved rule and check it before trying again."
        : "Finance could not save the rule. Check the supplier, dates, tax rates and amount.");
    } finally {
      setConfirm(false);
      active.current = false;
      setPending(false);
    }
  }

  return <>
    <div className="finance-facts">
      <ReadOnlyField label="Automatic posting" value={policy.enabled ? "On" : "Off"}
        help="When off, imported bills start as drafts. When on, Finance records only bills that meet this rule and pass its checks." />
      {currency && <ReadOnlyField label="Currency" value={currency} help="The operating company’s accounting currency." />}
      {policy.enabled && <>
        <ReadOnlyField label="Supplier" value={<SupplierLink uid={policy.supplier_uid} name={policy.supplier_display_name} />}
          help="The supplier covered by the saved rule." />
        <ReadOnlyField label="Imported by" value={currentOperator ?? "Unavailable"} help="Only imports by this person can use the saved rule." />
        <ReadOnlyField label="Invoice dates" value={policy.period_start && policy.period_end
          ? policy.period_start + " to " + policy.period_end : "Unavailable"} help="Both dates are included." />
        <ReadOnlyField label="Maximum per bill" value={policy.maximum && currency
          ? policy.maximum + " " + currency : "Unavailable"} help="Higher totals remain drafts." />
        <ReadOnlyField label="Tax rates" value={policy.tax_rates?.map(rate => rate + "%").join(", ") || "Unavailable"}
          help="Every tax rate on the bill must be covered by this rule." />
      </>}
    </div>
    {error && <p role="alert">{error}</p>}
    {blocked ? <Button variant="secondary" onClick={reload}>Reload settings</Button>
      : !canEdit ? <p>You can view this rule. Changes require permission to configure and record bills.</p>
      : !action ? <div className="posting-actions">
          {canEnable ? <Button variant="primary" onClick={() => edit("enable")}>{policy.enabled ? "Edit rule" : "Set up rule"}</Button>
            : <p>{policy.source_active === false ? "Connect the Inbox before setting up a rule." : "Check the company currency and your account before setting up a rule."}</p>}
          {policy.enabled && <Button variant="secondary" className="erp-destructive" onClick={() => edit("disable")}>Turn off automatic posting</Button>}
        </div>
      : <form className="finance-terms" onSubmit={event => {
          event.preventDefault();
          if (ready && !pending) setConfirm(true);
        }}>
          <div className="finance-fields">
            {enabling && <>
              <FormField required label="Supplier" disabled={pending} help="Choose the supplier whose imported bills the rule can cover.">
                <Reference api={api} resource="parties" label="Supplier" value={supplier} selectedLabel={supplierName}
                  onSelectionLabel={setSupplierName} onChange={setSupplier} />
              </FormField>
              <ReadOnlyField label="Imported by" value={operator!} help="This rule applies only to invoices imported by this account." />
              <FormField required label="First invoice date" help="Include invoices issued on or after this date." disabled={pending}>
                <Input required type="date" value={start} onChange={event => setStart(event.target.value)} />
              </FormField>
              <FormField required label="Last invoice date" help="Include invoices issued through this date." disabled={pending}>
                <Input required type="date" min={start} value={end} onChange={event => setEnd(event.target.value)} />
              </FormField>
              <FormField required label="Maximum per bill" help="Invoices above this total stay in draft." disabled={pending}
                error={maximum && !maximumValid ? "Enter a positive amount using a decimal point." : undefined}>
                <Input required inputMode="decimal" maxLength={32} placeholder="e.g. 200.00" value={maximum}
                  onChange={event => setMaximum(event.target.value)} />
              </FormField>
              <FormField required label="Tax rates (%)" help="Separate rates with commas. Use 0 for a zero rate." disabled={pending}
                error={rates && !ratesValid ? "Enter up to 100 rates between 0 and 100, separated by commas." : undefined}>
                <Input required placeholder="e.g. 0, 7, 19" value={rates} onChange={event => setRates(event.target.value)} />
              </FormField>
            </>}
            <FormField required label="Reason for change" help="Explain why this company is changing its rule." disabled={pending}>
              <Input required maxLength={255} placeholder="e.g. Approved subscription invoices" value={reason} onChange={event => setReason(event.target.value)} />
            </FormField>
            <div className="posting-actions">
              <Button variant="primary" type="submit" disabled={!ready || pending}>Review change</Button>
              <Button variant="secondary" type="button" disabled={pending} onClick={reload}>Cancel</Button>
            </div>
          </div>
        </form>}
    <ResourceActionConfirmationDialog open={confirm} title={submitLabel} actionLabel={submitLabel}
      confirmButtonLabel={submitLabel} pending={pending} confirmDisabled={!ready || pending}
      confirmationValue="" onConfirmationValueChange={() => {}} onClose={() => { if (!pending) setConfirm(false); }}
      onConfirm={() => void save()} description={enabling
        ? `Automatically record new Inbox bills for ${company} from ${supplierName}, imported by ${operator}, dated ${start} to ${end}, up to ${maximum} ${currency} per bill with tax rates ${taxRates.map(rate => rate + "%").join(", ")}? ${policy.enabled ? "This replaces the current rule. " : ""}Existing drafts remain unchanged.`
        : `Save new Inbox bills for ${company} as drafts? Bills already recorded stay in the accounts.`} />
  </>;
}
