import { useEffect, useState, type FormEvent } from "react";
import { Button, Input } from "@dev-mainsequence/command-center-sdk/controls";
import { FormField } from "../../FormField";
import { normalizeDisplayName } from "../../reference-display";
import { ApplicationCard } from "@dev-mainsequence/command-center-sdk/layout";
import { API_ROOT, type CrmApi } from "../api";
import type { Bootstrap, Company, Deal, PipelineStages, Stage } from "../models";
import { ChoiceField, ReferenceField } from "./fields";
import { QuickCompanyForm } from "./QuickCompanyForm";

export function QuickDealForm({ api, bootstrap, initialCompanyUid, onCreated, onCancel }: {
  api: CrmApi;
  bootstrap: Bootstrap;
  initialCompanyUid: string | null;
  onCreated: (deal: Deal) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState("");
  const [companyUid, setCompanyUid] = useState(initialCompanyUid);
  const [createdCompany, setCreatedCompany] = useState<Company | null>(null);
  const [addingCompany, setAddingCompany] = useState(false);
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState(bootstrap.settings.default_currency);
  const [stages, setStages] = useState<Stage[]>([]);
  const [stageUid, setStageUid] = useState("");
  const [loadingStages, setLoadingStages] = useState(true);
  const [stageError, setStageError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoadingStages(true);
    setStageError(null);
    setStages([]);
    setStageUid("");
    void api.request<PipelineStages>({
      path: `${API_ROOT}/pipelines/${encodeURIComponent(bootstrap.default_pipeline_uid)}/stages/`,
      signal: controller.signal,
    }).then(result => {
      const choices = result.stages.filter(stage => stage.is_active && stage.outcome === "open").sort((a, b) => a.position - b.position);
      setStages(choices);
      setStageUid(current => choices.some(stage => stage.uid === current) ? current : choices[0]?.uid ?? "");
      if (!choices.length) setStageError("This pipeline has no active open stage. Configure a stage before adding a Deal.");
    }).catch(cause => {
      if (!controller.signal.aborted) setStageError(cause instanceof Error ? cause.message : "Pipeline stages could not be loaded.");
    }).finally(() => { if (!controller.signal.aborted) setLoadingStages(false); });
    return () => controller.abort();
  }, [api, bootstrap.default_pipeline_uid, retry]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const trimmedName = name.trim();
    const normalizedCurrency = currency.trim().toUpperCase();
    if (!trimmedName || !companyUid || !stageUid) { setError("Enter a Deal name and select a Company and stage."); return; }
    if (!/^[A-Z]{3}$/.test(normalizedCurrency)) { setError("Currency must be a three-letter code."); return; }
    if (amount.trim() && !/^(0|[1-9][0-9]{0,15})(\.[0-9]{1,4})?$/.test(amount.trim())) { setError("Amount must be a nonnegative decimal with up to four places."); return; }
    setPending(true);
    setError(null);
    try {
      const deal = await api.request<Deal>({
        method: "POST",
        path: `${API_ROOT}/deals/`,
        body: {
          name: trimmedName,
          company_uid: companyUid,
          pipeline_uid: bootstrap.default_pipeline_uid,
          stage_uid: stageUid,
          currency: normalizedCurrency,
          amount: amount.trim() || null,
        },
      });
      onCreated(deal);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The Deal could not be created.");
    } finally { setPending(false); }
  }

  if (addingCompany) return <QuickCompanyForm api={api} onCancel={() => setAddingCompany(false)} onCreated={company => {
    setCreatedCompany(company);
    setCompanyUid(company.uid);
    setAddingCompany(false);
  }} />;

  return <form className="solution-editor" onSubmit={submit}>
    <ApplicationCard header={<h2 id="crm-quick-add-heading">Quick add Deal</h2>}>
      <p>Your opportunity assessment stays open behind this dialog. After the Deal is created, it will be selected automatically.</p>
      <FormField help="Use a short name that identifies the sales opportunity." label="Deal name" required><Input placeholder="Northwind annual renewal" autoFocus maxLength={255} onChange={event => setName(event.target.value)} required value={name} /></FormField>
      <ReferenceField api={api} createAction={bootstrap.capabilities.includes("crm.create") ? { label: "New Company", onSelect: () => setAddingCompany(true) } : undefined} help="Choose the company the deal belongs to. You can create it from this form if it is missing." label="Company" onChange={value => { setCompanyUid(value); setCreatedCompany(null); }} resource="companies" selectedOption={createdCompany ? { value: createdCompany.uid, label: createdCompany.name } : undefined} value={companyUid} />
      {loadingStages ? <p role="status">Loading pipeline stages…</p> : null}
      {stageError ? <p role="alert">{stageError} <Button onClick={() => setRetry(value => value + 1)} type="button" variant="ghost">Retry</Button></p> : null}
      {stages.length ? <ChoiceField help="Choose the starting stage from the active deal pipeline." label="Stage" onChange={setStageUid} options={stages.map(stage => ({ value: stage.uid, label: normalizeDisplayName(stage.label, stage.uid) ?? "Stage name unavailable" }))} value={stageUid} /> : null}
      <FormField help="Enter the expected deal value in the currency selected below." description="Optional; enter a decimal amount, not a formatted number." label="Amount"><Input placeholder="12500.00" inputMode="decimal" onChange={event => setAmount(event.target.value)} value={amount} /></FormField>
      <FormField help="Enter the three-letter currency code for this amount." label="Currency" required><Input placeholder="USD" autoCapitalize="characters" maxLength={3} minLength={3} onChange={event => setCurrency(event.target.value)} required value={currency} /></FormField>
      {error ? <p role="alert">{error}</p> : null}
    </ApplicationCard>
    <div className="solution-editor__actions"><Button disabled={pending} onClick={onCancel} type="button">Cancel</Button><Button disabled={loadingStages || !!stageError || !stages.length} pending={pending} type="submit" variant="primary">Create Deal and select</Button></div>
  </form>;
}
