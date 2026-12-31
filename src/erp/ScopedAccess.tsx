import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationCard } from "@dev-mainsequence/command-center-sdk/layout";
import "./scoped-access.css";
import { Pick, TextField } from "./ReviewFields";

export type Grant = {
  self: boolean; grant_uid: string; subject_uid: string; binding: string; requester_uid: string; enabled: boolean;
  version: number; expires?: string; start?: string; through?: string; recorded: string;
};
export type Settings = {
  history: Grant[];
  bindings: {key: string; workflow: string; display_name: string}[];
};

export type Save = (payload: Record<string, unknown>) => void;

// Keep only the in-flight command in memory. An uncertain reply can be retried
// with its original request id. Never write these payloads to browser storage.
export function Changes<T>({load, send, children}: {
  load: (signal: AbortSignal) => Promise<T>;
  send: (body: Record<string, unknown>) => Promise<unknown>;
  children: (value: T, save: Save) => ReactNode;
}) {
  const [revision, reset] = useState(0);
  const [value, set] = useState<T>();
  const [error, fail] = useState("");
  const [saved, success] = useState(false);
  const [busy, wait] = useState(false);
  const [retry, keep] = useState<Record<string, unknown>>();
  const locked = useRef(false);
  const read = useRef(load);
  useEffect(() => {
    const controller = new AbortController();
    const {signal} = controller;
    void read.current(signal).then(data => {
      if (!signal.aborted) set(data);
    }, () => {if (!signal.aborted) fail("These records are unavailable. Check your access and reload.");});
    return () => controller.abort();
  }, [revision]);
  function reload() {
    set(undefined); fail(""); keep(undefined); reset(v => v + 1);
  }
  async function submit(body: Record<string, unknown>) {
    if (locked.current) return;
    locked.current = true;
    wait(true); success(false); fail("");
    try {
      await send(body);
      success(true); reload();
    } catch (e) {
      const status = (e as {status?: number})?.status;
      if (status === 422 || status === 400) {
        keep(undefined);
        fail("Check the entered values, effective dates and references.");
      } else {
        set(undefined);
        if (status === 409 || status === 403 || status === 401) {
          keep(undefined);
          fail("The record or your access changed. Reload before continuing.");
        } else {
          keep(body);
          fail("The result is uncertain. Retry the same request or reload the history to check it.");
        }
      }
    } finally {locked.current = false; wait(false);}
  }
  return <div className="erp-review" aria-busy={busy}>
    {error && <p role="alert">{error}</p>}
    {saved && <p role="status">Saved.</p>}
    {value === undefined ? error ? <>
      {retry && <Button disabled={busy} onClick={() => void submit(retry)}>Retry same request</Button>}
      <Button disabled={busy} onClick={reload}>Reload history</Button></> : <p role="status">Loading…</p>
      : <div key={revision} inert={busy}>{children(value, data => void submit({...data, request_uid: crypto.randomUUID()}))}</div>}
  </div>;
}

export function ScopedAccess({settings, save, payroll = false}: {settings: Settings; save: Save; payroll?: boolean}) {
  const [binding, select] = useState("");
  const [expires, expire] = useState("");
  const [start, from] = useState("");
  const [through, until] = useState("");
  const selected = settings.bindings.find(b => b.key === binding);
  const latest = settings.history.filter((item,index,all) => all.findIndex(r => r.subject_uid === item.subject_uid) === index);
  const existing = latest.find(g => g.binding === binding && g.self);
  return <ApplicationCard header={<h2>{payroll ? "Payroll access" : "Company access"}</h2>}>
    <p>Authorize one workflow for your signed-in account. Each request requires current access. A replacement cancels the previous grant.</p>
    {!settings.bindings.length ? <p>No enabled workflows. Check ERP connector settings.</p> :
      <form className="erp-review-grid" onSubmit={event => {
        event.preventDefault();
        if (selected && expires) save({binding, enabled:true, expected_version: existing?.version ?? 0,
          expires: expires + "T23:59:59Z", ...(payroll ? {start, through} : {})});
      }}>
        <Pick label="Workflow" value={binding} choices={settings.bindings.map(b => ({uid:b.key, display_name:b.display_name}))}
          onChange={select} help="Only active workflows for this module appear here." />
        {payroll && <><TextField label="Period starts" date value={start} onChange={from} help="First day available for this employee." />
          <TextField label="Period ends" date value={through} onChange={until} help="Last day available for this employee." /></>}
        <TextField label="Access expires" date help="Access ends at the end of this day in UTC." value={expires} onChange={expire} />
        <Button type="submit" disabled={!selected || !expires || (payroll && (!start || !through || start > through))}>
          {existing?.enabled ? "Replace grant" : "Grant access"}</Button>
      </form>}
    {latest.map(item => <div key={item.grant_uid}>
      <p>{settings.bindings.find(b => b.key === item.binding)?.display_name ?? item.binding} · {item.self ? "Your account" : "Other requester"} ·
        {item.enabled ? " Granted until " + item.expires : " Revoked"} {item.start && " · " + item.start + " – " + item.through}</p>
      {item.enabled && <Button onClick={() => save({binding:item.binding, expected_version:item.version, requester_uid:item.requester_uid,
        enabled:false})}>Revoke access</Button>}
    </div>)}
  </ApplicationCard>;
}
