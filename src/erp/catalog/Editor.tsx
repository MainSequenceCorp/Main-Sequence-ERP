import { useEffect, useRef, useState } from "react";
import { Button, Input, Textarea } from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationCard, ApplicationPageStack } from "@dev-mainsequence/command-center-sdk/layout";
import { EntitySummary, ResourceActionConfirmationDialog, ResourceDetailShell } from "@dev-mainsequence/command-center-sdk/views";
import { FormField } from "../FormField";
import { ApiError, CatalogApi, ROOT, type CatalogRecord, type FieldSchema, type ResourceInfo } from "./api";
import { Choice, Reference } from "./Fields";
import { Conversion } from "./Conversion";
const relations: Record<string, string> = { parent_uid: "categories", category_uid: "categories", group_uid: "unit-groups", unit_uid: "units", purchase_unit_uid: "units" };
const labels: Record<string, string> = { parent_uid: "Parent category", category_uid: "Product category", group_uid: "Unit group", unit_uid: "Default unit", purchase_unit_uid: "Purchase unit", is_reference: "Reference unit", factor: "Conversion factor", rounding_increment: "Rounding increment", saleable: "Available for sale", purchasable: "Available for purchase", sale_description: "Sales description", purchase_description: "Purchase description" };
const fieldCopy: Record<string, { help: string; placeholder?: string }> = {
  name: { help: "This name appears in the catalog and in record pickers." },
  code: { help: "Enter a short identifier using uppercase letters, digits, dots, underscores or hyphens." },
  description: { help: "Add details that help your team recognize this record.", placeholder: "e.g. For business customers in Europe" },
  parent_uid: { help: "Choose the broader category, or leave it blank for a top-level category. Only categories without children can move." },
  category_uid: { help: "Choose the existing category where this product or service belongs." },
  group_uid: { help: "Choose the unit group that contains comparable units, such as units of weight." },
  unit_uid: { help: "Choose the usual measuring unit for this item. Stock and sales use this unit." },
  purchase_unit_uid: { help: "Choose a unit from the default unit's group, or leave this blank to purchase in the default unit." },
  kind: { help: "Choose Product for a physical item or Service for work you provide or buy." },
  is_reference: { help: "Create the group's reference unit first. Each group has one active reference." },
  factor: { help: "Enter how many reference units make one of this unit. A reference unit always uses 1.", placeholder: "e.g. 12" },
  rounding_increment: { help: "Quantities round to a multiple of this positive value.", placeholder: "e.g. 0.05" },
  saleable: { help: "Choose Yes if this item can be added to sales documents." },
  purchasable: { help: "Choose Yes if this item can be added to purchase orders." },
  sale_description: { help: "Describe what customers receive when they buy this item.", placeholder: "e.g. Includes assembly and delivery" },
  purchase_description: { help: "Tell suppliers what they should provide for this item.", placeholder: "e.g. Pack in cartons of 12" },
};
const recordExamples: Record<string, { name: string; code: string; description: string }> = {
  items: { name: "e.g. Oak dining chair", code: "e.g. CHAIR-OAK", description: "e.g. Solid oak with a natural finish" },
  categories: { name: "e.g. Dining furniture", code: "e.g. DINING", description: "e.g. Tables, chairs and benches" },
  units: { name: "e.g. Dozen", code: "e.g. DOZEN", description: "e.g. Pack of 12 individual items" },
  "unit-groups": { name: "e.g. Weight", code: "e.g. WEIGHT", description: "e.g. Grams and kilograms" },
};
const shape = (schema: FieldSchema) => schema.anyOf?.find(item => item.type !== "null") ?? schema;
export function Editor({ api, info, uid, navigate }: { api: CatalogApi; info: ResourceInfo; uid: string; navigate: (path: string) => void }) {
  const [record, setRecord] = useState<CatalogRecord | null>(null), [values, setValues] = useState<Record<string, unknown>>({});
  const [loading, setLoading] = useState(uid !== "new"), [error, setError] = useState(""), [pending, setPending] = useState(false), [blocked, setBlocked] = useState(false), [reload, setReload] = useState(0);
  const [dirty, setDirty] = useState(false), [leave, setLeave] = useState<{ resume: () => void } | null>(null);
  const [archiveConfirm, setArchiveConfirm] = useState(false);
  const state = useRef({ dirty: false, pending: false });
  const properties = info.input_schema.properties;
  const listPath = `/catalog/${info.key}`;
  const back = () => navigate(listPath);
  useEffect(() => {
    const guard = (event: Event) => { if (state.current.pending || state.current.dirty) { event.preventDefault(); if (!state.current.pending) setLeave((event as CustomEvent<{ resume: () => void }>).detail); } };
    const unload = (event: BeforeUnloadEvent) => { if (state.current.pending || state.current.dirty) { event.preventDefault(); event.returnValue = ""; } };
    window.addEventListener("crm:before-navigate", guard); window.addEventListener("beforeunload", unload);
    return () => { window.removeEventListener("crm:before-navigate", guard); window.removeEventListener("beforeunload", unload); };
  }, []);
  const apply = (item: CatalogRecord | null) => {
    setRecord(item); setValues(Object.fromEntries(Object.entries(properties).map(([key, schema]) => [key, item?.[key] ?? schema.default ?? ""])));
    setDirty(false); state.current.dirty = false;
  };
  useEffect(() => {
    const controller = new AbortController(); setError(""); setBlocked(false);
    if (uid === "new") { apply(null); setLoading(false); return; }
    setLoading(true);
    void api.request<CatalogRecord>({ path: `${ROOT}/${info.key}/${uid}/`, signal: controller.signal }).then(item => { if (!controller.signal.aborted) apply(item); }).catch(cause => { if (!controller.signal.aborted) setError(cause.message); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [api, info.key, uid, reload, properties]);
  const change = (key: string, value: unknown) => {
    setValues(current => ({ ...current, [key]: value, ...(key === "is_reference" && value === true ? { factor: "1" } : {}) }));
    setDirty(true); state.current.dirty = true;
  };
  const perform = async (action: () => Promise<CatalogRecord>, creation = false) => {
    if (state.current.pending || blocked) return;
    state.current.pending = true; setPending(true); setError("");
    try {
      const saved = await action(); apply(saved); state.current.pending = false;
      setArchiveConfirm(false);
      if (creation) navigate(`${listPath}/${saved.uid}`);
    } catch (cause) {
      const uncertain = !(cause instanceof ApiError) || cause.status >= 500;
      setError(`${cause instanceof Error ? cause.message : "Operation failed"}${uncertain ? creation ? " The save outcome is uncertain. Check the list for this code before creating another record." : " Reload the saved record before trying again." : ""}`);
      if (uncertain || cause instanceof ApiError && cause.status === 409) setBlocked(true);
    } finally { state.current.pending = false; setPending(false); }
  };
  const save = () => {
    const payload = Object.fromEntries(Object.entries(properties).map(([key, schema]) => [key, values[key] === "" && schema.anyOf?.some(item => item.type === "null") ? null : values[key]]));
    return perform(() => api.request<CatalogRecord>({ path: `${ROOT}/${info.key}/${record ? record.uid + "/" : ""}`, method: record ? "PUT" : "POST", body: { ...payload, ...(record ? { expected_version: record.version } : {}) } }), !record);
  };
  const archive = () => record ? perform(() => api.request<CatalogRecord>({ path: `${ROOT}/${info.key}/${record.uid}/${record.archived_at ? "restore" : "archive"}/`, method: "POST", body: { expected_version: record.version } })) : Promise.resolve();
  return <><ResourceDetailShell loading={loading} error={!record && uid !== "new" ? error || null : null}
    breadcrumbs={[{ id: info.key, label: info.label, onSelect: back }, { id: uid, label: record?.name ?? "New record" }]}
    headerActions={<><Button onClick={back}>Back to list</Button><Button onClick={() => { if (state.current.pending) return; const resume = () => { window.location.href = `/docs/catalog/${info.key}/`; }; if (state.current.dirty) setLeave({ resume }); else resume(); }}>Help</Button></>}
    summary={record ? <EntitySummary summary={{ entity: { id: record.uid, type: info.key, title: record.name }, badges: record.archived_at ? [{ key: "archived", label: "Archived", tone: "warning" }] : [], inline_fields: [{ key: "code", label: "Code", value: String(record.code) }, { key: "version", label: "Version", value: record.version }], highlight_fields: [], stats: [] }} /> : null}>
    {!loading && (uid === "new" || record) && <ApplicationPageStack>
      {error && <ApplicationCard><p role="alert">{error}</p>{blocked && record && <Button onClick={() => setReload(value => value + 1)}>Reload saved record</Button>}{blocked && !record && <Button onClick={back}>Check the list</Button>}</ApplicationCard>}
      <ApplicationCard header={<h2>{record ? "Record details" : `New ${info.key === "items" ? "product or service" : info.key === "units" ? "unit of measure" : info.key === "categories" ? "product category" : "unit group"}`}</h2>}><form onSubmit={event => { event.preventDefault(); void save(); }}><ApplicationPageStack>
        {Object.entries(properties).map(([key, original]) => {
          const schema = shape(original), label = labels[key] ?? original.title ?? key;
          const required = info.input_schema.required?.includes(key) ?? false;
          const fixed = !!record && (info.key === "units" ? ["group_uid", "factor", "is_reference", "rounding_increment"] : info.key === "items" ? ["kind", "unit_uid", "purchase_unit_uid"] : []).includes(key);
          const copy = fieldCopy[key];
          const examples = recordExamples[info.key];
          const placeholder = (key === "name" || key === "code" || key === "description" ? examples?.[key] : undefined) ?? copy?.placeholder;
          return <FormField key={key} label={label} help={copy?.help} required={required} disabled={!info.can_write || !!record?.archived_at || pending || blocked || fixed || key === "factor" && values.is_reference === true} description={fixed ? "This definition is fixed after creation. Create a new record to change it." : undefined}>
            {relations[key] ? <Reference api={api} resource={relations[key]} label={label} value={String(values[key] ?? "")} onChange={value => change(key, value)} optional={!required} excludeUid={key === "parent_uid" ? uid : undefined} /> : schema.enum ? <Choice label={label} value={String(values[key] ?? "")} onChange={value => change(key, value)} options={schema.enum.map(value => ({ value, label: value.charAt(0).toUpperCase() + value.slice(1) }))} /> : schema.type === "boolean" ? <Choice label={label} value={String(values[key] ?? false)} onChange={value => change(key, value === "true")} options={[{ value: "true", label: "Yes" }, { value: "false", label: "No" }]} /> : key.includes("description") ? <Textarea value={String(values[key] ?? "")} placeholder={placeholder} onChange={event => change(key, event.target.value)} maxLength={schema.maxLength} rows={3} /> : <Input value={String(values[key] ?? "")} placeholder={placeholder} onChange={event => change(key, event.target.value)} required={required} minLength={schema.minLength} maxLength={schema.maxLength} inputMode={["factor", "rounding_increment"].includes(key) ? "decimal" : undefined} />}
          </FormField>;
        })}
        {info.can_write && <Button variant="primary" type="submit" pending={pending} disabled={blocked || !!record?.archived_at}>Save record</Button>}
        {record && info.can_archive && <Button variant={record.archived_at ? "outline" : "danger"} disabled={blocked || dirty || pending} onClick={() => setArchiveConfirm(true)}>{record.archived_at ? "Restore record" : "Archive record"}</Button>}
      </ApplicationPageStack></form></ApplicationCard>
      {record && info.key === "units" && !record.archived_at && <Conversion api={api} unit={record} />}
    </ApplicationPageStack>}
  </ResourceDetailShell>
  <ResourceActionConfirmationDialog open={!!leave} title="Discard unsaved changes?" actionLabel="Discard changes" confirmButtonLabel="Discard and leave" confirmationValue="" onConfirmationValueChange={() => {}} onClose={() => setLeave(null)} onConfirm={() => { const intent = leave; state.current.dirty = false; setDirty(false); setLeave(null); intent?.resume(); }} description="Your unsaved changes will be lost." />
  <ResourceActionConfirmationDialog open={archiveConfirm} title={record?.archived_at ? "Restore this record?" : "Archive this record?"} actionLabel={record?.archived_at ? "Restore" : "Archive"} confirmButtonLabel={record?.archived_at ? "Restore" : "Archive"} confirmationValue="" onConfirmationValueChange={() => {}} onClose={() => { if (!pending) setArchiveConfirm(false); }} onConfirm={archive} pending={pending} confirmDisabled={blocked} error={error || undefined} description="Related active records may prevent this change. Your existing history is kept." />
  </>;
}
