import { useState } from "react";
import { Button, Field, Input } from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationPageStack } from "@dev-mainsequence/command-center-sdk/layout";
import { ResourcePicker } from "@dev-mainsequence/command-center-sdk/views";

type Identity = Record<string, unknown>;
const organizationFields = { website: "Website", linkedin_url: "LinkedIn", phone_number: "Main phone", tax_identifier: "Tax identifier", address: "Street address", zipcode: "Postal code", city: "City", state_abbr: "State or region", country: "Country as recorded" };
const socialNames = ["linkedin", "x", "facebook", "instagram", "threads", "bluesky", "mastodon", "tiktok", "youtube", "snapchat", "pinterest", "reddit", "github", "gitlab", "telegram", "discord", "whatsapp", "wechat", "line"];
const lines = (value: unknown) => Array.isArray(value) ? value.map(String) : String(value ?? "").split("\n").map(item => item.trim()).filter(Boolean);
export function IdentityFields({ value, kind, emails, phones, disabled, onChange }: { value: unknown; kind: unknown; emails: unknown; phones: unknown; disabled: boolean; onChange: (value: Identity) => void }) {
  const identity: Identity = value && typeof value === "object" ? value as Identity : {};
  const [showSocials, setShowSocials] = useState(false);
  const change = (key: string, value: unknown) => onChange({ ...identity, [key]: value });
  const person = kind !== "organization";
  const fields = person ? { first_name: "First name", last_name: "Last name", gender: "Gender" } : organizationFields;
  const assetKey = person ? "avatar_ref" : "logo_ref";
  const asset = identity[assetKey] as Record<string, unknown> | null;
  return <ApplicationPageStack>
    {Object.entries(fields).map(([key, label]) => <Field key={key} label={label} disabled={disabled}><Input value={String(identity[key] ?? "")} onChange={event => change(key, event.target.value || null)} /></Field>)}
    <Field label={person ? "Profile image link" : "Logo link"} disabled={disabled}><Input type="url" value={String(asset?.url ?? "")} onChange={event => change(assetKey, event.target.value ? { ...asset, kind: "external_link", url: event.target.value, title: String(asset?.title ?? (person ? "Profile image" : "Logo")), source_verified: false } : null)} /></Field>
    {([ ["email_labels", emails, "Email"], ["phone_labels", phones, "Phone"] ] as const).map(([key, values, title]) => lines(values).map((entry, index) => {
      const labels = (identity[key] ?? {}) as Record<string, string>;
      return <Field key={`${key}-${index}`} label={`${title} label: ${entry}`} disabled={disabled}><ResourcePicker disabled={disabled} ariaLabel={`${title} label: ${entry}`} fullWidth options={["work", "home", "other"].map(value => ({ value, label: value.charAt(0).toUpperCase() + value.slice(1) }))} value={labels[entry] ?? "other"} onValueChange={value => change(key, { ...labels, [entry]: value })} /></Field>;
    }))}
    {person && <><Button aria-expanded={showSocials} onClick={() => setShowSocials(value => !value)}>{showSocials ? "Hide social profiles" : "Show social profiles"}</Button>{showSocials && socialNames.map(key => {
      const socials = (identity.socials ?? {}) as Record<string, string | null>;
      return <Field key={key} label={`${key.charAt(0).toUpperCase() + key.slice(1)} profile`} disabled={disabled}><Input type="url" value={socials[key] ?? ""} onChange={event => change("socials", { ...socials, [key]: event.target.value || null })} /></Field>;
    })}</>}
  </ApplicationPageStack>;
}
