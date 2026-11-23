import { useEffect, useMemo, useState } from "react";
import { Button, Field, useFieldControlProps } from "@dev-mainsequence/command-center-sdk/controls";
import { ResourcePicker, type ResourcePickerOption } from "@dev-mainsequence/command-center-sdk/views";
import { API_ROOT, type CrmApi } from "../api";
import { collectionPath as outreachSequenceCollectionPath } from "../campaigns/api";
import { modulePath } from "./api";

type ReferenceResource = "contacts" | "companies" | "deals" | "tasks" | "interactions" | "leads" | "prospecting-profiles" | "assessments" | "prompts" | "outreach-sequence-prompts";

function referencePath(resource: ReferenceResource): string {
  if (resource === "outreach-sequence-prompts") return outreachSequenceCollectionPath("prompts");
  return resource === "prospecting-profiles" || resource === "assessments" || resource === "interactions" || resource === "leads"
    ? modulePath(resource)
    : `${API_ROOT}/${resource}/`;
}

function recordLabel(resource: ReferenceResource, record: Record<string, unknown>): string {
  if (resource === "leads") {
    const contact = typeof record.contact_display_name === "string" && record.contact_display_name.trim() ? record.contact_display_name : "Unnamed contact";
    const company = typeof record.company_name === "string" && record.company_name.trim() ? record.company_name : "No company";
    return `${contact} · ${company}`;
  }
  const label = resource === "contacts" ? record.display_name
    : resource === "tasks" ? record.text
      : resource === "interactions" ? record.subject
        : resource === "assessments" ? record.deal_uid
          : record.name;
  return typeof label === "string" && label.trim() ? label : String(record.uid);
}

type ReferenceRecord = Record<string, unknown>;
type CreateAction = { label: string; onSelect: () => void };

function PickerControl({ api, resource, value, onChange, optional, disabled, searchOnly, selectedOption }: {
  api: CrmApi;
  resource: ReferenceResource;
  value: string | null;
  onChange: (value: string | null, record?: ReferenceRecord) => void;
  optional: boolean;
  disabled?: boolean;
  searchOnly?: boolean;
  selectedOption?: ResourcePickerOption | null;
}) {
  const controlProps = useFieldControlProps({ disabled });
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [items, setItems] = useState<ResourcePickerOption[]>([]);
  const [records, setRecords] = useState<ReferenceRecord[]>([]);
  const [selected, setSelected] = useState<ResourcePickerOption | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (searchOnly && !search.trim()) {
      setItems([]);
      setRecords([]);
      setLoading(false);
      setError(null);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    const timeout = window.setTimeout(() => {
      void api.request<{ items: Record<string, unknown>[] }>({
        path: referencePath(resource),
        query: { page_index: 0, page_size: 25, search: search.trim() },
        signal: controller.signal,
      }).then(result => { setRecords(result.items); setItems(result.items.map(item => ({ value: String(item.uid), label: recordLabel(resource, item) }))); })
        .catch(cause => { if (!controller.signal.aborted) { setItems([]); setRecords([]); setError(cause instanceof Error ? cause.message : "Records could not be loaded."); } })
        .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    }, search ? 250 : 0);
    return () => { window.clearTimeout(timeout); controller.abort(); };
  }, [api, open, resource, search, searchOnly]);

  useEffect(() => {
    if (!value) { setSelected(null); return; }
    if (selectedOption?.value === value) { setSelected(selectedOption); return; }
    if (items.some(item => item.value === value)) return;
    const controller = new AbortController();
    void api.request<Record<string, unknown>>({ path: `${referencePath(resource)}${encodeURIComponent(value)}/`, signal: controller.signal })
      .then(item => setSelected({ value, label: recordLabel(resource, item) }))
      .catch(() => { if (!controller.signal.aborted) setSelected({ value, label: "Unavailable record" }); });
    return () => controller.abort();
  }, [api, items, resource, selectedOption, value]);

  const options = useMemo(() => {
    const choices = optional ? [{ value: "__none__", label: "None" }, ...items] : [...items];
    if (selected && !choices.some(item => item.value === selected.value)) choices.push(selected);
    return choices;
  }, [items, optional, selected]);

  return <><div style={{ minWidth: 0 }}><ResourcePicker
    {...controlProps}
    emptyMessage={error ? "Search unavailable." : searchOnly && !search.trim() ? `Type to search existing ${resource.replaceAll("-", " ")}.` : `No ${resource.replaceAll("-", " ")} found.`}
    fullWidth
    loading={loading}
    onOpenChange={next => { setOpen(next); if (!next) setSearch(""); }}
    onSearchValueChange={next => { setSearch(next); setLoading(Boolean(next.trim())); }}
    onValueChange={next => onChange(next === "__none__" ? null : next, records.find(item => String(item.uid) === next))}
    options={options}
    placeholder={optional ? "None selected" : "Select a record"}
    presentation="auto"
    searchable
    searchValue={search}
    value={value ?? (optional ? "__none__" : null)}
  /></div>{error ? <p role="alert">{error}</p> : null}</>;
}

export function ReferenceField({ api, label, resource, value, onChange, optional = false, description, disabled, createAction, searchOnly, selectedOption }: {
  api: CrmApi;
  label: string;
  resource: ReferenceResource;
  value: string | null;
  onChange: (value: string | null, record?: ReferenceRecord) => void;
  optional?: boolean;
  description?: string;
  disabled?: boolean;
  createAction?: CreateAction;
  searchOnly?: boolean;
  selectedOption?: ResourcePickerOption | null;
}) {
  return <Field description={description} disabled={disabled} label={label} required={!optional}>
    <div className="crm-reference-field"><div className="crm-reference-field__picker"><PickerControl api={api} disabled={disabled} onChange={onChange} optional={optional} resource={resource} searchOnly={searchOnly} selectedOption={selectedOption} value={value} /></div>
      {createAction && !disabled ? <Button onClick={createAction.onSelect} type="button" variant="secondary">{createAction.label}</Button> : null}</div>
  </Field>;
}

function ChoiceControl<T extends string>({ options, value, onChange, disabled }: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  const props = useFieldControlProps({ disabled });
  return <div style={{ minWidth: 0 }}><ResourcePicker {...props} fullWidth onValueChange={next => onChange(next as T)} options={options} presentation="auto" value={value} /></div>;
}

export function ChoiceField<T extends string>({ label, value, options, onChange, description, disabled }: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  description?: string;
  disabled?: boolean;
}) {
  return <Field description={description} disabled={disabled} label={label} required>
    <ChoiceControl disabled={disabled} onChange={onChange} options={options} value={value} />
  </Field>;
}
