import { useState, type FormEvent } from "react";
import { Button, Field, Input } from "@dev-mainsequence/command-center-sdk/controls";

interface ContactFieldsPreview {
  first_name?: string | null;
  last_name?: string | null;
  email?: string | null;
  emails?: string[];
  phones?: string[];
}

export interface ContactFields {
  first_name: string | null; last_name: string | null; title: string | null;
  emails: { email: string; type: "other" }[];
  phones: { number: string; type: "other" }[];
}

export function ContactCreateForm({ candidate, busy, error, onCancel, onSave, description }: {
  candidate?: ContactFieldsPreview; busy: boolean; error: string | null; onCancel: () => void; description: string;
  onSave: (fields: ContactFields) => Promise<boolean>;
}) {
  const [firstName, setFirstName] = useState(candidate?.first_name ?? "");
  const [lastName, setLastName] = useState(candidate?.last_name ?? "");
  const [title, setTitle] = useState("");
  const [emails, setEmails] = useState<string[]>(candidate?.emails?.length ? candidate.emails : candidate?.email ? [candidate.email] : []);
  const [phones, setPhones] = useState<string[]>(candidate?.phones ?? []);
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
    if (saved) onCancel();
  };
  return <>
    <form className="crm-contact-form" onSubmit={event => void submit(event)}>
      <header className="crm-contact-form__header">
        <h2 id="crm-quick-add-heading">Create CRM Contact</h2>
        <p>{description}</p>
      </header>
      {validation || error ? <p className="crm-contact-form__error" role="alert">{validation || error}</p> : null}
      <div className="crm-contact-form__fields">
        <div className="crm-contact-form__name">
          <Field label="First name"><Input value={firstName} maxLength={255} onChange={event => setFirstName(event.target.value)} /></Field>
          <Field label="Last name"><Input value={lastName} maxLength={255} onChange={event => setLastName(event.target.value)} /></Field>
        </div>
        <Field label="Title"><Input value={title} maxLength={255} onChange={event => setTitle(event.target.value)} /></Field>
        <div className="crm-contact-form__methods">
          {emails.map((email, index) => <div className="crm-contact-form__method" key={`email-${index}`}>
            <Field label={`Email ${index + 1}`}>
              <Input type="email" value={email} onChange={event => setEmails(current => current.map((value, at) => at === index ? event.target.value : value))} />
            </Field>
            <Button aria-label={`Remove email ${index + 1}`} size="small" type="button" variant="ghost" onClick={() => setEmails(current => current.filter((_, at) => at !== index))}>Remove</Button>
          </div>)}
          <Button className="crm-contact-form__add" type="button" variant="secondary" onClick={() => setEmails(current => [...current, ""])}>Add email</Button>
        </div>
        <div className="crm-contact-form__methods">
          {phones.map((phone, index) => <div className="crm-contact-form__method" key={`phone-${index}`}>
            <Field label={`Phone ${index + 1}`}>
              <Input value={phone} maxLength={100} onChange={event => setPhones(current => current.map((value, at) => at === index ? event.target.value : value))} />
            </Field>
            <Button aria-label={`Remove phone ${index + 1}`} size="small" type="button" variant="ghost" onClick={() => setPhones(current => current.filter((_, at) => at !== index))}>Remove</Button>
          </div>)}
          <Button className="crm-contact-form__add" type="button" variant="secondary" onClick={() => setPhones(current => [...current, ""])}>Add phone</Button>
        </div>
      </div>
      <footer className="crm-quick-add-actions">
        <Button type="button" variant="secondary" disabled={busy} onClick={onCancel}>Cancel</Button>
        <Button type="submit" variant="primary" pending={busy}>{busy ? "Creating Contact…" : "Create Contact"}</Button>
      </footer>
    </form>
  </>;
}
