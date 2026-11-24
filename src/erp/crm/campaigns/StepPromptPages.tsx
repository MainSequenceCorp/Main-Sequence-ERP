import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Button, Input, Textarea } from "@dev-mainsequence/command-center-sdk/controls";
import { FormField } from "../../FormField";
import { ApplicationCard, ApplicationPage, ApplicationPageHeader, ApplicationPageStack } from "@dev-mainsequence/command-center-sdk/layout";
import { EntitySummary, ResourceDetailShell, ResourceIconLabelCell, ResourceListPage } from "@dev-mainsequence/command-center-sdk/views";
import type { CrmApi } from "../api";
import type { Bootstrap } from "../models";
import { ReferenceField, SelectControl } from "../records/fields";
import { campaignApi, campaignDefinition, formatDate, pagePath } from "./api";
import { KEY_PATTERN, VALUE_TYPES, type StepPrompt, type StepPromptSummary, type ValueField, type ValueType } from "./types";

type Navigate = (href: string) => void;
interface Props { api: CrmApi; bootstrap: Bootstrap; navigate: Navigate }

export function ValueFieldsEditor({ label, fields, onChange, disabled }: { label: string; fields: ValueField[]; onChange: (fields: ValueField[]) => void; disabled?: boolean }) {
  const update = (index: number, change: Partial<ValueField>) => onChange(fields.map((field, at) => at === index ? { ...field, ...change } : field));
  return <div className="campaign-stack">
    <h3>{label}</h3>
    {fields.length ? fields.map((field, index) => <div key={index} className="campaign-row" role="group" aria-label={`${label} ${index + 1}`}>
      <div className="campaign-inline">
        <FormField help="Use a stable name that the prompt can refer to. Start with a lowercase letter." label="Key" disabled={disabled}>
          <Input aria-label={`${label} ${index + 1} key`} placeholder="first_name" onChange={event => update(index, { key: event.target.value })} value={field.key} />
        </FormField>
        <FormField help="Choose the format this field accepts, such as text, a number, or a list." label="Type" disabled={disabled}>
          <SelectControl aria-label={`${label} ${index + 1} type`} className="campaign-select" onChange={event => update(index, { type: event.target.value as ValueType })} value={field.type}>{VALUE_TYPES.map(type => <option key={type} value={type}>{type}</option>)}</SelectControl>
        </FormField>
        <FormField help="Require a value whenever this field is used." label="Required" disabled={disabled}>
          <Input checked={field.required} onChange={event => update(index, { required: event.target.checked })} type="checkbox" />
        </FormField>
        <FormField help="Explain what value should go into this field." label="Description" disabled={disabled}>
          <Input aria-label={`${label} ${index + 1} description`} placeholder="Contact’s given name" onChange={event => update(index, { description: event.target.value || null })} value={field.description ?? ""} />
        </FormField>
      </div>
      <Button disabled={disabled} onClick={() => onChange(fields.filter((_, at) => at !== index))} type="button" variant="ghost">Remove</Button>
    </div>) : <p className="campaign-muted">None declared.</p>}
    <div><Button disabled={disabled || fields.length >= 30} onClick={() => onChange([...fields, { key: "", type: "string", required: true, description: null }])} type="button" variant="secondary">Add {label.toLowerCase().replace(/s$/, "")}</Button></div>
  </div>;
}

function fieldIssues(label: string, fields: ValueField[]): string | null {
  if (fields.some(field => !KEY_PATTERN.test(field.key))) return `${label} keys use lowercase letters, digits, _ or -, starting with a letter.`;
  if (new Set(fields.map(field => field.key)).size !== fields.length) return `${label} keys must be unique.`;
  if (fields.some(field => ["outcome_key", "result", "evidence"].includes(field.key))) return `${label} cannot use the reserved completion fields.`;
  return null;
}

export function StepPromptForm({ api, record, onSaved, onCancel }: { api: CrmApi; record: StepPrompt | null; onSaved: (item: StepPrompt) => void; onCancel: () => void }) {
  const [mode, setMode] = useState<"new" | "specialize">("new");
  const [name, setName] = useState(record?.name ?? "");
  const [description, setDescription] = useState(record?.description ?? "");
  const [content, setContent] = useState(record?.content_markdown ?? "");
  const [inputs, setInputs] = useState<ValueField[]>(record?.inputs ?? []);
  const [results, setResults] = useState<ValueField[]>(record?.result_fields ?? []);
  const [promptUid, setPromptUid] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending || conflict) return;
    const issue = fieldIssues("Input", inputs) ?? fieldIssues("Result field", results)
      ?? (mode === "new" && !name.trim() ? "Provide a name." : null)
      ?? (mode === "new" && !content.trim() ? "Write the prompt's Markdown." : null)
      ?? (mode === "specialize" && !promptUid ? "Select the Agent Prompt to specialize." : null);
    if (issue) { setError(issue); return; }
    setPending(true); setError(null);
    try {
      if (record) {
        const changes: Record<string, unknown> = {};
        if (name !== record.name) changes.name = name.trim();
        if ((description || null) !== record.description) changes.description = description || null;
        if (content !== record.content_markdown) changes.content_markdown = content;
        if (JSON.stringify(inputs) !== JSON.stringify(record.inputs)) changes.inputs = inputs;
        if (JSON.stringify(results) !== JSON.stringify(record.result_fields)) changes.result_fields = results;
        if (!Object.keys(changes).length) { setError("Nothing changed."); return; }
        onSaved(await campaignApi.patchPrompt(api, record.uid, record.version, changes));
      } else if (mode === "specialize" && promptUid) {
        const base = await api.request<{ version: number }>({ path: `/api/crm/v1/prompts/${encodeURIComponent(promptUid)}/` });
        onSaved(await campaignApi.createPrompt(api, { prompt_uid: promptUid, expected_version: base.version, description: description || null, inputs, result_fields: results }));
      } else {
        onSaved(await campaignApi.createPrompt(api, { name: name.trim(), description: description || null, content_markdown: content, inputs, result_fields: results }));
      }
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "The step prompt could not be saved.";
      if (record && (cause as { status?: number }).status === 409) { setConflict(true); setError(`${message} Read the saved version before trying again; your edits are kept here.`); }
      else setError(message);
    } finally { setPending(false); }
  }

  return <form className="campaign-form" onSubmit={submit}>
    <ApplicationCard header={<h2>{record ? "Edit step prompt" : "New step prompt"}</h2>}>
      {!record && <div className="campaign-check" role="radiogroup" aria-label="Prompt source">
        <label className="campaign-check"><input checked={mode === "new"} name="prompt-source" onChange={() => setMode("new")} type="radio" /> Write a new prompt</label>
        <label className="campaign-check"><input checked={mode === "specialize"} name="prompt-source" onChange={() => setMode("specialize")} type="radio" /> Specialize an existing Agent Prompt</label>
      </div>}
      {mode === "specialize" && !record ? <ReferenceField api={api} description="Add inputs and result fields to the selected Agent Prompt. Its Markdown stays the same." label="Agent Prompt" onChange={setPromptUid} resource="prompts" value={promptUid} /> : <>
        <FormField help="Give the step prompt a name sequence designers can find." disabled={pending} label="Name" required><Input placeholder="Review a discovery reply" onChange={event => setName(event.target.value)} required value={name} /></FormField>
      </>}
      <FormField help="Summarize the purpose of this step prompt." disabled={pending} label="Description"><Textarea placeholder="Classifies the Contact’s reply and captures a suggested next step." onChange={event => setDescription(event.target.value)} rows={2} value={description} /></FormField>
      {(mode === "new" || record) && <FormField help="Write the instructions shown to the person or assistant working the step." description="Fixed Markdown instructions for the person or agent working the step. Nothing is executed or sent." disabled={pending} label="Markdown content" required><Textarea placeholder="Review the reply and record the Contact’s main question." onChange={event => setContent(event.target.value)} required rows={12} value={content} /></FormField>}
    </ApplicationCard>
    <ApplicationCard header={<h2>Contract</h2>}>
      <p className="campaign-muted">Inputs are the named values the step binds from the sequence, Contact, participant or previous results. Result fields are the business outputs a completion must supply. Variants of one step must declare the same contract.</p>
      <ValueFieldsEditor disabled={pending} fields={inputs} label="Inputs" onChange={setInputs} />
      <ValueFieldsEditor disabled={pending} fields={results} label="Result fields" onChange={setResults} />
    </ApplicationCard>
    {error ? <p className="campaign-alert" role="alert">{error}</p> : null}
    <div className="campaign-form__actions">
      <Button disabled={pending} onClick={onCancel} type="button">Cancel</Button>
      <Button disabled={pending || conflict} pending={pending} type="submit" variant="primary">{record ? "Save changes" : "Create step prompt"}</Button>
    </div>
  </form>;
}

export function StepPromptsRoute({ api, bootstrap, navigate, parts }: Props & { parts: string[] }) {
  const canCreate = bootstrap.capabilities.includes("crm.create");
  const definition = useMemo(() => campaignDefinition<StepPromptSummary>(api, "prompts", "Step prompts", "Step prompt", [
    { id: "name", header: "Step prompt", importance: "primary", renderCell: item => <ResourceIconLabelCell label={item.name} meta={item.description ?? undefined} /> },
    { id: "inputs", header: "Inputs", importance: "secondary", renderCell: item => item.inputs.map(field => field.key).join(", ") || "—" },
    { id: "results", header: "Result fields", importance: "secondary", renderCell: item => item.result_fields.map(field => field.key).join(", ") || "—" },
    { id: "updated", header: "Updated", importance: "tertiary", renderCell: item => formatDate(item.updated_at) },
  ]), [api]);
  if (parts[2] === "new") return <ApplicationPage maxWidth="wide"><ApplicationPageHeader eyebrow="Outreach Sequences" title="New step prompt" description="An Agent Prompt with declared inputs and result fields, reusable across outreach sequence steps." /><ApplicationPageStack>
    {canCreate ? <StepPromptForm api={api} onCancel={() => navigate(pagePath.prompts)} onSaved={item => navigate(`${pagePath.prompts}/${item.uid}`)} record={null} /> : <p role="alert">You do not have permission to create step prompts.</p>}
  </ApplicationPageStack></ApplicationPage>;
  if (parts[2]) return <StepPromptDetail api={api} bootstrap={bootstrap} navigate={navigate} uid={parts[2]} />;
  return <ApplicationPage maxWidth="full"><ApplicationPageStack><ResourceListPage definition={definition} emptyContent="No step prompts yet. Create one or specialize an existing Agent Prompt." navigation={{ open: intent => navigate(`${pagePath.prompts}/${encodeURIComponent(String(intent.uid))}`) }} pageSize={25} primaryActions={canCreate ? [{ id: "create", label: "New step prompt", tone: "primary", onSelect: () => navigate(`${pagePath.prompts}/new`) }] : []} refreshable searchable searchPlaceholder="Search step prompts" tablePresentation="auto" /></ApplicationPageStack></ApplicationPage>;
}

function StepPromptDetail({ api, bootstrap, navigate, uid }: Props & { uid: string }) {
  const [item, setItem] = useState<StepPrompt | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState("prompt");
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError(null);
    campaignApi.prompt(api, uid, controller.signal).then(next => { if (!controller.signal.aborted) setItem(next); })
      .catch(cause => { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Could not load the step prompt."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [api, uid, refresh]);
  const canEdit = bootstrap.capabilities.includes("crm.edit") && item && !item.archived_at;
  const summary = item ? <EntitySummary summary={{ entity: { id: item.uid, type: "outreach-sequence-prompt", title: item.name }, badges: item.archived_at ? [{ key: "archived", label: "Archived", tone: "warning" }] : [], inline_fields: [{ key: "description", label: "Description", value: item.description ?? "—" }, { key: "version", label: "Version", value: item.version }, { key: "updated", label: "Updated", value: formatDate(item.updated_at) }], highlight_fields: [], stats: [] }} /> : null;
  return <ApplicationPage maxWidth="wide"><ApplicationPageStack><ResourceDetailShell activeTabId={tab} breadcrumbs={[{ id: "prompts", label: "Step prompts", onSelect: () => navigate(pagePath.prompts) }, ...(item ? [{ id: uid, label: item.name }] : [])]} error={error} loading={loading} onTabChange={setTab} summary={summary}
    tabs={[{ id: "prompt", label: "Prompt" }, { id: "contract", label: "Contract" }, ...(canEdit ? [{ id: "edit", label: "Edit" }] : [])]}
    headerActions={<div className="campaign-actions"><Button onClick={() => setRefresh(value => value + 1)}>Read saved version</Button>{canEdit && tab !== "edit" ? <Button onClick={() => setTab("edit")} variant="primary">Edit step prompt</Button> : null}</div>}>
    {item && tab === "prompt" ? <pre className="campaign-markdown">{item.content_markdown}</pre> : null}
    {item && tab === "contract" ? <div className="campaign-overview"><dl>
      <div><dt>Inputs</dt><dd>{item.inputs.length ? item.inputs.map(field => `${field.key} (${field.type}${field.required ? ", required" : ""})`).join("\n") : "None"}</dd></div>
      <div><dt>Result fields</dt><dd>{item.result_fields.length ? item.result_fields.map(field => `${field.key} (${field.type}${field.required ? ", required" : ""})`).join("\n") : "None"}</dd></div>
    </dl></div> : null}
    {item && tab === "edit" ? <StepPromptForm api={api} key={item.version} onCancel={() => setTab("prompt")} onSaved={saved => { setItem(saved); setTab("prompt"); }} record={item} /> : null}
  </ResourceDetailShell></ApplicationPageStack></ApplicationPage>;
}
