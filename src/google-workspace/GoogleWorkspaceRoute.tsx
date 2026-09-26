import { useEffect, useState, type FormEvent } from "react";
import { Button, Field, Input } from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationCard, ApplicationPage, ApplicationPageHeader, ApplicationPageStack } from "@dev-mainsequence/command-center-sdk/layout";
import { API_ROOT, EXTENSIONS_API_ROOT, type CrmApi } from "../api";
import type { Bootstrap } from "../models";

type Source = "contacts" | "gmail" | "calendar";
type Action = "create" | "link" | "update" | "skip";
interface Connection { uid: string; display_email: string; granted_sources: Source[]; status: string; version: number }
interface Candidate {
  source: Source;
  first_name?: string | null; last_name?: string | null; email?: string | null;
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

const sourceLabels: Record<Source, string> = { contacts: "Google Contacts", gmail: "Gmail correspondents", calendar: "Calendar meetings" };
const selectClass = "cc-control cc-input";
const message = (cause: unknown) => cause instanceof Error ? cause.message : "The Google Workspace request failed.";
const toUtc = (local: string) => new Date(local).toISOString();
const localInput = (date: Date) => new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

export function GoogleWorkspaceRoute({ api, bootstrap, source }: { api: CrmApi; bootstrap: Bootstrap; source: Source }) {
  const [connection, setConnection] = useState<Connection | null>(null);
  const [attemptUid, setAttemptUid] = useState<string | null>(null);
  const [authorizationUrl, setAuthorizationUrl] = useState<string | null>(null);
  const [calendars, setCalendars] = useState<Calendar[]>([]);
  const [calendarId, setCalendarId] = useState("");
  const [gmailQuery, setGmailQuery] = useState("in:anywhere");
  const [timeMin, setTimeMin] = useState(() => localInput(new Date(Date.now() - 7 * 86_400_000)));
  const [timeMax, setTimeMax] = useState(() => localInput(new Date()));
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [companies, setCompanies] = useState<{ uid: string; name: string }[]>([]);
  const [choices, setChoices] = useState<Record<string, { action: Action; target_uid?: string; company_uid?: string; subject?: string; status?: "planned" | "completed" | "cancelled" }>>({});
  const [rowResults, setRowResults] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const reloadConnection = async () => {
    const result = await api.request<{ items: Connection[] }>({ path: `${EXTENSIONS_API_ROOT}/google/connections/` });
    setConnection(result.items[0] ?? null);
  };

  useEffect(() => { void reloadConnection().catch(cause => setError(message(cause))); }, [api]);
  useEffect(() => {
    if (source !== "calendar" || !connection?.granted_sources.includes("calendar")) return;
    api.request<{ items: Calendar[] }>({ path: `${EXTENSIONS_API_ROOT}/google/calendars/` })
      .then(result => { setCalendars(result.items); setCalendarId(current => current || result.items[0]?.id || ""); })
      .catch(cause => setError(message(cause)));
  }, [api, source, connection?.uid, connection?.version]);
  useEffect(() => {
    if (source !== "calendar") return;
    api.request<{ items: { uid: string; name: string }[] }>({ path: `${API_ROOT}/companies/`, query: { page_index: 0, page_size: 100 } })
      .then(result => setCompanies(result.items))
      .catch(cause => setError(message(cause)));
  }, [api, source]);
  useEffect(() => {
    if (!attemptUid) return;
    let active = true;
    const poll = async () => {
      try {
        const result = await api.request<{ status: string; completion_handle?: string }>({ path: `${EXTENSIONS_API_ROOT}/google/oauth/attempts/${attemptUid}/` });
        if (!active) return;
        if (result.status === "ready" && result.completion_handle) {
          const connected = await api.request<Connection>({ method: "POST", path: `${EXTENSIONS_API_ROOT}/google/oauth/complete/`, body: { completion_handle: result.completion_handle } });
          if (!active) return;
          setConnection(connected); setAttemptUid(null); setAuthorizationUrl(null);
          setNotice(`${connected.display_email} is connected. Review source items before importing.`);
        } else if (result.status === "expired") {
          setAttemptUid(null); setAuthorizationUrl(null);
          setError("Google authorization expired. Start again.");
        } else if (result.status === "failed") {
          setAttemptUid(null); setAuthorizationUrl(null);
          setError("Google authorization did not finish. Start again.");
        }
      } catch (cause) { if (active) { setAttemptUid(null); setError(message(cause)); } }
    };
    void poll();
    const timer = window.setInterval(() => void poll(), 2000);
    return () => { active = false; window.clearInterval(timer); };
  }, [api, attemptUid]);

  const start = async () => {
    setBusy(true); setError(null); setNotice(null);
    try {
      const result = await api.request<{ authorization_url: string; attempt_uid: string }>({ method: "POST", path: `${EXTENSIONS_API_ROOT}/google/oauth/start/`, body: { source } });
      setAuthorizationUrl(result.authorization_url); setAttemptUid(result.attempt_uid);
    } catch (cause) { setError(message(cause)); } finally { setBusy(false); }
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
    setBusy(true); setError(null); setNotice(null);
    try {
      const body = {
        source,
        ...(pageToken ? { page_token: pageToken } : {}),
        ...(source === "gmail" ? { gmail_query: gmailQuery.trim(), time_min: toUtc(timeMin), time_max: toUtc(timeMax) } : {}),
        ...(source === "calendar" ? { calendar_id: calendarId, time_min: toUtc(timeMin), time_max: toUtc(timeMax) } : {}),
      };
      const result = await api.request<PreviewResult>({ method: "POST", path: `${EXTENSIONS_API_ROOT}/google/preview/`, body });
      setPreview(result); setChoices({}); setRowResults({});
    } catch (cause) { setError(message(cause)); } finally { setBusy(false); }
  };

  const setChoice = (key: string, change: Partial<NonNullable<typeof choices[string]>>) => {
    setChoices(current => ({ ...current, [key]: { ...(current[key] ?? { action: "skip" }), ...change } }));
  };

  const commit = async (item: PreviewItem) => {
    const key = item.preview_token;
    const choice = choices[key] ?? { action: "skip" as const };
    if (choice.action === "skip") { setRowResults(current => ({ ...current, [key]: "Skipped" })); return; }
    if (choice.action === "link" && !choice.target_uid) { setError("Choose a matching CRM Contact to link."); return; }
    if (item.candidate.source === "calendar" && choice.action !== "link" && !choice.company_uid && !item.existing_company_uid) { setError("Choose a CRM Company for this meeting."); return; }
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
        },
      });
      setRowResults(current => ({ ...current, [key]: `Imported to ${result.target_uid}` }));
    } catch (cause) { setError(message(cause)); } finally { setBusy(false); }
  };

  const granted = connection?.status === "connected" && connection.granted_sources.includes(source);
  const canCreate = bootstrap.capabilities.includes("crm.create");
  return <ApplicationPage maxWidth="wide">
    <ApplicationPageHeader eyebrow="Google Workspace" title={sourceLabels[source]} description="Bring selected people and meetings into CRM after review." />
    <ApplicationPageStack>
      <ApplicationCard header={<div className="card-heading"><h2>Google account</h2><p>Google grants read access to your account. CRM access remains controlled by Main Sequence.</p></div>}>
        <p>{connection?.status === "connected" ? `Connected: ${connection.display_email}` : connection?.status === "reauthorization_required" ? "Google access expired. Reconnect this account." : "No Google account connected."}</p>
        {!granted ? <Button disabled={busy} onClick={() => void start()} variant="primary">Connect {sourceLabels[source]}</Button> : null}
        {authorizationUrl ? <p><a href={authorizationUrl} rel="noopener noreferrer" target="_blank">Open Google authorization in a new tab</a>. After approval, return here; this page will finish the connection.</p> : null}
        {attemptUid ? <p role="status">Waiting for Google authorization. The link expires after 10 minutes.</p> : null}
        {connection?.status === "connected" ? <Button disabled={busy} onClick={() => void disconnect()} variant="secondary">Disconnect Google account</Button> : null}
      </ApplicationCard>
      {granted ? <ApplicationCard header={<div className="card-heading"><h2>Preview {sourceLabels[source]}</h2><p>Only selected items are copied into CRM. Imported records become visible to other authorized CRM users.</p></div>}>
        <form onSubmit={event => void loadPreview(event)}>
          {source === "gmail" ? <Field label="Gmail search query" required><Input value={gmailQuery} maxLength={200} onChange={event => setGmailQuery(event.target.value)} required /></Field> : null}
          {source === "calendar" ? calendars.length ? <Field label="Calendar" required><select className={selectClass} value={calendarId} onChange={event => setCalendarId(event.target.value)} required>
            <option value="">Choose a calendar</option>{calendars.map(calendar => <option key={calendar.id} value={calendar.id}>{calendar.summary}</option>)}
          </select></Field> : <Field label="Calendar ID" description="Use primary for your main calendar if calendar-list permission was not granted." required><Input value={calendarId} onChange={event => setCalendarId(event.target.value)} required /></Field> : null}
          {source !== "contacts" ? <><Field label="From" required><Input type="datetime-local" value={timeMin} onChange={event => setTimeMin(event.target.value)} required /></Field>
            <Field label="Until" required><Input type="datetime-local" value={timeMax} onChange={event => setTimeMax(event.target.value)} required /></Field></> : null}
          <Button disabled={busy} type="submit" variant="primary">Preview selected source</Button>
        </form>
      </ApplicationCard> : null}
      {preview ? <ApplicationCard header={<div className="card-heading"><h2>Review candidates</h2><p>{preview.items.length} items on this page. Nothing is created until you apply a choice.</p></div>}>
        {preview.items.length === 0 ? <p>No candidates in this selection.</p> : preview.items.map((item, index) => {
          const key = item.preview_token;
          const choice = choices[key] ?? { action: "skip" as Action };
          const calendar = item.candidate.source === "calendar";
          return <div className="google-candidate" key={key}>
            <h3>{calendar ? item.candidate.subject : [item.candidate.first_name, item.candidate.last_name].filter(Boolean).join(" ") || item.candidate.email || `Contact ${index + 1}`}</h3>
            <p>{calendar ? `${item.candidate.scheduled_at} · ${item.candidate.organizer || "No organizer"} · ${item.candidate.status}` : item.candidate.email || "No email"}</p>
            {item.existing_target_uid ? <p>Already linked to CRM record {item.existing_target_uid}{item.existing_target_archived ? " (archived or unavailable)" : ""}.</p> : item.matches.length ? <p>{item.matches.length === 1 ? "One possible CRM Contact match." : "Several possible CRM Contact matches. Review before linking."}</p> : null}
            {!rowResults[key] ? <>
              <Field label="Decision"><select className={selectClass} value={choice.action} onChange={event => setChoice(key, { action: event.target.value as Action })}>
                <option value="skip">Skip</option>
                {!item.existing_target_uid && canCreate ? <option value="create">Create {calendar ? "meeting" : "contact"}</option> : null}
                {!item.existing_target_uid && (!calendar ? item.matches.length > 0 : false) ? <option value="link">Link existing Contact</option> : null}
                {item.existing_target_uid && !item.existing_target_archived && calendar && bootstrap.capabilities.includes("crm.edit") ? <option value="update">Update linked meeting</option> : null}
              </select></Field>
              {choice.action === "link" ? <Field label="CRM Contact"><select className={selectClass} value={choice.target_uid || ""} onChange={event => setChoice(key, { target_uid: event.target.value })}>
                <option value="">Choose a match</option>{item.matches.map(match => <option value={match.uid} key={match.uid}>{match.name || match.uid}</option>)}
              </select></Field> : null}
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
            </> : <p role="status">{rowResults[key]}</p>}
          </div>;
        })}
        {preview.next_page_token ? <Button disabled={busy} onClick={() => void loadPreview(undefined, preview.next_page_token!)} variant="secondary">Next source page</Button> : null}
      </ApplicationCard> : null}
      {error ? <p role="alert">{error}{error === "Google integration is not configured" ? <>. Follow <a href="/docs/google-workspace/set-up-google-access/">Set up Google access</a> to finish the Google Cloud connection.</> : null}</p> : null}
      {notice ? <p role="status">{notice}</p> : null}
    </ApplicationPageStack>
  </ApplicationPage>;
}
