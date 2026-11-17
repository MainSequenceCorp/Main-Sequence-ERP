import type { Interaction } from "../interactions/types";
import type { SolutionSelling, SolutionSellingDiagnosis, SolutionSellingLead, SolutionSellingPrompter, SolutionSellingProspectingProfile } from "../solution-selling/types";

export interface ModuleRecord {
  uid: string;
  version: number;
  created_at: string;
  updated_at: string;
}

export type ModuleResource = "interactions" | "leads" | "prospecting-profiles" | "prompters" | "assessments" | "diagnoses";
export interface ResourceRecordMap {
  interactions: Interaction;
  leads: SolutionSellingLead;
  "prospecting-profiles": SolutionSellingProspectingProfile;
  prompters: SolutionSellingPrompter;
  assessments: SolutionSelling;
  diagnoses: SolutionSellingDiagnosis;
}
