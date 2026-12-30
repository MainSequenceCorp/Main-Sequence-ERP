import { useEffect, useRef, useState } from "react";
import { Button, Input, useFieldControlProps } from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationCard, ApplicationPageStack } from "@dev-mainsequence/command-center-sdk/layout";
import { ResourcePicker } from "@dev-mainsequence/command-center-sdk/views";
import { FormField, ReadOnlyField } from "../FormField";
import type { BaseApi } from "./api";
import {
  enabledIntake, formats, intakeRoot, matchesSync, matchesUpload, pageSize,
  statusLabels, uploadCommand, verifyPage, type Capabilities, type Revision, type RevisionPage,
} from "./documents";
import "./direct-documents.css";

type Client = Pick<BaseApi, "request">;
type Scope = { api: Client; company: string; access: Capabilities; revoke: () => void };
type Edit = { head?: Revision };
const statusOf = (error: unknown) => error && typeof error === "object" && "status" in error &&
  typeof error.status === "number" ? error.status : 0;

function readContent(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",", 2)[1]);
    reader.onerror = () => reject(new Error("Cannot read this file."));
    reader.readAsDataURL(file);
  });
}

function Upload({ api, company, access, head, revoke, cancel, saved }: Scope & Edit & {
  cancel: (message?: string) => void; saved: (row: Revision) => void;
}) {
  const [file, choose] = useState<File>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [attempt, keep] = useState<ReturnType<typeof uploadCommand>>();
  const [selection, resetSelection] = useState(0);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  const hint = access.media_types.map(t => formats.get(t)).join(", ") +
    " · Up to " + (access.max_bytes / 1_000_000) + " MB";
  async function send() {
    if (!file || active.current || !access.can_upload) return;
    const controller = new AbortController();
    const { signal } = controller;
    active.current = controller;
    setPending(true);
    setError("");
    let body = attempt;
    try {
      body ??= uploadCommand(company, file, await readContent(file), head);
      if (signal.aborted) return;
      const row = await api.request<Revision>({ path: intakeRoot, method: "POST", body, signal });
      if (signal.aborted) return;
      if (!matchesUpload(row, company, file, head)) throw new Error();
      saved(row);
    } catch (cause) {
      if (signal.aborted) return;
      const status = statusOf(cause);
      if ([401, 403].includes(status)) return revoke();
      if (status === 409) return cancel(head
        ? "Version not saved. Check the current version. If the same file is queued, finish processing it first."
        : "Upload conflict. Check the document list before uploading again.");
      if (!body || [400, 404, 413, 415, 422].includes(status)) {
        keep(undefined);
        choose(undefined);
        resetSelection(value => value + 1);
        setError("Could not accept this file. Check its contents and select it again.");
      } else {
        keep(body);
      }
    } finally {
      active.current = null;
      if (!signal.aborted) setPending(false);
    }
  }
  return <form onSubmit={event => { event.preventDefault(); void send(); }}>
    <ApplicationPageStack>
      <h3>{head ? "Add a version to " + head.display_name : "New document"}</h3>
      {head && <p>Version {head.revision} will stay in the history. This file will become the current version.</p>}
      <FormField required label="Original file" help="Choose one invoice or receipt. Send a correction as a new version of the same document."
        disabled={pending || !!attempt} description={hint} error={error || undefined}>
        <Input key={selection} type="file" accept={access.media_types.join(",")} required disabled={pending || !!attempt}
          onChange={event => {
            const next = event.target.files?.[0];
            if (next && (!access.media_types.includes(next.type) || !next.size || next.size > access.max_bytes)) {
              event.target.value = "";
              choose(undefined);
              setError("Select a nonempty file within the size and format limits.");
            } else {
              setError("");
              choose(next);
            }
          }} />
      </FormField>
      {attempt && <p role="alert">Upload unconfirmed. Retry the same file or check the history before starting another upload.</p>}
      <div className="direct-documents-actions">
        <Button type="submit" variant="primary" pending={pending} disabled={!file || pending}>
          {attempt ? "Retry same upload" : head ? "Save new version" : "Save document"}
        </Button>
        <Button type="button" disabled={pending} onClick={() => cancel()}>{attempt ? "Check history" : "Cancel"}</Button>
      </div>
    </ApplicationPageStack>
  </form>;
}

function CompanyPicker({ access, company, select, disabled }: {
  access: Capabilities; company: string; select: (uid: string) => void; disabled: boolean;
}) {
  return <ResourcePicker {...useFieldControlProps()} fullWidth searchable disabled={disabled}
    ariaLabel="Operating company" placeholder="Choose a company" value={company || null}
    options={access.companies.map(c => ({ value: c.uid, label: c.display_name }))} onValueChange={select} />;
}

export function DirectDocuments({ api, alongsideReviews }: { api: Client; alongsideReviews: boolean }) {
  const [expanded, setExpanded] = useState(!alongsideReviews);
  const [grant, setGrant] = useState<{ api: Client; access?: Capabilities }>();
  const [company, select] = useState("");
  const [locked, lock] = useState(false);
  const [failed, setFailed] = useState(false);
  const [generation, reload] = useState(0);
  function revoke() {
    setGrant(undefined);
    select("");
    lock(false);
    setFailed(true);
  }
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setFailed(false);
    lock(false);
    api.request<Capabilities>({ path: intakeRoot + "capabilities/", signal }).then(result => {
      if (signal.aborted) return;
      const caps = enabledIntake(result);
      setGrant({ api, access: caps });
      select(caps?.companies.length === 1 ? caps.companies[0].uid : "");
    }).catch(error => {
      if (signal.aborted) return;
      if (statusOf(error) === 404) setGrant({ api });
      else revoke();
    });
    return () => controller.abort();
  }, [api, generation]);
  if (failed) return <div className="direct-documents-actions">
    <p role="alert">Could not verify access to direct uploads.</p>
    <Button onClick={() => reload(current => current + 1)}>Check access</Button>
  </div>;
  if (grant?.api !== api) return alongsideReviews ? null : <p role="status">Checking document access…</p>;
  const { access } = grant;
  if (!access) return alongsideReviews ? null : <p role="status">Direct uploads are unavailable.</p>;
  if (!expanded) return <div><Button onClick={() => setExpanded(true)}>Upload or track documents</Button></div>;
  return <ApplicationCard header={<h2>Direct uploads</h2>}>
    <ApplicationPageStack>
      <p>Track a file before a bill exists. Extraction alone creates no bill or payment.
        Review files from Drive and email separately.</p>
      {alongsideReviews && <div><Button disabled={locked} onClick={() => setExpanded(false)}>Hide direct uploads</Button></div>}
      {!access.companies.length ? <p>No operating companies are available.</p> :
        <FormField required label="Operating company" disabled={locked}
          help="Choose the company that owns these files. Each company has its own document history.">
          <CompanyPicker access={access} company={company} select={select} disabled={locked} />
        </FormField>}
      {access.companies.some(c => c.uid === company) &&
        <CompanyDocuments key={company} api={api} company={company} access={access} revoke={revoke} lock={lock} />}
    </ApplicationPageStack>
  </ApplicationCard>;
}

function CompanyDocuments(props: Scope & { lock: (locked: boolean) => void }) {
  const { lock } = props;
  const [history, setHistory] = useState<Revision>();
  const [page, setPage] = useState(0);
  const [edit, setEdit] = useState<Edit>();
  const [notice, setNotice] = useState("");
  const [refresh, reload] = useState(0);
  function navigate(target?: Revision, index = 0, message = "") {
    setHistory(target);
    setPage(index);
    setNotice(message);
    setEdit(undefined);
    lock(false);
    reload(n => n + 1);
  }
  function change(head?: Revision) {
    lock(true);
    setNotice("");
    setEdit({ head });
  }
  if (edit) return <Upload {...props} head={edit.head}
    cancel={(message = "") => navigate(history, page, message)}
    saved={row => navigate(row, 0, row.display_name + " · Version " + row.revision +
      (row.is_head ? " saved." : " was already saved. A newer version is current."))} />;
  return <>
    {notice && <p role="status">{notice}</p>}
    {history && <h3>{history.display_name} · Version history</h3>}
    <RevisionList key={refresh} {...props} history={history} page={page} change={change}
      open={row => navigate(row)} go={index => navigate(history, index)} refresh={() => navigate(history, page)} />
  </>;
}

function RevisionList({ api, company, access, revoke, history, page, open, go, change, refresh }: Scope & {
  history?: Revision; page: number; open: (row?: Revision) => void; go: (index: number) => void;
  change: (head?: Revision) => void; refresh: () => void;
}) {
  const [data, setData] = useState<RevisionPage>();
  const [error, setError] = useState("");
  const [syncing, setSyncing] = useState("");
  const active = useRef<AbortController | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    active.current = controller;
    api.request<RevisionPage>({ path: intakeRoot, signal,
      query: { operating_company_uid: company, page_index: page, page_size: pageSize, document_uid: history?.document_uid },
    }).then(reply => {
      if (!signal.aborted) setData(verifyPage(reply, company, page, history));
    }).catch(cause => {
      if (signal.aborted) return;
      if ([401, 403].includes(statusOf(cause))) revoke();
      else setError("Could not verify these versions. Refresh documents to check again.");
    });
    return () => controller.abort();
  }, [api, company, page, history]);

  async function advance(head: Revision) {
    const signal = active.current?.signal;
    if (!signal || signal.aborted || syncing || !access.can_upload || !head.is_head || !head.can_sync || head.retry_after) return;
    setSyncing(head.document_uid);
    try {
      const row = await api.request<Revision>({
        path: intakeRoot + head.document_uid + "/revisions/" + head.revision + "/sync/", method: "POST",
        body: { operating_company_uid: company, expected_version: head.version }, signal,
      });
      if (signal.aborted) return;
      if (!matchesSync(row, head)) throw new Error();
      refresh();
    } catch (cause) {
      if (signal.aborted) return;
      const status = statusOf(cause);
      if ([401, 403].includes(status)) return revoke();
      setError(status === 409 ? "This version changed. Refresh documents before continuing."
        : "Processing could not be confirmed. Refresh documents before trying again.");
    }
  }

  if (error) return <>
    <p role="alert">{error}</p>
    <div className="direct-documents-actions">
      {history && <Button onClick={() => open()}>All documents</Button>}
      <Button onClick={refresh}>Refresh documents</Button>
    </div>
  </>;
  if (!data) return <p role="status">Loading documents…</p>;
  return <>
    <div className="direct-documents-actions">
      {history ? <Button disabled={!!syncing} onClick={() => open()}>All documents</Button> :
        access.can_upload && <Button variant="primary" onClick={() => change()}>Upload document</Button>}
      <Button disabled={!!syncing} onClick={refresh}>Refresh documents</Button>
    </div>
    {!data.items.length && <p>{history ? "No versions available." : "No documents on this page."}</p>}
    {data.items.map(row => {
      const writable = row.is_head && access.can_upload;
      const source = row.source === "artifact" ? "Stored file" : "Upload";
      const details = [source, formats.get(row.media_type), row.byte_length.toLocaleString() + " bytes",
        new Date(row.created_at).toLocaleString()].join(" · ");
      return <section className="direct-document" key={row.document_uid + "/" + row.revision}>
        <h4>{row.display_name} · Version {row.revision}{row.is_head ? " · Current" : ""}</h4>
        <div className="direct-document-facts">
          <ReadOnlyField label="File" value={details} help="The source, format, size and time this version was saved." />
          <ReadOnlyField label="Extraction" value={statusLabels[row.status]}
            help="A duplicate uses the earlier submission. A result that needs review requires a separate check." />
        </div>
        {writable && !!row.retry_after && <p>Refresh after {row.retry_after} seconds to check progress.</p>}
        <div className="direct-documents-actions">
          {!history && <Button disabled={!!syncing} onClick={() => open(row)}>Version history</Button>}
          {writable && row.can_sync && !row.retry_after &&
            <Button disabled={!!syncing} pending={syncing === row.document_uid} onClick={() => void advance(row)}>
              {row.status === "queued" ? "Start extraction" : row.status === "retry" ? "Retry extraction" : "Check progress"}
            </Button>}
          {writable && row.can_replace && <Button disabled={!!syncing} onClick={() => change(row)}>Add version</Button>}
        </div>
      </section>;
    })}
    <div className="direct-documents-actions">
      {page > 0 && <Button disabled={!!syncing} onClick={() => go(page - 1)}>Previous documents</Button>}
      {(page + 1) * pageSize < data.total &&
        <Button disabled={!!syncing} onClick={() => go(page + 1)}>Next documents</Button>}
    </div>
  </>;
}
