import { useEffect, useMemo, useState } from "react";
import { Button } from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationPage, ApplicationPageHeader, ApplicationPageStack } from "@dev-mainsequence/command-center-sdk/layout";
import { EntitySummary, ResourceDetailShell, ResourceIconLabelCell, ResourceListPage } from "@dev-mainsequence/command-center-sdk/views";
import { API_ROOT, type CrmApi, createResourceDefinition } from "../api";
import type { Bootstrap } from "../models";
import { MarkdownContent } from "./MarkdownContent";
import { PromptForm } from "./PromptForm";
import { QuickAddModal } from "../crm-records/QuickAddModal";
import type { Prompt, PromptSummary } from "./types";
import "./prompts.css";

interface Props { api: CrmApi; bootstrap: Bootstrap; parts: string[]; navigate: (href: string) => void }
function PromptHelp() {
  return <Button onClick={() => window.open("/docs/prompts/", "_blank", "noopener,noreferrer")}>Prompt help</Button>;
}
export default function PromptsRoute({ api, bootstrap, parts, navigate }: Props) {
  const canCreate = bootstrap.capabilities.includes("crm.create");
  const [archived, setArchived] = useState("active");
  const definition = useMemo(() => createResourceDefinition<PromptSummary>(api, "prompts", "Prompts", [
    { id: "name", header: "Prompt", importance: "primary", sortableKey: "name", renderCell: item => <ResourceIconLabelCell label={item.name} /> },
    { id: "description", header: "Description", importance: "secondary", getValue: item => item.description },
    { id: "updated-at", header: "Updated", importance: "tertiary", sortableKey: "updated_at", renderCell: item => new Date(item.updated_at).toLocaleString() },
  ], "Prompt"), [api]);
  if (parts[1] === "new") return <ApplicationPage maxWidth="wide"><ApplicationPageHeader title="New prompt" description="Save reusable, fixed Markdown instructions." actions={<PromptHelp />} /><ApplicationPageStack>
    {canCreate ? <PromptForm api={api} record={null} onSaved={item => navigate(`/prompts/${item.uid}`)} onCancel={() => navigate("/prompts")} /> : <p role="alert">You do not have permission to create prompts.</p>}
  </ApplicationPageStack></ApplicationPage>;
  if (parts[1]) return <PromptDetail api={api} bootstrap={bootstrap} uid={parts[1]} navigate={navigate} />;
  return <ApplicationPage maxWidth="full"><ApplicationPageStack><ResourceListPage definition={definition}
    headerAccessory={<PromptHelp />}
    pageSize={50} filters={{ archived: archived === "archived" }} searchable refreshable tablePresentation="auto"
    searchPlaceholder="Search prompt names and descriptions" emptyContent={archived === "archived" ? "No archived prompts." : "No prompts yet. Create a prompt to save Markdown instructions."}
    filterDefinitions={[{ id: "archived", label: "Status", value: archived, options: [{ value: "active", label: "Active" }, { value: "archived", label: "Archived" }], onChange: setArchived }]}
    primaryActions={canCreate ? [{ id: "create", label: "New prompt", tone: "primary", onSelect: () => navigate("/prompts/new") }] : []}
    navigation={{ open: intent => navigate(`/prompts/${encodeURIComponent(String(intent.uid))}`) }}
  /></ApplicationPageStack></ApplicationPage>;
}

function PromptDetail({ api, bootstrap, uid, navigate }: Omit<Props, "parts"> & { uid: string }) {
  const [item, setItem] = useState<Prompt | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState("view");
  const [editing, setEditing] = useState(false);
  const [pending, setPending] = useState(false);
  const [copied, setCopied] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [writeBlocked, setWriteBlocked] = useState(false);
  const path = `${API_ROOT}/prompts/${encodeURIComponent(uid)}/`;
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError(null);
    api.request<Prompt>({ path, signal: controller.signal }).then(next => { if (!controller.signal.aborted) { setItem(next); setWriteBlocked(false); } })
      .catch(cause => { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Could not load prompt."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [api, path, refresh]);
  const archive = async () => {
    if (!item || pending || writeBlocked) return;
    setConfirmArchive(false);
    setPending(true); setError(null);
    try { setItem(await api.request<Prompt>({ method: "POST", path: `${path}${item.archived_at ? "restore" : "archive"}/`, body: { expected_version: item.version } })); }
    catch (cause) { setWriteBlocked(true); setError(`${cause instanceof Error ? cause.message : "Operation failed."} Read the saved version before trying again.`); }
    finally { setPending(false); }
  };
  const summary = item ? <EntitySummary summary={{ entity: { id: item.uid, type: "prompt", title: item.name },
    badges: item.archived_at ? [{ key: "archived", label: "Archived", tone: "warning" }] : [],
    inline_fields: [{ key: "description", label: "Description", value: item.description ?? "—" }, { key: "updated", label: "Updated", value: new Date(item.updated_at).toLocaleString() }],
    highlight_fields: [], stats: [],
  }} /> : null;
  return <ApplicationPage maxWidth="wide"><ApplicationPageStack><ResourceDetailShell loading={loading} error={error}
    breadcrumbs={[{ id: "prompts", label: "Prompts", onSelect: () => navigate("/prompts") }, ...(item ? [{ id: uid, label: item.name }] : [])]}
    summary={summary} activeTabId={editing ? "edit" : tab}
    tabs={editing ? [{ id: "edit", label: "Edit" }] : [{ id: "view", label: "Prompt" }, { id: "source", label: "Markdown source" }]}
    onTabChange={setTab} headerActions={!editing && item ? <div className="crm-prompt-actions">
      <PromptHelp />
      <Button disabled={pending || loading} onClick={() => void navigator.clipboard.writeText(item.content_markdown).then(() => setCopied(true), () => setError("Clipboard unavailable. Copy the text from Markdown source."))}>{copied ? "Markdown copied" : "Copy Markdown"}</Button>
      {!item.archived_at && bootstrap.capabilities.includes("crm.edit") && <Button disabled={pending || loading} onClick={() => setEditing(true)}>Edit prompt</Button>}
      {bootstrap.capabilities.includes("crm.archive") && <Button disabled={pending || loading || writeBlocked} onClick={() => setConfirmArchive(true)}>{item.archived_at ? "Restore prompt" : "Archive prompt"}</Button>}
      <Button disabled={pending} onClick={() => setRefresh(value => value + 1)}>Read saved version</Button>
    </div> : <PromptHelp />}>
    {item && (editing ? <PromptForm key={item.version} api={api} record={item}
      onSaved={saved => { setItem(saved); setEditing(false); setError(null); }} onCancel={() => setEditing(false)} /> :
      tab === "source" ? <pre className="crm-prompt-source-view">{item.content_markdown}</pre> : <MarkdownContent markdown={item.content_markdown} />)}
  </ResourceDetailShell>
    {confirmArchive && item && <QuickAddModal onClose={() => setConfirmArchive(false)}>
      <h2 id="crm-quick-add-heading">{item.archived_at ? "Restore prompt?" : "Archive prompt?"}</h2>
      <p>{item.archived_at ? "The prompt will return to the active list." : "The prompt will leave the active list. Its Markdown is kept and can be restored."}</p>
      <div className="crm-prompt-actions"><Button onClick={() => setConfirmArchive(false)}>Cancel</Button>
        <Button variant="primary" disabled={pending || writeBlocked} onClick={() => void archive()}>{item.archived_at ? "Restore" : "Archive"}</Button></div>
    </QuickAddModal>}
  </ApplicationPageStack></ApplicationPage>;
}
