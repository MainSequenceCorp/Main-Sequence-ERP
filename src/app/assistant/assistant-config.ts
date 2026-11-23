import type { AssistantMetadata } from "./contracts";

export interface PlatformAssistantConfiguration {
  mode: "platform";
  agentUid: string;
  environmentUid: string;
  displayName: string;
}
export interface LocalAssistantConfiguration {
  mode: "local";
  basePath: "/tau";
  displayName: string;
}
export type AssistantConfiguration = PlatformAssistantConfiguration | LocalAssistantConfiguration;

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Bootstrap is the only source of assistant availability and its platform identifiers. */
export function assistantConfiguration(bootstrap: { assistant?: AssistantMetadata }): AssistantConfiguration | null {
  const value = bootstrap.assistant;
  if (!value?.enabled || !value.display_name?.trim()) return null;
  if (value.runtime?.mode === "local" && value.runtime.base_path === "/tau" && value.agent_uid === null && value.environment_uid === null) {
    return { mode: "local", basePath: "/tau", displayName: value.display_name };
  }
  if (value.runtime?.mode !== "platform" || !value.agent_uid || !value.environment_uid || !uuid.test(value.agent_uid) || !uuid.test(value.environment_uid)) return null;
  return {
    mode: "platform",
    agentUid: value.agent_uid,
    environmentUid: value.environment_uid,
    displayName: value.display_name,
  };
}
