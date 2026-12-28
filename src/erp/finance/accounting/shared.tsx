import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button, Input, useFieldControlProps } from "@dev-mainsequence/command-center-sdk/controls";
import { ResourceActionConfirmationDialog, ResourcePicker } from "@dev-mainsequence/command-center-sdk/views";
import { FormField } from "../../FormField";
import { normalizeDisplayName } from "../../reference-display";
import type { Accounting, Choice, Command, Company, Configuration } from "./model";

export type Scope = {
  api: Accounting; company: Company; navigate: (path: string) => void; capabilities: string[];
  submit: (command: Command) => void;
};
export type Configured = Scope & { config: Configuration };

// Use the ERP navigation protocol for menu clicks, company switches and Back.
export function ProtectDraft() {
  const [leave, ask] = useState<{resume: () => void}>();
  const leaving = useRef(false);
  useEffect(() => {
    const guard = (event: Event) => {
      if (leaving.current) return;
      event.preventDefault();
      ask((event as CustomEvent<{resume: () => void}>).detail);
    };
    const unload = (event: BeforeUnloadEvent) => {
      if (!leaving.current) {event.preventDefault(); event.returnValue = "";}
    };
    window.addEventListener("crm:before-navigate", guard);
    window.addEventListener("beforeunload", unload);
    return () => {
      window.removeEventListener("crm:before-navigate", guard);
      window.removeEventListener("beforeunload", unload);
    };
  }, []);
  return <ResourceActionConfirmationDialog open={!!leave} title="Discard unsaved changes?" actionLabel="Discard changes"
    confirmButtonLabel="Discard and leave" confirmationValue="" onConfirmationValueChange={() => {}}
    onClose={() => ask(undefined)} onConfirm={() => {leaving.current = true; leave?.resume();}} />;
}
export function problem(error: unknown) {
  const status = (error as {status?: number} | null)?.status;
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

type PickProps = {
  label: string; help: string; value: string | null; choices: Choice[]; optional?: string;
  onChange: (value: string) => void;
};
function Picker({label, choices, value, onChange, optional}: PickProps) {
  const control = useFieldControlProps();
  const options = choices.flatMap(row => {
    const name = normalizeDisplayName(row.display_name, row.uid);
    return name ? [{value: row.uid, label: name, disabled: false}] : [];
  });
  const missing = value && !options.some(option => option.value === value);
  if (missing) options.unshift({value, label: "Unavailable selection", disabled: true});
  if (optional) options.unshift({value: "", label: optional, disabled: false});
  return <>
    <ResourcePicker {...control} ariaLabel={label} fullWidth searchable options={options}
      placeholder={optional || "Choose " + label.toLowerCase()} emptyMessage="No matching choices available."
      value={value || null} onValueChange={onChange} />
    {missing && <p role="alert">Choose an available record before saving.</p>}
  </>;
}
export function Pick(props: PickProps) {
  return <FormField required={!props.optional} label={props.label} help={props.help}><Picker {...props} /></FormField>;
}
export function TextField({label, help, placeholder, value, onChange, optional, date}: {
  label: string; help: string; placeholder?: string; value: string; onChange: (value: string) => void;
  optional?: boolean; date?: boolean;
}) {
  return <FormField label={label} help={help} required={!optional}>
    <Input type={date ? "date" : "text"} required={!optional} placeholder={placeholder}
      value={value} onChange={event => onChange(event.currentTarget.value)} />
  </FormField>;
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
