import type { CrmRecord } from "../api";

export interface PromptSummary extends CrmRecord {
  name: string;
  description: string | null;
  version: number;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
}
export interface Prompt extends PromptSummary { content_markdown: string }
export interface PromptDraft { name: string; description: string; content_markdown: string }

export function promptValidation(draft: PromptDraft): string | null {
  if (!draft.name.trim() || draft.name.length > 255) return "Provide a name of at most 255 characters.";
  if (draft.description.length > 2000) return "Description must be at most 2,000 characters.";
  if (!draft.content_markdown.trim()) return "Write some Markdown before saving.";
  if (Object.values(draft).some(value => value.includes("\0"))) return "NUL characters are not supported.";
  if (new TextEncoder().encode(draft.content_markdown).length > 65536) return "Markdown must be at most 64 KiB in UTF-8.";
  return null;
}

// Remote images would make a network request just by viewing someone else's prompt.
// Only explicit safe links are navigable; raw HTML and MDX are never executed.
export function safePromptUrl(value: string): string {
  return /^(https?:\/\/|mailto:|#)/i.test(value) ? value : "";
}
