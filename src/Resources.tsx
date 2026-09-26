import { useEffect, useMemo, useState } from "react";
import { ApplicationPage, ApplicationPageStack } from "@dev-mainsequence/command-center-sdk/layout";
import { EntitySummary, ResourceDetailShell, ResourceIconLabelCell, ResourceListPage, ResourceStatusCell } from "@dev-mainsequence/command-center-sdk/views";
import type { ResourceApplicationDefinition } from "@dev-mainsequence/command-center-sdk/resource";
import { API_ROOT, CrmApi, createResourceDefinition, type CrmRecord } from "./api";
import type { Bootstrap } from "./models";

type Resource = "contacts" | "companies" | "deals" | "tasks" | "notes" | "tags" | "activity";
interface Props { api: CrmApi; bootstrap: Bootstrap; parts: string[]; navigate: (href: string) => void }
const labels: Record<Resource, string> = { contacts: "Contacts", companies: "Companies", deals: "Deals", tasks: "Tasks", notes: "Notes", tags: "Tags", activity: "Activity" };
const itemLabels: Record<Resource, string> = { contacts: "Contact", companies: "Company", deals: "Deal", tasks: "Task", notes: "Note", tags: "Tag", activity: "Activity" };
const value = (item: CrmRecord, key: string) => item[key] == null ? "—" : String(item[key]);
const date = (input: unknown) => typeof input === "string" && input ? new Date(input).toLocaleDateString() : "—";

function columns(resource: Resource): ResourceApplicationDefinition<CrmRecord, string>["columns"] {
  const identity = (label: (item: CrmRecord) => string, meta?: (item: CrmRecord) => string) => ({ id: "identity", header: itemLabels[resource], importance: "primary" as const, renderCell: (item: CrmRecord) => <ResourceIconLabelCell label={label(item)} meta={meta?.(item)} /> });
  switch (resource) {
    case "contacts": return [identity(item => value(item, "display_name"), item => value(item, "title")), { id: "company", header: "Company", importance: "secondary", getValue: item => item.company_name }, { id: "status", header: "Status", importance: "secondary", renderCell: item => <ResourceStatusCell label={value(item, "status_key")} /> }, { id: "last", header: "Last interaction", importance: "tertiary", renderCell: item => date(item.last_seen) }];
    case "companies": return [identity(item => value(item, "name")), { id: "sector", header: "Sector", importance: "secondary", getValue: item => item.sector_key }, { id: "contacts", header: "Contacts", importance: "secondary", getValue: item => item.contact_count }];
    case "deals": return [identity(item => value(item, "name")), { id: "stage", header: "Stage", importance: "secondary", getValue: item => item.stage_uid }, { id: "amount", header: "Amount", importance: "secondary", renderCell: item => `${value(item, "amount")} ${value(item, "currency")}` }, { id: "close", header: "Expected close", importance: "tertiary", renderCell: item => date(item.expected_closing_date) }];
    case "tasks": return [identity(item => value(item, "text")), { id: "due", header: "Due", importance: "secondary", renderCell: item => date(item.due_at) }, { id: "status", header: "Status", importance: "secondary", renderCell: item => <ResourceStatusCell label={item.completed_at ? "Done" : "Open"} tone={item.completed_at ? "success" : "warning"} /> }];
    case "notes": return [identity(item => value(item, "text")), { id: "occurred", header: "Occurred", importance: "secondary", renderCell: item => date(item.occurred_at) }];
    case "tags": return [identity(item => value(item, "name"))];
    case "activity": return [identity(item => value(item, "summary")), { id: "occurred", header: "When", importance: "secondary", renderCell: item => date(item.occurred_at) }];
  }
}

export function ResourceCollection({ api, resource, navigate, filters, embedded = false }: { api: CrmApi; resource: Resource; navigate: Props["navigate"]; filters?: Record<string, unknown>; embedded?: boolean }) {
  const definition = useMemo(() => createResourceDefinition<CrmRecord>(api, resource, labels[resource], columns(resource), itemLabels[resource]), [api, resource]);
  return <ResourceListPage definition={definition} embedded={embedded} emptyContent={`No ${labels[resource].toLowerCase()} are available in this CRM.`} filters={filters} pageSize={25} searchPlaceholder={`Search ${labels[resource].toLowerCase()}`} tablePresentation="auto" searchable refreshable navigation={{ open: intent => navigate(`/${intent.resource}/${intent.uid}`) }} />;
}

function DetailPage({ api, resource, uid, navigate }: { api: CrmApi; resource: Resource; uid: string; navigate: Props["navigate"] }) {
  const [item, setItem] = useState<CrmRecord | null>(null); const [error, setError] = useState<string | null>(null); const [loading, setLoading] = useState(true); const [tab, setTab] = useState("overview");
  useEffect(() => { const controller = new AbortController(); setLoading(true); api.request<CrmRecord>({ path: `${API_ROOT}/${resource}/${encodeURIComponent(uid)}/`, signal: controller.signal }).then(setItem).catch(cause => { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Record load failed."); }).finally(() => { if (!controller.signal.aborted) setLoading(false); }); return () => controller.abort(); }, [api, resource, uid]);
  const relationTabs = resource === "contacts" ? ["overview", "notes", "tasks", "deals", "activity"] : resource === "companies" ? ["overview", "contacts", "deals", "activity"] : resource === "deals" ? ["overview", "notes", "activity"] : ["overview"];
  const summary = item ? <EntitySummary summary={{ entity: { id: item.uid, type: resource, title: String(item.display_name ?? item.name ?? item.text ?? item.summary ?? "Record") }, badges: item.archived_at ? [{ key: "archived", label: "Archived", tone: "warning" }] : [], inline_fields: [{ key: "owner", label: "Owner", value: item.owner_uid ?? "—" }, { key: "company", label: "Company", value: item.company_name ?? item.company_uid ?? "—" }], highlight_fields: [], stats: resource === "contacts" ? [{ key: "tasks", label: "Open tasks", display: String(item.open_task_count ?? 0), value: item.open_task_count ?? 0 }] : [] }} /> : null;
  const wireEntity: Partial<Record<Resource, string>> = { contacts: "contact", companies: "company", deals: "deal", tasks: "task", notes: "note", tags: "tag" };
  const filters = tab === "activity" ? { entity_type: wireEntity[resource], entity_uid: uid } : { [resource === "companies" ? "company_uid" : resource === "contacts" ? "contact_uid" : "deal_uid"]: uid };
  return <ApplicationPage className="crm-detail-page" maxWidth="wide"><ApplicationPageStack><ResourceDetailShell loading={loading} error={error} breadcrumbs={[{ id: resource, label: labels[resource], onSelect: () => navigate(`/${resource}`) }]} summary={summary} tabs={relationTabs.map(id => ({ id, label: id.charAt(0).toUpperCase() + id.slice(1) }))} activeTabId={tab} onTabChange={setTab}>{tab !== "overview" && item && <ResourceCollection api={api} resource={tab as Resource} navigate={navigate} embedded filters={filters} />}</ResourceDetailShell></ApplicationPageStack></ApplicationPage>;
}

export function ResourceRoute({ api, bootstrap: _bootstrap, parts, navigate }: Props) {
  const resource = (Object.hasOwn(labels, parts[0]) ? parts[0] : "contacts") as Resource;
  return parts[1] && parts[1] !== "new" ? <DetailPage api={api} resource={resource} uid={parts[1]} navigate={navigate} /> : <ApplicationPage className="crm-resource-page" maxWidth="full">
    <ApplicationPageStack><ResourceCollection api={api} resource={resource} navigate={navigate} /></ApplicationPageStack>
  </ApplicationPage>;
}
