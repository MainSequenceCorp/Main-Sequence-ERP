import { lazy, Suspense, useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Button, Input, Textarea } from "@dev-mainsequence/command-center-sdk/controls";
import { FormField } from "../../FormField";
import { ActivityIndicator } from "@dev-mainsequence/command-center-sdk/feedback";
import { API_ROOT, CrmApiError, type CrmApi } from "../api";
import { MarkdownContent } from "./MarkdownContent";
import { QuickAddModal } from "../records/QuickAddModal";
import { promptValidation, type Prompt, type PromptDraft } from "./types";

const RichMarkdownEditor = lazy(() => import("./RichMarkdownEditor"));
const toDraft = (item: Prompt | null): PromptDraft => ({ name: item?.name ?? "", description: item?.description ?? "", content_markdown: item?.content_markdown ?? "" });

export function PromptForm({ api, record, onSaved, onCancel }: {
  api: CrmApi; record: Prompt | null; onSaved: (item: Prompt) => void; onCancel: () => void;
}) {
  const [baseline, setBaseline] = useState(record);
  const [draft, setDraft] = useState(() => toDraft(record));
  const [mode, setMode] = useState<"formatted" | "source">("formatted");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [latest, setLatest] = useState<Prompt | null>(null);
  const [unsupported, setUnsupported] = useState(false);
  const [copied, setCopied] = useState(false);
  const [leaveIntent, setLeaveIntent] = useState<{ resume: () => void } | null>(null);
  const state = useRef({ dirty: false, pending: false });
  const id = useId();
  const dirty = JSON.stringify(draft) !== JSON.stringify(toDraft(baseline));
  state.current.dirty = dirty;
  // The ref also prevents two submissions before React commits the pending state.
  useEffect(() => {
    const leave = (event: Event) => {
      if (state.current.pending || state.current.dirty) {
        event.preventDefault();
        if (!state.current.pending) setLeaveIntent((event as CustomEvent<{ resume: () => void }>).detail);
      }
    };
    const unload = (event: BeforeUnloadEvent) => {
      if (state.current.dirty || state.current.pending) { event.preventDefault(); event.returnValue = ""; }
    };
    window.addEventListener("crm:before-navigate", leave);
    window.addEventListener("beforeunload", unload);
    return () => { window.removeEventListener("crm:before-navigate", leave); window.removeEventListener("beforeunload", unload); };
  }, []);
  const change = (key: keyof PromptDraft, value: string) => setDraft(previous => ({ ...previous, [key]: value }));
  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (state.current.pending || blocked) return;
    const invalid = promptValidation(draft);
    if (invalid) { setError(invalid); return; }
    state.current.pending = true; setPending(true); setError(null);
    const values = { ...draft, name: draft.name.trim(), description: draft.description || null };
    try {
      const saved = await api.request<Prompt>({ method: baseline ? "PATCH" : "POST",
        path: baseline ? `${API_ROOT}/prompts/${encodeURIComponent(baseline.uid)}/` : `${API_ROOT}/prompts/`,
        body: baseline ? { expected_version: baseline.version, changes: values } : values,
      });
      state.current.dirty = false; state.current.pending = false;
      onSaved(saved);
    } catch (cause) {
      if (cause instanceof CrmApiError && cause.status === 409) {
        setBlocked(true); setError("This prompt changed or was archived. Your draft is kept. Read the latest saved version before trying again.");
      } else if (!(cause instanceof CrmApiError) || cause.status >= 500) {
        setBlocked(true); setError("The save outcome is uncertain. Your draft is kept; do not repeat the write. Read the saved record (or check the list for a new prompt) first.");
      } else setError(cause.message);
    } finally { state.current.pending = false; setPending(false); }
  };
  const readLatest = async () => {
    if (!baseline || state.current.pending) return;
    state.current.pending = true; setPending(true);
    try { setLatest(await api.request<Prompt>({ path: `${API_ROOT}/prompts/${encodeURIComponent(baseline.uid)}/` })); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not read the saved prompt."); }
    finally { state.current.pending = false; setPending(false); }
  };
  return <form className="crm-prompt-form" onSubmit={save}>
    <FormField help="Give the prompt a name that makes its purpose clear in the prompt list." label="Name" required><Input placeholder="Account research brief" value={draft.name} maxLength={255} disabled={pending} onChange={event => change("name", event.target.value)} /></FormField>
    <FormField help="Explain when someone should use this prompt." label="Description"><Textarea placeholder="Summarize a company’s recent product launches before outreach." value={draft.description} maxLength={2000} rows={2} disabled={pending} onChange={event => change("description", event.target.value)} /></FormField>
    <div className="crm-prompt-actions" role="group" aria-label="Markdown editing mode">
      <Button aria-pressed={mode === "formatted"} disabled={pending || unsupported} onClick={() => setMode("formatted")}>Formatted</Button>
      <Button aria-pressed={mode === "source"} disabled={pending} onClick={() => setMode("source")}>Source</Button>
    </div>
    {unsupported && <p role="status">This Markdown needs source mode. Your original content is preserved.</p>}
    <FormField help="Write reusable instructions with headings or lists where useful." label={<span id={`${id}-label`}>Markdown content</span>} required description="Fixed Markdown. Variables and code are not executed. Maximum 64 KiB in UTF-8.">
      {mode === "source" ? <Textarea placeholder={"## Account brief\nSummarize the company and list three useful discovery questions."} className="crm-prompt-source" value={draft.content_markdown} rows={18} disabled={pending} onChange={event => change("content_markdown", event.target.value)} /> :
        <div role="group" aria-labelledby={`${id}-label`}>
          <span id={`${id}-help`} className="crm-prompt-sr-only">Formatted multiline Markdown editor. Fixed content only.</span>
          <Suspense fallback={<ActivityIndicator label="Loading Markdown editor" />}><RichMarkdownEditor
            key={baseline?.version ?? "new"}
            value={draft.content_markdown} disabled={pending} labelId={`${id}-label`} descriptionId={`${id}-help`}
            onChange={value => change("content_markdown", value)} onUnsupported={() => { setUnsupported(true); setMode("source"); }}
          /></Suspense>
        </div>}
    </FormField>
    {mode === "source" && <section aria-label="Markdown preview"><h2>Preview</h2><MarkdownContent markdown={draft.content_markdown} /></section>}
    {error && <p role="alert">{error}</p>}
    {latest && <section aria-label="Latest saved prompt" className="crm-prompt-review">
      <h2>Latest saved version {latest.version}{latest.archived_at ? " (archived)" : ""}</h2>
      <p>{latest.name} — {latest.description}</p><MarkdownContent markdown={latest.content_markdown} />
      <div className="crm-prompt-actions">
        <Button disabled={pending} onClick={() => { setBaseline(latest); setDraft(toDraft(latest)); setBlocked(false); setLatest(null); setError(null); setUnsupported(false); }}>Use saved content</Button>
        <Button disabled={pending || !!latest.archived_at} onClick={() => { setBaseline(latest); setBlocked(false); setLatest(null); setError("Draft kept. Saving now replaces the reviewed version with your draft."); }}>Keep draft against this version</Button>
      </div>
    </section>}
    <div className="crm-prompt-actions">
      <Button type="submit" variant="primary" disabled={pending || blocked || !!baseline?.archived_at || (!dirty && !!baseline)}>{pending ? "Saving…" : "Save prompt"}</Button>
      <Button disabled={pending} onClick={() => { if (dirty) setLeaveIntent({ resume: onCancel }); else onCancel(); }}>Cancel</Button>
      {blocked && baseline && <Button disabled={pending} onClick={() => void readLatest()}>Read latest saved version</Button>}
      {blocked && <Button disabled={pending} onClick={() => void navigator.clipboard.writeText(draft.content_markdown).then(() => setCopied(true), () => setError("Clipboard unavailable. Copy the Markdown from source mode."))}>{copied ? "Draft copied" : "Copy draft Markdown"}</Button>}
    </div>
    {leaveIntent && <QuickAddModal onClose={() => setLeaveIntent(null)}>
      <h2 id="crm-quick-add-heading">Discard unsaved prompt changes?</h2>
      <p>Your draft has not been saved.</p><div className="crm-prompt-actions">
        <Button onClick={() => setLeaveIntent(null)}>Keep editing</Button>
        <Button variant="danger" onClick={() => { state.current.dirty = false; const resume = leaveIntent.resume; setLeaveIntent(null); resume(); }}>Discard changes</Button>
      </div>
    </QuickAddModal>}
  </form>;
}
