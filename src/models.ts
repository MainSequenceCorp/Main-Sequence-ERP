import type { CrmRecord } from "./api";

export type Capability = "crm.read" | "crm.create" | "crm.edit" | "crm.archive" | "crm.merge" | "crm.transfer.import" | "crm.transfer.export" | "crm.configure";
export interface Option { value: string; label: string }
export interface Settings {
  configuration_version: number;
  default_currency: string;
  timezone: string;
  company_sectors: Option[];
  contact_statuses: Option[];
  deal_categories: Option[];
  task_types: Option[];
}
export interface Bootstrap {
  application_version: string;
  current_user: { uid: string; display_name: string; selectable: boolean };
  capabilities: Capability[];
  settings: Settings;
  default_pipeline_uid: string;
  limits: { list_page_max: number; bulk_explicit_max: number; upload_bytes_max: number; transfer_rows_max: number };
  modules?: { solution_selling: boolean; google_workspace?: boolean; campaigns?: boolean };
  readiness: Readiness;
  assistant:
    | { enabled: false; runtime: null; agent_uid: null; environment_uid: null; display_name: string | null }
    | { enabled: true; runtime: { mode: "local"; base_path: "/tau" }; agent_uid: null; environment_uid: null; display_name: string }
    | { enabled: true; runtime: { mode: "platform" }; agent_uid: string; environment_uid: string; display_name: string };
}
export interface Readiness { status: "ready" | "not_ready"; schema_version: string; application_version: string; checks: { id: string; status: "ready" | "failed" | "pending"; message: string }[] }
export interface Contact extends CrmRecord {
  display_name: string; first_name: string | null; last_name: string | null; title: string | null;
  company_uid: string | null; company_name: string | null; owner_uid: string | null; status_key: string | null;
  emails: { email: string; type: string }[]; phones: { number: string; type: string }[];
  tag_uids: string[]; last_seen: string | null; open_task_count: number;
}
export interface Company extends CrmRecord {
  name: string; sector_key: string | null; owner_uid: string | null; website: string | null;
  contact_count: number; deal_count: number; description: string | null;
}
export interface Deal extends CrmRecord {
  name: string; company_uid: string | null; owner_uid: string | null; pipeline_uid: string; stage_uid: string;
  amount: string | null; currency: string; expected_closing_date: string | null; contact_uids: string[];
}
export interface Task extends CrmRecord {
  source_email_message_uid?: string | null;
  text: string; contact_uid: string; owner_uid: string | null; type_key: string | null; due_at: string | null; completed_at: string | null;
}
export interface Note extends CrmRecord { text: string; contact_uid: string | null; deal_uid: string | null; occurred_at: string; author_uid: string | null }
export interface Activity extends CrmRecord { summary: string; occurred_at: string; actor_uid: string | null; entity_type: string; entity_uid: string }
export interface Pipeline extends CrmRecord { name: string; board_version: number }
export interface Stage extends CrmRecord { label: string; position: number; outcome: "open" | "won" | "lost"; is_active: boolean; pipeline_uid: string }
export interface PipelineStages { pipeline_uid: string; board_version: number; stages: Stage[] }
export interface BoardColumn { stage: Stage; items: Deal[]; total_items: number; next_cursor: string | null; amounts_by_currency: Record<string, string> }
export interface Board { pipeline_uid: string; board_version: number; columns: BoardColumn[] }
export interface Transfer extends CrmRecord { direction: "import" | "export"; status: string; mapping_revision: number; plan_hash: string | null; counts: Record<string, number>; cancel_requested: boolean; created_at: string; updated_at: string }
