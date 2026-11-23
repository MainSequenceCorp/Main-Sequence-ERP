import { defineResourceApplication, type ResourceAdapter, type ResourceApplicationDefinition, type ResourceListResult } from "@dev-mainsequence/command-center-sdk/resource";
import { EXTENSIONS_API_ROOT, type CrmApi } from "../api";
import type { ModuleRecord } from "../records/types";
import { OUTREACH_SEQUENCES_PATH } from "../routes";
import { campaignQueryFilters } from "./filters";
import type { AdvanceResult, Briefing, Campaign, CampaignGraph, CompleteResult, Evidence, GraphPreview, Participant, PreparedWith, StepPrompt } from "./types";

export const OUTREACH_SEQUENCES_API_ROOT = `${EXTENSIONS_API_ROOT}${OUTREACH_SEQUENCES_PATH}`;
export type CampaignResource = "sequences" | "prompts" | "participants";

export function collectionPath(resource: CampaignResource): string {
  return `${OUTREACH_SEQUENCES_API_ROOT}/${resource}/`;
}
export function recordPath(resource: CampaignResource, uid: string): string {
  return `${collectionPath(resource)}${encodeURIComponent(uid)}/`;
}
export const pagePath = { sequences: OUTREACH_SEQUENCES_PATH, prompts: `${OUTREACH_SEQUENCES_PATH}/prompts`, participants: `${OUTREACH_SEQUENCES_PATH}/participants`, help: `/docs${OUTREACH_SEQUENCES_PATH}/` } as const;

function checked<T>(result: ResourceListResult<T>): ResourceListResult<T> {
  if (!result || !Array.isArray(result.items) || !result.pageInfo || !Number.isInteger(result.pageInfo.totalItems)) {
    throw new Error("The CRM returned an invalid collection response.");
  }
  return result;
}

export function listCampaignRecords<T>(api: CrmApi, resource: CampaignResource, input: { pageIndex: number; pageSize: number; search?: string; filters?: Readonly<Record<string, unknown>>; signal?: AbortSignal }): Promise<ResourceListResult<T>> {
  return api.request<ResourceListResult<T>>({
    path: collectionPath(resource),
    query: { page_index: input.pageIndex, page_size: input.pageSize, search: input.search?.trim(), ...campaignQueryFilters(input.filters) },
    signal: input.signal,
  }).then(checked);
}

export function campaignDefinition<T extends ModuleRecord>(api: CrmApi, resource: CampaignResource, label: string, itemLabel: string, columns: ResourceApplicationDefinition<T, string>["columns"]): ResourceApplicationDefinition<T, string> {
  const adapter: ResourceAdapter<T, string> = {
    list: request => listCampaignRecords<T>(api, resource, request),
    get: (uid, options) => api.request<T>({ path: recordPath(resource, uid), signal: options?.signal }),
  };
  return defineResourceApplication<T, string>({ id: `outreach-sequences-${resource}`, label, itemLabel, getId: item => item.uid, adapter, columns, activation: { resolve: item => ({ resource, uid: item.uid }) } });
}

export const campaignApi = {
  get: (api: CrmApi, uid: string, signal?: AbortSignal) => api.request<Campaign>({ path: recordPath("sequences", uid), signal }),
  create: (api: CrmApi, body: { name: string; objective: string; owner_uid: string; context: Record<string, unknown> }) => api.request<Campaign>({ method: "POST", path: collectionPath("sequences"), body }),
  patch: (api: CrmApi, uid: string, expected_version: number, changes: Record<string, unknown>) => api.request<Campaign>({ method: "PATCH", path: recordPath("sequences", uid), body: { expected_version, changes } }),
  archive: (api: CrmApi, uid: string, expected_version: number, archived: boolean) => api.request<Campaign>({ method: "POST", path: `${recordPath("sequences", uid)}${archived ? "archive" : "restore"}/`, body: { expected_version } }),
  validateGraph: (api: CrmApi, uid: string, graph: CampaignGraph, signal?: AbortSignal) => api.request<GraphPreview>({ method: "POST", path: `${recordPath("sequences", uid)}graph/validate/`, body: { graph }, signal }),
  saveGraph: (api: CrmApi, uid: string, expected_version: number, graph: CampaignGraph, affected_open_work: "block" | "cancel") => api.request<Campaign>({ method: "POST", path: `${recordPath("sequences", uid)}graph/`, body: { expected_version, graph, affected_open_work } }),
  prompt: (api: CrmApi, uid: string, signal?: AbortSignal) => api.request<StepPrompt>({ path: recordPath("prompts", uid), signal }),
  createPrompt: (api: CrmApi, body: Record<string, unknown>) => api.request<StepPrompt>({ method: "POST", path: collectionPath("prompts"), body }),
  patchPrompt: (api: CrmApi, uid: string, expected_version: number, changes: Record<string, unknown>) => api.request<StepPrompt>({ method: "PATCH", path: recordPath("prompts", uid), body: { expected_version, changes } }),
  participant: (api: CrmApi, uid: string, signal?: AbortSignal) => api.request<Participant>({ path: recordPath("participants", uid), signal }),
  enroll: (api: CrmApi, body: { campaign_uid: string; contact_uid: string; context: Record<string, unknown> }) => api.request<Participant>({ method: "POST", path: collectionPath("participants"), body }),
  patchParticipant: (api: CrmApi, uid: string, expected_version: number, changes: Record<string, unknown>) => api.request<Participant>({ method: "PATCH", path: recordPath("participants", uid), body: { expected_version, changes } }),
  prepare: (api: CrmApi, participant_uid: string, step_uid: string, signal?: AbortSignal) => api.request<Briefing>({ method: "POST", path: `${OUTREACH_SEQUENCES_API_ROOT}/tasks/prepare/`, body: { participant_uid, step_uid }, signal }),
  advance: (api: CrmApi, participant_uid: string, expected_version: number) => api.request<AdvanceResult>({ method: "POST", path: `${OUTREACH_SEQUENCES_API_ROOT}/tasks/advance/`, body: { participant_uid, expected_version } }),
  complete: (api: CrmApi, body: { participant_uid: string; step_uid: string; expected_version: number; task_expected_version: number; outcome_key: string; result: Record<string, unknown>; evidence: Evidence[]; prepared_with: PreparedWith }) => api.request<CompleteResult>({ method: "POST", path: `${OUTREACH_SEQUENCES_API_ROOT}/tasks/complete/`, body }),
  wait: (api: CrmApi, body: { participant_uid: string; step_uid: string; expected_version: number; wake_at: string; evidence: Evidence[] }) => api.request<Participant>({ method: "POST", path: `${OUTREACH_SEQUENCES_API_ROOT}/tasks/wait/`, body }),
  block: (api: CrmApi, body: { participant_uid: string; step_uid: string; expected_version: number; blocked_reason: string; evidence: Evidence[] }) => api.request<Participant>({ method: "POST", path: `${OUTREACH_SEQUENCES_API_ROOT}/tasks/block/`, body }),
  report: (api: CrmApi, body: { participant_uid: string; step_uid: string; expected_version: number; evidence: Evidence[]; result: Record<string, unknown> | null }) => api.request<Participant>({ method: "POST", path: `${OUTREACH_SEQUENCES_API_ROOT}/tasks/report/`, body }),
  reconcile: (api: CrmApi, body: { participant_uid: string; step_uid: string; expected_version: number; action: "resume" | "reopen" | "cancel"; next_step_uid?: string | null; finish?: boolean }) => api.request<Participant>({ method: "POST", path: `${OUTREACH_SEQUENCES_API_ROOT}/tasks/reconcile/`, body }),
};

export const formatDate = (value: unknown): string => typeof value === "string" && value ? new Date(value).toLocaleString() : "—";
export const shortUid = (value: string | null | undefined): string => value ? `${value.slice(0, 8)}…` : "—";
export const humanize = (value: string): string => value.replaceAll("_", " ");
