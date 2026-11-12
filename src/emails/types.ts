import type { CrmRecord } from "../api";
export interface Address { email: string; name?: string | null }
export interface EmailSummary extends CrmRecord {
  uid: string; version: number; thread_uid: string; sender: Address; subject: string;
  sent_at: string | null; source: "manual" | "gmail"; body_state: string;
  original_url: string | null; contact_uid: string; interaction_uid: string;
}
export interface EmailMessage extends EmailSummary {
  to: Address[]; cc: Address[]; body_text: string;
  provider_message_id: string | null; rfc_message_id: string | null;
  lead_uids: string[];
  audience: "shared_crm_readers";
  thread: { uid: string; version: number; actor_uid: string; can_manage_sync: boolean; sync_enabled: boolean; last_synced_at: string | null };
  follow_up: { uid: string; version: number } | null;
}
export function safeEmailUrl(value: string | null): string | undefined {
  if (!value) return undefined;
  try { const url = new URL(value); return url.protocol === "https:" && !url.username && !url.password ? url.href : undefined; }
  catch { return undefined; }
}
export const addressLabel = (person: Address) => person.name ? `${person.name} <${person.email}>` : person.email;
