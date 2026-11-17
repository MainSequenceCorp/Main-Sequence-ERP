import type { PrompterConstraints, PrompterViolation } from "../solution-selling/types.ts";

export const MAX_DRAFT_CHARACTERS = 32768;

// Match Python len(str): Unicode code points, including spaces and line breaks.
export function characterCount(text: string): number { return Array.from(text).length; }

export function draftViolations(text: string, subject: string | null, constraints: PrompterConstraints): PrompterViolation[] {
  const result: PrompterViolation[] = [];
  for (const [field, value, configured] of [
    ["text", text, constraints.max_characters],
    ["subject", subject, constraints.max_subject_characters],
  ] as const) {
    if (value === null) continue;
    const actual = characterCount(value);
    const limit = Math.min(configured ?? MAX_DRAFT_CHARACTERS, MAX_DRAFT_CHARACTERS);
    if (actual > limit) result.push({ field, code: "max_characters_exceeded", actual, limit });
  }
  return result;
}
