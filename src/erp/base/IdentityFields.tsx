import { useState } from "react";
import { Button, Input, useFieldControlProps } from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationPageStack } from "@dev-mainsequence/command-center-sdk/layout";
import { ResourcePicker } from "@dev-mainsequence/command-center-sdk/views";
import { FormField } from "../FormField";
import { BUSINESS_ENTITY_KIND } from "./api";

type Identity = Record<string, unknown>;
const personFields = [
  { key: "first_name", label: "First name", help: "Enter the name this person goes by. It is used to build the display name.", placeholder: "e.g. Alex" },
  { key: "last_name", label: "Last name", help: "Enter the person's family name. Leave this blank if the person uses a single name.", placeholder: "e.g. Morgan" },
  { key: "gender", label: "Gender", help: "Enter this only if the person has shared how they want it recorded.", placeholder: "e.g. Nonbinary" },
];
const businessEntityFields = [
  { key: "website", label: "Website", help: "Use the business entity's public website.", placeholder: "e.g. https://example.com" },
  { key: "linkedin_url", label: "LinkedIn", help: "Enter the link to the business entity's LinkedIn page.", placeholder: "e.g. https://www.linkedin.com/company/northstar" },
  { key: "phone_number", label: "Main phone", help: "Enter the public or general office phone number, including the country code where possible.", placeholder: "e.g. +43 1 555 0100" },
  { key: "tax_identifier", label: "Tax identifier", help: "Copy the identifier as it appears on the business entity's tax records. The format depends on the country.", placeholder: "e.g. ATU12345678" },
  { key: "address", label: "Street address", help: "Include the street name and building number used by the business entity.", placeholder: "e.g. 24 Market Street" },
  { key: "zipcode", label: "Postal code", help: "Use the postal code for the address above.", placeholder: "e.g. 1010" },
  { key: "city", label: "City", help: "Enter the city or locality in the business entity's address.", placeholder: "e.g. Vienna" },
  { key: "state_abbr", label: "State or region", help: "Enter the state, province or region as written in the address, if applicable.", placeholder: "e.g. Vienna" },
  { key: "country", label: "Country as recorded", help: "Enter the country name as written in the business entity's address.", placeholder: "e.g. Austria" },
];
const socialNames = ["linkedin", "x", "facebook", "instagram", "threads", "bluesky", "mastodon", "tiktok", "youtube", "snapchat", "pinterest", "reddit", "github", "gitlab", "telegram", "discord", "whatsapp", "wechat", "line"];
const socialExamples: Record<string, string> = { linkedin: "https://www.linkedin.com/in/alex-morgan", github: "https://github.com/alex-morgan", instagram: "https://www.instagram.com/alex.morgan", youtube: "https://www.youtube.com/@alex-morgan" };
const contactLabels = [{ value: "work", label: "Work" }, { value: "home", label: "Home" }, { value: "other", label: "Other" }];
const lines = (value: unknown) => Array.isArray(value) ? value.map(String) : String(value ?? "").split("\n").map(item => item.trim()).filter(Boolean);

function ContactLabelPicker({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const control = useFieldControlProps();
  return <ResourcePicker {...control} ariaLabel={label} fullWidth options={contactLabels} value={value} onValueChange={onChange} />;
}

export function IdentityFields({ value, kind, emails, phones, disabled, onChange }: { value: unknown; kind: unknown; emails: unknown; phones: unknown; disabled: boolean; onChange: (value: Identity) => void }) {
  const identity: Identity = value && typeof value === "object" ? value as Identity : {};
  const [showSocials, setShowSocials] = useState(false);
  const change = (key: string, value: unknown) => onChange({ ...identity, [key]: value });
  const person = kind !== BUSINESS_ENTITY_KIND;
  const fields = person ? personFields : businessEntityFields;
  const assetKey = person ? "avatar_ref" : "logo_ref";
  const asset = identity[assetKey] as Record<string, unknown> | null;
  return <ApplicationPageStack>
    {fields.map(({ key, label, help, placeholder }) => <FormField key={key} label={label} help={help} disabled={disabled}><Input placeholder={placeholder} value={String(identity[key] ?? "")} onChange={event => change(key, event.target.value || null)} /></FormField>)}
    <FormField label={person ? "Profile image link" : "Logo link"} help={person ? "Paste a full web address for the person's profile image." : "Paste a full web address for the business entity's logo."} disabled={disabled}><Input type="url" placeholder={person ? "e.g. https://example.com/profile.jpg" : "e.g. https://example.com/logo.png"} value={String(asset?.url ?? "")} onChange={event => change(assetKey, event.target.value ? { ...asset, kind: "external_link", url: event.target.value, title: String(asset?.title ?? (person ? "Profile image" : "Logo")), source_verified: false } : null)} /></FormField>
    {([ ["email_labels", emails, "Email"], ["phone_labels", phones, "Phone"] ] as const).map(([key, values, title]) => lines(values).map((entry, index) => {
      const labels = (identity[key] ?? {}) as Record<string, string>;
      const label = `${title} label: ${entry}`;
      return <FormField key={`${key}-${index}`} label={label} help="Choose how people should use this contact method." disabled={disabled}><ContactLabelPicker label={label} value={labels[entry] ?? "other"} onChange={value => change(key, { ...labels, [entry]: value })} /></FormField>;
    }))}
    {person && <><Button aria-expanded={showSocials} onClick={() => setShowSocials(value => !value)}>{showSocials ? "Hide social profiles" : "Show social profiles"}</Button>{showSocials && socialNames.map(key => {
      const socials = (identity.socials ?? {}) as Record<string, string | null>;
      const network = key.charAt(0).toUpperCase() + key.slice(1);
      return <FormField key={key} label={`${network} profile`} help={`Paste the full link to this person's ${network} profile.`} disabled={disabled}><Input type="url" placeholder={socialExamples[key] ? `e.g. ${socialExamples[key]}` : "Paste profile URL"} value={socials[key] ?? ""} onChange={event => change("socials", { ...socials, [key]: event.target.value || null })} /></FormField>;
    })}</>}
  </ApplicationPageStack>;
}
