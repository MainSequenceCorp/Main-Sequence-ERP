import { useState, type FormEvent } from "react";
import { Button, Input } from "@dev-mainsequence/command-center-sdk/controls";
import { FormField } from "../../FormField";
import { ApplicationCard } from "@dev-mainsequence/command-center-sdk/layout";
import { API_ROOT, type CrmApi } from "../api";
import type { Company } from "../models";

export function QuickCompanyForm({ api, onCreated, onCancel, returnTo = "Deal" }: {
  api: CrmApi;
  onCreated: (company: Company) => void;
  onCancel: () => void;
  returnTo?: string;
}) {
  const [name, setName] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) { setError("Enter a Company name."); return; }
    setPending(true);
    setError(null);
    try {
      const company = await api.request<Company>({ method: "POST", path: `${API_ROOT}/companies/`, body: { name: trimmed } });
      onCreated(company);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The Company could not be created.");
    } finally { setPending(false); }
  }

  return <form className="solution-editor" onSubmit={submit}>
    <ApplicationCard header={<h2 id="crm-quick-add-heading">Quick add Company</h2>}>
      <p>Create the Company first, then return to the {returnTo} you were preparing. The {returnTo} is not saved yet.</p>
      <FormField help="Use the name your team recognizes when searching for this company." label="Company name" required><Input placeholder="Northwind Studio" autoFocus maxLength={255} onChange={event => setName(event.target.value)} required value={name} /></FormField>
      {error ? <p role="alert">{error}</p> : null}
    </ApplicationCard>
    <div className="solution-editor__actions"><Button disabled={pending} onClick={onCancel} type="button">Back to {returnTo}</Button><Button pending={pending} type="submit" variant="primary">Create Company and select</Button></div>
  </form>;
}
