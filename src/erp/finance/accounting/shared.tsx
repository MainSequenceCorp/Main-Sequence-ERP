import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@dev-mainsequence/command-center-sdk/controls";
export {Pick, ProtectDraft, TextField} from "../../ReviewFields";
import type { Accounting, Command, Company, Configuration } from "./model";

export type Scope = {
  api: Accounting; company: Company; navigate: (path: string) => void; capabilities: string[];
  submit: (command: Command) => void;
};
export type Configured = Scope & { config: Configuration };

export function problem(error: unknown) {
  const status = (error as {status?: number} | null)?.status;
  if (document.documentElement.lang.split("-")[0] === "de") {
    if (status === 403 || status === 401) return "Für diese Aktion fehlt die Berechtigung.";
    if (status === 409 || status === 412) return "Die Daten haben sich geändert. Bitte neu laden und prüfen.";
    if (status === 422 || status === 400) return "Bitte Beträge, Konten und Datum prüfen.";
  }
  if (status === 403 || status === 401) return "You don’t have access to this action.";
  if (status === 409 || status === 412) return "The record changed. Reload and review the latest version.";
  if (status === 422 || status === 400) return "Finance rejected these details. Check the amounts, assignments and dates.";
  return "";
}

/** The key changes for each query, so old results are never rendered under new filters. */
type RequestProps<T> = {
  load: (signal: AbortSignal) => Promise<T>; children: (value: T) => ReactNode; onFailureBack?: () => void;
};
export function Read<T>({identity, ...props}: RequestProps<T> & {identity: string}) {
  return <Request key={identity} {...props} />;
}
function Request<T>({load, children, onFailureBack}: RequestProps<T>) {
  const [result, setResult] = useState<{value: T} | {error: string}>();
  const [attempt, retry] = useState(0);
  const initial = useRef(load);
  useEffect(() => {
    const controller = new AbortController();
    const {signal} = controller;
    void initial.current(signal).then(value => {
      if (!signal.aborted) setResult({value});
    }).catch(error => {
      if (!signal.aborted) setResult({error: problem(error) || "Could not load accounting information for this selection."});
    });
    return () => controller.abort();
  }, [attempt]);
  if (!result) return <p role="status">Loading accounting information…</p>;
  if ("error" in result) return <div className="books-actions"><p role="alert">{result.error}</p>
    <Button onClick={() => {setResult(undefined); retry(n => n + 1);}}>Retry</Button>
    {onFailureBack && <Button onClick={onFailureBack}>Back to review</Button>}</div>;
  return children(result.value);
}

export function Table({name, headings, children, footer}: {
  name: string; headings: string[]; children: ReactNode; footer?: ReactNode;
}) {
  return <div role="region" aria-label={name + " table"} tabIndex={0} className="books-table">
    <table aria-label={name}>
      <thead><tr>{headings.map((label, index) => <th key={index} scope="col">{label}</th>)}</tr></thead>
      <tbody>{children}</tbody>
      {footer && <tfoot>{footer}</tfoot>}
    </table>
  </div>;
}
export function Pager({pages, next, change}: {pages: string[]; next?: string; change: (pages: string[]) => void}) {
  if (!pages.length && !next) return null;
  return <div className="books-actions">
    <Button disabled={!pages.length} onClick={() => change(pages.slice(0, -1))}>Previous</Button>
    <span>Page {pages.length + 1}</span>
    <Button disabled={!next} onClick={() => next && change([...pages, next])}>Next</Button>
  </div>;
}
