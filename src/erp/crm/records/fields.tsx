import { useEffect, useMemo, useState, type SelectHTMLAttributes } from "react";
import { Button, useFieldControlProps } from "@dev-mainsequence/command-center-sdk/controls";
import { FormField } from "../../FormField";
import { normalizeDisplayName, recordDisplayName } from "../../reference-display";
import { ResourcePicker, type ResourcePickerOption } from "@dev-mainsequence/command-center-sdk/views";
import { API_ROOT, type CrmApi } from "../api";
import { collectionPath as outreachSequenceCollectionPath } from "../campaigns/api";
import { modulePath } from "./api";

export function SelectControl({ className, disabled, id, "aria-describedby": describedBy, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  const fieldControl = useFieldControlProps({ describedBy, disabled, id });
  return <select {...props} {...fieldControl} className={["cc-control", "cc-input", className].filter(Boolean).join(" ")} data-cc-select="" />;
}

type ReferenceResource = "contacts" | "companies" | "deals" | "tasks" | "interactions" | "leads" | "prospecting-profiles" | "assessments" | "prompts" | "outreach-sequence-prompts";

function referencePath(resource: ReferenceResource): string {
  if (resource === "outreach-sequence-prompts") return outreachSequenceCollectionPath("prompts");
  return resource === "prospecting-profiles" || resource === "assessments" || resource === "interactions" || resource === "leads"
    ? modulePath(resource)
    : `${API_ROOT}/${resource}/`;
}

function recordLabel(resource: ReferenceResource, record: Record<string, unknown>): string {
  const displayName = normalizeDisplayName(record.display_name, String(record.uid));
  if (displayName) return displayName;
  if (resource === "leads") {
    const contact = normalizeDisplayName(record.contact_display_name) ?? "Unnamed contact";
    const company = normalizeDisplayName(record.company_name) ?? "No company";
    return `${contact} · ${company}`;
  }
  const label = resource === "interactions" ? record.subject : resource === "assessments" ? record.deal_name : undefined;
  return normalizeDisplayName(label, String(record.uid)) ?? recordDisplayName(record) ?? "Unnamed record";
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
      }).then(result => {
        if (!controller.signal.aborted) {
          setRecords(result.items);
          setItems(result.items.map(item => ({
            value: String(item.uid),
            label: recordLabel(resource, item),
            subtitle: resource === "contacts" ? normalizeDisplayName(item.company_name) : undefined,
          })));
        }
      })
        .catch(cause => { if (!controller.signal.aborted) { setItems([]); setRecords([]); setError(cause instanceof Error ? cause.message : "Records could not be loaded."); } })
        .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    }, search ? 250 : 0);
    return () => { window.clearTimeout(timeout); controller.abort(); };
  }, [api, open, resource, search, searchOnly]);

  useEffect(() => {
    if (!value) { setSelected(null); return; }
    if (selectedOption?.value === value && normalizeDisplayName(selectedOption.label, value)) { setSelected(selectedOption); return; }
    if (items.some(item => item.value === value)) return;
    const controller = new AbortController();
    void api.request<Record<string, unknown>>({ path: `${referencePath(resource)}${encodeURIComponent(value)}/`, signal: controller.signal })
      .then(item => { if (!controller.signal.aborted) setSelected({ value, label: recordLabel(resource, item) }); })
      .catch(() => { if (!controller.signal.aborted) setSelected({ value, label: "Unavailable record", disabled: true }); });
    return () => controller.abort();
  }, [api, items, resource, selectedOption, value]);

  const options = useMemo(() => {
    const choices = optional ? [{ value: "__none__", label: "None" }, ...items] : [...items];
    if (value && !choices.some(item => item.value === value)) {
      choices.push(selected?.value === value ? selected : { value, label: "Loading selection…", disabled: true });
    }
    return choices;
  }, [items, optional, selected, value]);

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

export function ReferenceField({ api, label, resource, value, onChange, optional = false, description, help, disabled, createAction, searchOnly, selectedOption }: {
  api: CrmApi;
  label: string;
  resource: ReferenceResource;
  value: string | null;
  onChange: (value: string | null, record?: ReferenceRecord) => void;
  optional?: boolean;
  description?: string;
  help?: string;
  disabled?: boolean;
  createAction?: CreateAction;
  searchOnly?: boolean;
  selectedOption?: ResourcePickerOption | null;
}) {
  return <FormField description={help ? description : undefined} help={help ?? description} disabled={disabled} label={label} required={!optional}>
    <div className="crm-reference-field"><div className="crm-reference-field__picker"><PickerControl api={api} disabled={disabled} onChange={onChange} optional={optional} resource={resource} searchOnly={searchOnly} selectedOption={selectedOption} value={value} /></div>
      {createAction && !disabled ? <Button onClick={createAction.onSelect} type="button" variant="secondary">{createAction.label}</Button> : null}</div>
  </FormField>;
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

export function ChoiceField<T extends string>({ label, value, options, onChange, description, help, disabled }: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  description?: string;
  help?: string;
  disabled?: boolean;
}) {
  return <FormField description={help ? description : undefined} help={help ?? description} disabled={disabled} label={label} required>
    <ChoiceControl disabled={disabled} onChange={onChange} options={options} value={value} />
  </FormField>;
}
