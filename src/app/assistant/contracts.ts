export type AssistantMetadata =
    | { enabled: false; runtime: null; agent_uid: null; environment_uid: null; display_name: string | null }
    | { enabled: true; runtime: { mode: "local"; base_path: "/tau" }; agent_uid: null; environment_uid: null; display_name: string }
    | { enabled: true; runtime: { mode: "platform" }; agent_uid: string; environment_uid: string; display_name: string };

export interface AssistantViewer {
  uid: string;
  display_name: string | null;
}
