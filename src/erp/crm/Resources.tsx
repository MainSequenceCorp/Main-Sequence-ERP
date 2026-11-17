import { SharedIdentityLink } from "./SharedIdentity";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@dev-mainsequence/command-center-sdk/controls";
import { EmailCollection } from "./emails/EmailCollection";
import { safeEmailUrl } from "./emails/types";
import { MarkdownContent } from "./prompts/MarkdownContent";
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

function DetailPage({ api, resource, uid, navigate, bootstrap }: { api: CrmApi; resource: Resource; uid: string; navigate: Props["navigate"]; bootstrap: Bootstrap }) {
  const [item, setItem] = useState<CrmRecord | null>(null); const [error, setError] = useState<string | null>(null); const [loading, setLoading] = useState(true); const [tab, setTab] = useState("overview");
  useEffect(() => { const controller = new AbortController(); setLoading(true); api.request<CrmRecord>({ path: `${API_ROOT}/${resource}/${encodeURIComponent(uid)}/`, signal: controller.signal }).then(setItem).catch(cause => { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Record load failed."); }).finally(() => { if (!controller.signal.aborted) setLoading(false); }); return () => controller.abort(); }, [api, resource, uid]);
  const relationTabs = resource === "contacts" ? ["overview", "emails", "notes", "tasks", "deals", "activity"] : resource === "companies" ? ["overview", "contacts", "deals", "activity"] : resource === "deals" ? ["overview", "emails", "notes", "activity"] : ["overview"];
  const summary = item ? <EntitySummary summary={{ entity: { id: item.uid, type: resource, title: String(item.display_name ?? item.name ?? item.text ?? item.summary ?? "Record") }, badges: item.archived_at ? [{ key: "archived", label: "Archived", tone: "warning" }] : [], inline_fields: [{ key: "owner", label: "Owner", value: item.owner_uid ?? "—" }, { key: "company", label: "Company", value: item.company_name ?? item.company_uid ?? "—" }], highlight_fields: [], stats: resource === "contacts" ? [{ key: "tasks", label: "Open tasks", display: String(item.open_task_count ?? 0), value: item.open_task_count ?? 0 }] : [] }} /> : null;
  const wireEntity: Partial<Record<Resource, string>> = { contacts: "contact", companies: "company", deals: "deal", tasks: "task", notes: "note", tags: "tag" };
  const filters = tab === "activity" ? { entity_type: wireEntity[resource], entity_uid: uid } : { [resource === "companies" ? "company_uid" : resource === "contacts" ? "contact_uid" : "deal_uid"]: uid };
  return <ApplicationPage className="crm-detail-page" maxWidth="wide"><ApplicationPageStack><ResourceDetailShell headerActions={item&&(resource==="contacts"||resource==="companies")?<SharedIdentityLink api={api} uid={item.uid} navigate={navigate}/>:undefined} loading={loading} error={error} breadcrumbs={[{ id: resource, label: labels[resource], onSelect: () => navigate(`/${resource}`) }]} summary={summary} tabs={relationTabs.map(id => ({ id, label: id.charAt(0).toUpperCase() + id.slice(1) }))} activeTabId={tab} onTabChange={setTab}>{item && (tab === "emails" ? <EmailCollection api={api} navigate={navigate} embedded filters={filters} /> : tab !== "overview" ? <ResourceCollection api={api} resource={tab as Resource} navigate={navigate} embedded filters={filters} /> : resource === "contacts" || resource === "companies" ? <dl>
      {Object.entries(resource === "contacts" ? { "Name": item.display_name, "Job title": item.title, "Company": item.company_name, "Status": item.status_key, "Emails": Array.isArray(item.emails) ? item.emails.map((entry: { email: string; type: string }) => `${entry.email} (${entry.type})`).join(" · ") : "", "Phones": Array.isArray(item.phones) ? item.phones.map((entry: { number: string; type: string }) => `${entry.number} (${entry.type})`).join(" · ") : "" } : { "Name": item.name, "Website": item.website, "Phone": item.phone_number, "City": item.city, "Country": item.country }).map(([label, content]) => <div key={label}><dt>{label}</dt><dd>{content == null || content === "" ? "Not recorded" : String(content)}</dd></div>)}
    </dl> : resource === "tasks" ? <TaskBody api={api} item={item} onChanged={setItem} canEdit={bootstrap.capabilities.includes("crm.edit")} /> : resource === "notes" ? <><MarkdownContent markdown={String(item.text ?? "")} />{Array.isArray(item.attachment_refs) && item.attachment_refs.map((ref: { url?: string; title?: string }, index: number) => { const href = safeEmailUrl(ref.url ?? null); return href ? <p key={index}><a href={href} target="_blank" rel="noopener noreferrer">{ref.title || "External attachment"}</a></p> : null; })}</> : null)}</ResourceDetailShell></ApplicationPageStack></ApplicationPage>;
}

export function ResourceRoute({ api, bootstrap, parts, navigate }: Props) {
  const resource = (Object.hasOwn(labels, parts[0]) ? parts[0] : "contacts") as Resource;
  return parts[1] && parts[1] !== "new" ? <DetailPage api={api} bootstrap={bootstrap} resource={resource} uid={parts[1]} navigate={navigate} /> : <ApplicationPage className="crm-resource-page" maxWidth="full">
    <ApplicationPageStack><ResourceCollection api={api} resource={resource} navigate={navigate} /></ApplicationPageStack>
  </ApplicationPage>;
}

function TaskBody({ api, item, onChanged, canEdit }: { api: CrmApi; item: CrmRecord; onChanged: (item: CrmRecord) => void; canEdit: boolean }) {
  const [pending, setPending] = useState(false), [blocked, setBlocked] = useState(false), [error, setError] = useState<string | null>(null);
  const complete = async () => {
    if (pending || blocked) return; setPending(true);
    try { onChanged(await api.request<CrmRecord>({ method: "POST", path: `${API_ROOT}/tasks/${item.uid}/${item.completed_at ? "reopen" : "complete"}/`, body: { expected_version: item.version } })); }
    catch (cause) { setBlocked(true); setError(`${cause instanceof Error ? cause.message : "Task update failed."} Refresh this page to read the saved state before retrying.`); }
    finally { setPending(false); }
  };
  return <div className="crm-email-content"><p>{String(item.text ?? "")}</p><dl><dt>Due</dt><dd>{date(item.due_at)}</dd><dt>Status</dt><dd>{item.completed_at ? "Done" : "Open"}</dd></dl>
    <p><a href={`/contacts/${String(item.contact_uid)}`}>Open Contact</a></p>
    {typeof item.source_email_message_uid === "string" && <p><a href={`/emails/${item.source_email_message_uid}`}>Read source email</a></p>}
    {error && <p role="alert">{error}</p>}<Button pending={pending} disabled={blocked || !canEdit} onClick={() => void complete()}>{item.completed_at ? "Reopen Task" : "Complete Task"}</Button>
  </div>;
}
