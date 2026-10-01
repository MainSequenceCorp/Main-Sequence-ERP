import type { ModuleRecord } from "../crm-records/types";

export type InteractionKind = "call" | "meeting" | "workshop" | "email";
export type InteractionStatus = "planned" | "completed" | "cancelled";

export interface Interaction extends ModuleRecord {
  company_uid: string | null;
  participants: { contact_uid: string | null; email: string | null; display_name: string | null; role: "organizer" | "attendee" }[];
  deal_uid: string | null;
  subject: string;
  kind: InteractionKind;
  status: InteractionStatus;
  scheduled_at: string | null;
  occurred_at: string | null;
  objective: string | null;
  research_notes: string | null;
  discussion_plan: string | null;
  outcome_notes: string | null;
  next_steps: string | null;
}
