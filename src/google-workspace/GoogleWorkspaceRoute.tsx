import { useEffect, useState, type FormEvent } from "react";
import { Button, Field, Input } from "@dev-mainsequence/command-center-sdk/controls";
import { ActivityIndicator } from "@dev-mainsequence/command-center-sdk/feedback";
import { ApplicationCard, ApplicationPage, ApplicationPageHeader, ApplicationPageStack } from "@dev-mainsequence/command-center-sdk/layout";
import { API_ROOT, EXTENSIONS_API_ROOT, type CrmApi } from "../api";
import type { Bootstrap } from "../models";
import { QuickAddModal } from "../crm-records/QuickAddModal";

type Source = "contacts" | "gmail" | "calendar";
type Action = "create" | "link" | "update" | "skip";
interface Connection { uid: string; display_email: string; granted_sources: Source[]; status: string; version: number }
interface Candidate {
  source: Source;
  first_name?: string | null; last_name?: string | null; email?: string | null;
  emails?: string[]; phones?: string[];
  subject?: string; scheduled_at?: string; end_at?: string | null; time_zone?: string | null;
  organizer?: string | null; attendees?: (string | null)[]; status?: string;
}
interface PreviewItem {
  candidate: Candidate;
  preview_token: string;
  existing_target_uid: string | null;
  existing_target_version: number | null;
  existing_company_uid: string | null;
  existing_target_archived: boolean;
  matches: { uid: string; name: string; version: number }[];
}
interface PreviewResult { items: PreviewItem[]; next_page_token: string | null }
interface Calendar { id: string; summary: string; primary: boolean }
interface ContactFields {
  first_name: string | null; last_name: string | null; title: string | null;
  emails: { email: string; type: "other" }[];
  phones: { number: string; type: "other" }[];
}

const sourceLabels: Record<Source, string> = { contacts: "Google Contacts", gmail: "Gmail correspondents", calendar: "Calendar meetings" };
const selectClass = "cc-control cc-input";
const message = (cause: unknown) => cause instanceof Error ? cause.message : "The Google Workspace request failed.";
const toUtc = (local: string) => new Date(local).toISOString();
const localInput = (date: Date) => new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
// CrmApi is scoped to one signed-in CRM session. Share this read across source
// pages and React development remounts without sharing it across users.
const connectionReads = new WeakMap<CrmApi, Promise<Connection | null>>();
function connectionFor(api: CrmApi, refresh = false): Promise<Connection | null> {
  if (refresh) connectionReads.delete(api);
  let read = connectionReads.get(api);
  if (!read) {
    read = api.request<{ items: Connection[] }>({ path: `${EXTENSIONS_API_ROOT}/google/connections/` })
      .then(result => result.items[0] ?? null)
      .catch(cause => { connectionReads.delete(api); throw cause; });
    connectionReads.set(api, read);
  }
  return read;
}
function pendingAttempt(key: string): string | null {
  try {
    const value = JSON.parse(window.sessionStorage.getItem(key) ?? "null") as { uid?: unknown; expiresAt?: unknown } | null;
    if (typeof value?.uid === "string" && typeof value.expiresAt === "number" && value.expiresAt > Date.now()) return value.uid;
  } catch { /* Ignore a stale or malformed browser value. */ }
  window.sessionStorage.removeItem(key);
  return null;
}

function ContactCreateModal({ candidate, busy, error, onClose, onSave }: {
  candidate: Candidate; busy: boolean; error: string | null; onClose: () => void;
  onSave: (fields: ContactFields) => Promise<boolean>;
}) {
  const [firstName, setFirstName] = useState(candidate.first_name ?? "");
  const [lastName, setLastName] = useState(candidate.last_name ?? "");
  const [title, setTitle] = useState("");
  const [emails, setEmails] = useState<string[]>(candidate.emails?.length ? candidate.emails : candidate.email ? [candidate.email] : []);
  const [phones, setPhones] = useState<string[]>(candidate.phones ?? []);
  const [validation, setValidation] = useState<string | null>(null);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const cleanedEmails = emails.map(value => value.trim()).filter(Boolean);
    const cleanedPhones = phones.map(value => value.trim()).filter(Boolean);
    if (!firstName.trim() && !lastName.trim() && !cleanedEmails.length) {
      setValidation("Enter a name or at least one email address."); return;
    }
    if (new Set(cleanedEmails.map(value => value.toLowerCase())).size !== cleanedEmails.length) {
      setValidation("Contact email addresses must be unique."); return;
    }
    setValidation(null);
    const saved = await onSave({
      first_name: firstName.trim() || null, last_name: lastName.trim() || null, title: title.trim() || null,
      emails: cleanedEmails.map(email => ({ email, type: "other" })),
      phones: cleanedPhones.map(number => ({ number, type: "other" })),
    });
    if (saved) onClose();
  };
  return <QuickAddModal onClose={onClose}>
    <form className="google-contact-form" onSubmit={event => void submit(event)}>
      <header className="google-contact-form__header">
        <h2 id="crm-quick-add-heading">Create CRM Contact</h2>
        <p>Review the Google details before saving this Contact to CRM.</p>
      </header>
      {validation || error ? <p className="google-contact-form__error" role="alert">{validation || error}</p> : null}
      <div className="google-contact-form__fields">
        <div className="google-contact-form__name">
          <Field label="First name"><Input value={firstName} maxLength={255} onChange={event => setFirstName(event.target.value)} /></Field>
          <Field label="Last name"><Input value={lastName} maxLength={255} onChange={event => setLastName(event.target.value)} /></Field>
        </div>
        <Field label="Title"><Input value={title} maxLength={255} onChange={event => setTitle(event.target.value)} /></Field>
        <div className="google-contact-form__methods">
          {emails.map((email, index) => <div className="google-contact-form__method" key={`email-${index}`}>
            <Field label={`Email ${index + 1}`}>
              <Input type="email" value={email} onChange={event => setEmails(current => current.map((value, at) => at === index ? event.target.value : value))} />
            </Field>
            <Button aria-label={`Remove email ${index + 1}`} size="small" type="button" variant="ghost" onClick={() => setEmails(current => current.filter((_, at) => at !== index))}>Remove</Button>
          </div>)}
          <Button className="google-contact-form__add" type="button" variant="secondary" onClick={() => setEmails(current => [...current, ""])}>Add email</Button>
        </div>
        <div className="google-contact-form__methods">
          {phones.map((phone, index) => <div className="google-contact-form__method" key={`phone-${index}`}>
            <Field label={`Phone ${index + 1}`}>
              <Input value={phone} maxLength={100} onChange={event => setPhones(current => current.map((value, at) => at === index ? event.target.value : value))} />
            </Field>
            <Button aria-label={`Remove phone ${index + 1}`} size="small" type="button" variant="ghost" onClick={() => setPhones(current => current.filter((_, at) => at !== index))}>Remove</Button>
          </div>)}
          <Button className="google-contact-form__add" type="button" variant="secondary" onClick={() => setPhones(current => [...current, ""])}>Add phone</Button>
        </div>
      </div>
      <footer className="crm-quick-add-actions">
        <Button type="button" variant="secondary" disabled={busy} onClick={onClose}>Cancel</Button>
        <Button type="submit" variant="primary" pending={busy}>{busy ? "Creating Contact…" : "Create Contact"}</Button>
      </footer>
    </form>
  </QuickAddModal>;
}

export function GoogleWorkspaceRoute({ api, bootstrap, source }: { api: CrmApi; bootstrap: Bootstrap; source: Source }) {
  const attemptKey = `crm.google.oauth.attempt.${bootstrap.current_user.uid}.${source}`;
  const [connection, setConnection] = useState<Connection | null>(null);
  const [attemptUid, setAttemptUid] = useState<string | null>(null);
  const [statusCheck, setStatusCheck] = useState(0);
  const [authorizationUrl, setAuthorizationUrl] = useState<string | null>(null);
  const [calendars, setCalendars] = useState<Calendar[]>([]);
  const [calendarId, setCalendarId] = useState("primary");
  const [gmailQuery, setGmailQuery] = useState("in:anywhere");
  const [resultSearch, setResultSearch] = useState("");
  const [timeMin, setTimeMin] = useState(() => localInput(new Date(Date.now() - 7 * 86_400_000)));
  const [timeMax, setTimeMax] = useState(() => localInput(new Date()));
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [companies, setCompanies] = useState<{ uid: string; name: string }[]>([]);
  const [choices, setChoices] = useState<Record<string, { action: Action; target_uid?: string; company_uid?: string; subject?: string; status?: "planned" | "completed" | "cancelled" }>>({});
  const [rowResults, setRowResults] = useState<Record<string, string>>({});
  const [createdTargets, setCreatedTargets] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [editingContact, setEditingContact] = useState<PreviewItem | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const reloadConnection = async () => {
    setConnection(await connectionFor(api, true));
  };

  useEffect(() => { setAttemptUid(pendingAttempt(attemptKey)); }, [attemptKey]);
  useEffect(() => {
    let active = true;
    void connectionFor(api).then(value => { if (active) setConnection(value); })
      .catch(cause => { if (active) setError(message(cause)); });
    return () => { active = false; };
  }, [api]);
  useEffect(() => {
    if (!attemptUid) return;
    let active = true;
    let inFlight = false;
    let timer: number | undefined;
    let requestController: AbortController | null = null;
    const schedule = () => {
      if (active && !inFlight && timer === undefined && document.visibilityState === "visible") {
        timer = window.setTimeout(() => { timer = undefined; void poll(); }, 0);
      }
    };
    const poll = async () => {
      if (!active || inFlight) return;
      if (!pendingAttempt(attemptKey)) {
        setAttemptUid(null); setAuthorizationUrl(null);
        setError("Google authorization expired. Start again.");
        return;
      }
      inFlight = true;
      requestController = new AbortController();
      try {
        const result = await api.request<{ status: string; completion_handle?: string }>({ path: `${EXTENSIONS_API_ROOT}/google/oauth/attempts/${attemptUid}/`, signal: AbortSignal.any([requestController.signal, AbortSignal.timeout(30_000)]) });
        if (!active) return;
        setError(null);
        if (result.status === "ready" && result.completion_handle) {
          let connected: Connection | undefined;
          try {
            connected = await api.request<Connection>({ method: "POST", path: `${EXTENSIONS_API_ROOT}/google/oauth/complete/`, body: { completion_handle: result.completion_handle }, signal: AbortSignal.timeout(75_000) });
          } catch {
            // Completion may have committed before its response was lost. Read state
            // before offering another attempt; never replay the write blindly.
            try {
              const current = await api.request<{ items: Connection[] }>({ path: `${EXTENSIONS_API_ROOT}/google/connections/`, signal: AbortSignal.timeout(10_000) });
              connected = current.items.find(item => item.status === "connected" && item.granted_sources.includes(source));
            } catch { /* The user can refresh once the local API responds. */ }
            if (!connected && active) {
              window.sessionStorage.removeItem(attemptKey);
              setAttemptUid(null); setAuthorizationUrl(null);
              setError("Google approved access, but CRM could not confirm the connection. Refresh this page before trying again.");
            }
          }
          if (!active) return;
          if (connected) {
            window.sessionStorage.removeItem(attemptKey);
            connectionReads.set(api, Promise.resolve(connected));
            setConnection(connected); setAttemptUid(null); setAuthorizationUrl(null);
            setNotice(`${connected.display_email} is connected. Review source items before importing.`);
          }
        } else if (result.status === "completed") {
          await reloadConnection();
          if (!active) return;
          window.sessionStorage.removeItem(attemptKey);
          setAttemptUid(null); setAuthorizationUrl(null);
        } else if (result.status === "expired") {
          window.sessionStorage.removeItem(attemptKey);
          setAttemptUid(null); setAuthorizationUrl(null);
          setError("Google authorization expired. Start again.");
        } else if (result.status === "failed") {
          window.sessionStorage.removeItem(attemptKey);
          setAttemptUid(null); setAuthorizationUrl(null);
          setError("Google authorization did not finish. Start again.");
        }
      } catch (cause) {
        if (active && document.visibilityState === "visible") setError(`Google connection status failed: ${message(cause)} Use Check connection to try again.`);
      } finally {
        requestController = null;
        inFlight = false;
      }
    };
    const onVisibilityChange = () => {
      window.clearTimeout(timer);
      timer = undefined;
      if (document.visibilityState === "visible") schedule();
      else requestController?.abort();
    };
    const onFocus = () => schedule();
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("focus", onFocus);
    schedule();
    return () => { active = false; window.clearTimeout(timer); requestController?.abort(); document.removeEventListener("visibilitychange", onVisibilityChange); window.removeEventListener("focus", onFocus); };
  }, [api, attemptUid, attemptKey, statusCheck]);

  const start = async () => {
    const authorizationWindow = window.open("about:blank", "_blank");
    const timeout = AbortSignal.timeout(75_000);
    if (authorizationWindow) {
      authorizationWindow.opener = null;
      authorizationWindow.document.title = "Connecting Google Workspace";
      authorizationWindow.document.body.textContent = "Waiting for the CRM API to prepare Google authorization…";
    }
    setBusy(true); setError(null); setNotice(null); setAuthorizationUrl(null);
    try {
      const result = await api.request<{ authorization_url: string; attempt_uid: string }>({ method: "POST", path: `${EXTENSIONS_API_ROOT}/google/oauth/start/`, body: { source }, signal: timeout });
      window.sessionStorage.setItem(attemptKey, JSON.stringify({ uid: result.attempt_uid, expiresAt: Date.now() + 600_000 }));
      setAuthorizationUrl(result.authorization_url); setAttemptUid(result.attempt_uid);
      if (authorizationWindow) authorizationWindow.location.replace(result.authorization_url);
    } catch (cause) {
      authorizationWindow?.close();
      setError(timeout.aborted ? "The CRM API did not respond. Check the local Main Sequence sign-in and API connection, then try again." : message(cause));
    } finally { setBusy(false); }
  };

  const disconnect = async () => {
    if (!connection) return;
    setBusy(true); setError(null);
    try {
      const result = await api.request<{ google_revoked: boolean }>({ method: "POST", path: `${EXTENSIONS_API_ROOT}/google/connections/${connection.uid}/disconnect/` });
      await reloadConnection(); setPreview(null);
      setNotice(result.google_revoked ? "Google account disconnected." : "Local access removed. Check Google account permissions if the grant still appears there.");
    } catch (cause) { setError(message(cause)); } finally { setBusy(false); }
  };

  const loadPreview = async (event?: FormEvent, pageToken?: string) => {
    event?.preventDefault();
    setBusy(true); setPreviewLoading(true); setError(null); setNotice(null);
    setPreview(null);
    try {
      const body = {
        source,
        ...(pageToken ? { page_token: pageToken } : {}),
        ...(source === "gmail" ? { gmail_query: gmailQuery.trim(), time_min: toUtc(timeMin), time_max: toUtc(timeMax) } : {}),
        ...(source === "calendar" ? { calendar_id: calendarId, time_min: toUtc(timeMin), time_max: toUtc(timeMax) } : {}),
      };
      const result = await api.request<PreviewResult>({ method: "POST", path: `${EXTENSIONS_API_ROOT}/google/preview/`, body, signal: AbortSignal.timeout(120_000) });
      setPreview(result); setResultSearch(""); setChoices({}); setRowResults({}); setCreatedTargets({});
      if (source === "calendar" && result.items.length && !companies.length) {
        try {
          const companyResult = await api.request<{ items: { uid: string; name: string }[] }>({ path: `${API_ROOT}/companies/`, query: { page_index: 0, page_size: 100 } });
          setCompanies(companyResult.items);
        } catch (cause) { setError(`Meetings loaded, but CRM Companies could not be listed: ${message(cause)}`); }
      }
    } catch (cause) { setError(message(cause)); } finally { setBusy(false); setPreviewLoading(false); }
  };

  const loadCalendars = async () => {
    setBusy(true); setError(null);
    try {
      const result = await api.request<{ items: Calendar[] }>({ path: `${EXTENSIONS_API_ROOT}/google/calendars/`, signal: AbortSignal.timeout(30_000) });
      setCalendars(result.items); setCalendarId(current => current || result.items[0]?.id || "primary");
    } catch (cause) { setError(message(cause)); } finally { setBusy(false); }
  };

  const setChoice = (key: string, change: Partial<NonNullable<typeof choices[string]>>) => {
    setChoices(current => ({ ...current, [key]: { ...(current[key] ?? { action: "skip" }), ...change } }));
  };

  const commit = async (item: PreviewItem, action?: Action, contactFields?: ContactFields): Promise<boolean> => {
    const key = item.preview_token;
    const choice = { ...(choices[key] ?? { action: "skip" as Action }), ...(action ? { action } : {}) };
    if (choice.action === "skip") { setRowResults(current => ({ ...current, [key]: "Skipped" })); return true; }
    if (choice.action === "link" && !choice.target_uid) { setError("Choose a matching CRM Contact to link."); return false; }
    if (item.candidate.source === "calendar" && choice.action !== "link" && !choice.company_uid && !item.existing_company_uid) { setError("Choose a CRM Company for this meeting."); return false; }
    setBusy(true); setError(null);
    try {
      const result = await api.request<{ status: string; target_uid: string }>({
        method: "POST", path: `${EXTENSIONS_API_ROOT}/google/imports/`,
        body: {
          preview_token: key, action: choice.action,
          ...(choice.target_uid || (choice.action === "update" && item.existing_target_uid) ? { target_uid: choice.target_uid || item.existing_target_uid } : {}),
          ...(choice.action === "update" ? { expected_version: item.existing_target_version } : {}),
          ...(item.candidate.source === "calendar" && choice.action !== "link" ? {
            company_uid: choice.company_uid || item.existing_company_uid,
            subject: choice.subject || item.candidate.subject,
            status: choice.status || item.candidate.status,
          } : {}),
          ...(contactFields ? { contact_fields: contactFields } : {}),
        },
      });
      setRowResults(current => ({ ...current, [key]: item.candidate.source === "calendar" ? "Meeting saved in CRM." : choice.action === "link" ? "Existing CRM Contact linked." : "Contact created in CRM." }));
      setCreatedTargets(current => ({ ...current, [key]: result.target_uid }));
      return true;
    } catch (cause) { setError(message(cause)); return false; } finally { setBusy(false); }
  };

  const granted = connection?.status === "connected" && connection.granted_sources.includes(source);
  const canCreate = bootstrap.capabilities.includes("crm.create");
  const matchingItems = preview?.items.filter(item => {
    if (source !== "gmail" || !resultSearch.trim()) return true;
    const needle = resultSearch.trim().toLowerCase();
    const name = [item.candidate.first_name, item.candidate.last_name].filter(Boolean).join(" ");
    return [name, item.candidate.email, ...(item.candidate.emails ?? [])]
      .some(value => value?.toLowerCase().includes(needle));
  }) ?? [];
  return <ApplicationPage maxWidth="wide">
    <ApplicationPageHeader eyebrow="Google Workspace" title={sourceLabels[source]} description="Bring selected people and meetings into CRM after review." />
    <ApplicationPageStack>
      {error ? <p role="alert">{error}{error === "Google integration is not configured" ? <>. Follow <a href="/docs/google-workspace/set-up-google-access/">Set up Google access</a> to finish the Google Cloud connection.</> : null}</p> : null}
      {notice ? <p role="status">{notice}</p> : null}
      <ApplicationCard header={<div className="card-heading"><h2>Google account</h2><p>Google grants read access to your account. CRM access remains controlled by Main Sequence.</p></div>}>
        <p>{connection?.status === "connected" ? `Connected: ${connection.display_email}` : connection?.status === "reauthorization_required" ? "Google access expired. Reconnect this account." : "No Google account connected."}</p>
        {!granted ? <Button disabled={busy || !!attemptUid} onClick={() => void start()} variant="primary">{busy ? "Preparing Google authorization…" : `Connect ${sourceLabels[source]}`}</Button> : null}
        {authorizationUrl ? <p>Google authorization opens in a new tab. If it did not open, <a href={authorizationUrl} rel="noopener noreferrer" target="_blank">open it here</a>. After approval, return here; this page will finish the connection.</p> : null}
        {attemptUid ? <div><p role="status">Waiting for Google authorization. Return to this tab after approval; the link expires after 10 minutes.</p><Button disabled={busy} onClick={() => setStatusCheck(value => value + 1)} variant="secondary">Check connection</Button></div> : null}
        {connection?.status === "connected" ? <Button disabled={busy} onClick={() => void disconnect()} variant="secondary">Disconnect Google account</Button> : null}
      </ApplicationCard>
      {granted ? <ApplicationCard header={<div className="card-heading"><h2>Preview {sourceLabels[source]}</h2><p>Only selected items are copied into CRM. Imported records become visible to other authorized CRM users.</p></div>}>
        <form className="google-preview-form" onSubmit={event => void loadPreview(event)}>
          {source === "gmail" ? <>
            <Field label="Search Gmail messages" description="Use Gmail search operators. The CRM adds the From and Until range below to your query." required>
              <Input value={gmailQuery} maxLength={200} onChange={event => setGmailQuery(event.target.value)} required />
            </Field>
            <div className="google-gmail-guidance">
              <p>Choose a starting point, then edit the query to search your mailbox:</p>
              <div className="google-query-presets" aria-label="Gmail search examples" role="group">
                <Button onClick={() => setGmailQuery("in:inbox")} size="small" type="button" variant="secondary">Inbox</Button>
                <Button onClick={() => setGmailQuery("in:sent")} size="small" type="button" variant="secondary">Sent</Button>
                <Button onClick={() => setGmailQuery("in:anywhere")} size="small" type="button" variant="secondary">Everywhere</Button>
              </div>
              <p>For a narrower search, try <code>from:person@example.com</code>, <code>to:person@example.com</code>, or <code>subject:proposal</code>. <code>in:anywhere</code> also includes Spam and Trash.</p>
              <p>These operators come from <a href="https://support.google.com/mail/answer/7190?hl=en" rel="noopener noreferrer" target="_blank">Gmail search help</a>. The Gmail API supports most of the same syntax. The CRM reads names and addresses from matching messages’ From, To, and Cc headers; it does not search message bodies for people.</p>
            </div>
          </> : null}
          {source === "calendar" ? calendars.length ? <Field label="Calendar" required><select className={selectClass} value={calendarId} onChange={event => setCalendarId(event.target.value)} required>
            <option value="">Choose a calendar</option>{calendars.map(calendar => <option key={calendar.id} value={calendar.id}>{calendar.summary}</option>)}
          </select></Field> : <Field label="Calendar ID" description="Use primary for your main calendar, or load your calendar list." required><Input value={calendarId} onChange={event => setCalendarId(event.target.value)} required /></Field> : null}
          {source !== "contacts" ? <><Field label="From" required><Input type="datetime-local" value={timeMin} onChange={event => setTimeMin(event.target.value)} required /></Field>
            <Field label="Until" required><Input type="datetime-local" value={timeMax} onChange={event => setTimeMax(event.target.value)} required /></Field></> : null}
          <Button disabled={busy} type="submit" variant="primary">Preview selected source</Button>
          {previewLoading ? <div className="google-preview-loading" role="status"><ActivityIndicator size="small" /><span>Reading {sourceLabels[source]} and checking CRM matches…</span></div> : null}
        </form>
        {source === "calendar" && !calendars.length ? <Button disabled={busy} onClick={() => void loadCalendars()} variant="secondary">Load my calendars</Button> : null}
      </ApplicationCard> : null}
      {preview ? <ApplicationCard header={<div className="card-heading"><h2>Review candidates</h2><p>{preview.items.length} items on this page. Nothing is created until you save a Contact or apply a meeting choice.</p></div>}>
        {source === "gmail" && preview.items.length ? <div className="google-result-filter">
          <Field label="Search previewed people" description="Filters names and email addresses on this page only. To search more Gmail messages, change the query above and preview again.">
            <Input type="search" value={resultSearch} onChange={event => setResultSearch(event.target.value)} />
          </Field>
          <p role="status">Showing {matchingItems.length} of {preview.items.length} people on this page.</p>
        </div> : null}
        {preview.items.length === 0 ? <p>No candidates in this selection.{source === "gmail" ? " Try another Gmail query or date range." : ""}</p> : matchingItems.length === 0 ? <p>No people on this page match your search. Clear the search or preview another Gmail selection.</p> : matchingItems.map((item, index) => {
          const key = item.preview_token;
          const choice = choices[key] ?? { action: "skip" as Action };
          const calendar = item.candidate.source === "calendar";
          return <div className="google-candidate" key={key}>
            <h3>{!calendar && !item.existing_target_uid && !rowResults[key] && canCreate
              ? <button type="button" className="google-candidate__name" onClick={() => { setError(null); setEditingContact(item); }}>{[item.candidate.first_name, item.candidate.last_name].filter(Boolean).join(" ") || item.candidate.email || `Contact ${index + 1}`}</button>
              : calendar ? item.candidate.subject : [item.candidate.first_name, item.candidate.last_name].filter(Boolean).join(" ") || item.candidate.email || `Contact ${index + 1}`}</h3>
            <p>{calendar ? `${item.candidate.scheduled_at} · ${item.candidate.organizer || "No organizer"} · ${item.candidate.status}` : item.candidate.email || "No email"}</p>
            {item.existing_target_uid ? <p>Already linked to CRM record {item.existing_target_uid}{item.existing_target_archived ? " (archived or unavailable)" : ""}.</p> : item.matches.length ? <p>{item.matches.length === 1 ? "One possible CRM Contact match." : "Several possible CRM Contact matches. Review before linking."}</p> : null}
            {!rowResults[key] && !calendar ? <>
              {!item.existing_target_uid && canCreate ? <Button disabled={busy} onClick={() => { setError(null); setEditingContact(item); }} variant="primary">Review and create Contact</Button> : null}
              {!item.existing_target_uid && item.matches.length ? <>
                <Field label="Existing CRM Contact"><select className={selectClass} value={choice.target_uid || ""} onChange={event => setChoice(key, { action: "link", target_uid: event.target.value })}>
                  <option value="">Choose a match</option>{item.matches.map(match => <option value={match.uid} key={match.uid}>{match.name || match.uid}</option>)}
                </select></Field>
                <Button disabled={busy || !choice.target_uid} onClick={() => void commit(item, "link")} variant="secondary">Link selected Contact</Button>
              </> : null}
            </> : !rowResults[key] ? <>
              <Field label="Decision"><select className={selectClass} value={choice.action} onChange={event => setChoice(key, { action: event.target.value as Action })}>
                <option value="skip">Skip</option>
                {!item.existing_target_uid && canCreate ? <option value="create">Create meeting</option> : null}
                {item.existing_target_uid && !item.existing_target_archived && calendar && bootstrap.capabilities.includes("crm.edit") ? <option value="update">Update linked meeting</option> : null}
              </select></Field>
              {calendar && (choice.action === "create" || choice.action === "update") ? <>
                <Field label="CRM Company" required><select className={selectClass} value={choice.company_uid || item.existing_company_uid || ""} onChange={event => setChoice(key, { company_uid: event.target.value })} required>
                  <option value="">Choose a Company</option>{companies.map(company => <option value={company.uid} key={company.uid}>{company.name}</option>)}
                </select></Field>
                <Field label="Meeting subject"><Input maxLength={255} value={choice.subject ?? item.candidate.subject ?? ""} onChange={event => setChoice(key, { subject: event.target.value })} /></Field>
                <Field label="Meeting status"><select className={selectClass} value={choice.status ?? item.candidate.status ?? "planned"} onChange={event => setChoice(key, { status: event.target.value as "planned" | "completed" | "cancelled" })}>
                  <option value="planned">Planned</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option>
                </select></Field>
              </> : null}
              <Button disabled={busy} onClick={() => void commit(item)} variant={choice.action === "skip" ? "secondary" : "primary"}>Apply choice</Button>
            </> : <p role="status">{rowResults[key]} {createdTargets[key] ? <a href={`/${calendar ? "interactions" : "contacts"}/${createdTargets[key]}`}>Open in CRM</a> : null}</p>}
          </div>;
        })}
        {preview.next_page_token ? <Button disabled={busy} onClick={() => void loadPreview(undefined, preview.next_page_token!)} variant="secondary">Next source page</Button> : null}
      </ApplicationCard> : null}
    </ApplicationPageStack>
    {editingContact ? <ContactCreateModal candidate={editingContact.candidate} busy={busy} error={error} onClose={() => setEditingContact(null)} onSave={fields => commit(editingContact, "create", fields)} /> : null}
  </ApplicationPage>;
}
