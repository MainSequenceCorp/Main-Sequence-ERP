import type { ModuleRecord } from "../crm-records/types";

export type AssessmentStatus = "hypothesis" | "reported" | "confirmed";
export type LeadStatus = "to_contact" | "contacted" | "qualified" | "nurture" | "disqualified";

export interface DiagnosisEntry { question: string; answer: string | null }
export interface DiagnosisRow { reasons: DiagnosisEntry[]; impact: DiagnosisEntry[]; capabilities: DiagnosisEntry[] }
export interface DiagnosisMatrix { open: DiagnosisRow; control: DiagnosisRow; confirming: DiagnosisRow }
export interface KeyPlayerPain { contact_uid: string; pain: string | null; reasons: string[]; status: AssessmentStatus }
export interface PainChainLink { from_contact_uid: string; to_contact_uid: string; explanation: string; status: AssessmentStatus }

export interface SolutionSelling extends ModuleRecord {
  deal_uid: string;
  company_uid: string;
  pain_summary: string | null;
  pain_contact_uid: string | null;
  power_summary: string | null;
  power_contact_uid: string | null;
  sponsor_contact_uid: string | null;
  vision_summary: string | null;
  value_summary: string | null;
  control_summary: string | null;
  key_players: KeyPlayerPain[];
  pain_chain: PainChainLink[];
  evaluation_plan: string | null;
}

export interface SolutionSellingDiagnosis extends ModuleRecord {
  interaction_uid: string;
  contact_uid: string;
  solution_selling_uid: string | null;
  business_issue: string;
  matrix: DiagnosisMatrix;
  conclusion: string | null;
}

export interface SolutionSellingProspectingProfile extends ModuleRecord {
  name: string;
  market_context: string;
  role: string;
  potential_pain: string;
  likely_reasons: string[];
  likely_impacts: string[];
  research_guidance: string | null;
  opening_message: string | null;
  suggested_next_commitment: string | null;
  diagnosis_template: DiagnosisMatrix | null;
}

export interface SolutionSellingLead extends ModuleRecord {
  contact_uid: string;
  contact_display_name: string;
  company_uid: string | null;
  company_name: string | null;
  profile_uid: string | null;
  owner_uid: string | null;
  status: LeadStatus;
  next_task_uid: string | null;
  notes: string | null;
}

export interface SolutionSellingPrompter extends ModuleRecord {
  name: string;
  kind: string;
  description: string | null;
  template: string;
  subject_template?: string | null;
  constraints?: PrompterConstraints;
}

export interface PrompterConstraints {
  max_characters?: number | null;
  max_subject_characters?: number | null;
}

export interface PrompterViolation {
  field: "text" | "subject";
  code: "max_characters_exceeded";
  actual: number;
  limit: number;
}

export interface PrompterPreview {
  text: string;
  subject: string | null;
  character_count: number;
  subject_character_count: number | null;
  max_characters: number | null;
  max_subject_characters: number | null;
  is_valid: boolean;
  violations: PrompterViolation[];
}

export function emptyMatrix(): DiagnosisMatrix {
  const row = (): DiagnosisRow => ({ reasons: [], impact: [], capabilities: [] });
  return { open: row(), control: row(), confirming: row() };
}
