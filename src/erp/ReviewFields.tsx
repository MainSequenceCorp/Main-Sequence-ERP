import { useEffect, useRef, useState } from "react";
import { Input, useFieldControlProps } from "@dev-mainsequence/command-center-sdk/controls";
import { ResourceActionConfirmationDialog, ResourcePicker } from "@dev-mainsequence/command-center-sdk/views";
import { FormField } from "./FormField";
import { normalizeDisplayName } from "./reference-display";
type Choice = {uid: string; display_name: string};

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
