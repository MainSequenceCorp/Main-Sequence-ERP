const uuid = /\b(?:[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}|[0-9a-f]{32})\b/i;
const identifierFragment = /\b[0-9a-f]{8,31}\b/gi;

export function normalizeDisplayName(value: unknown, uid?: string): string | undefined {
  if (typeof value !== "string") return undefined;
  const label = value.trim();
  if (!label || /^(undefined|null)$/i.test(label) || uuid.test(label) || label.toLowerCase() === uid?.toLowerCase()) {
    return undefined;
  }
  const compactUid = uid?.replaceAll("-", "").toLowerCase();
  if (compactUid && /^[0-9a-f]{32}$/.test(compactUid) &&
      (label.toLowerCase().match(identifierFragment) ?? []).some(part => compactUid.startsWith(part) || compactUid.endsWith(part))) {
    return undefined;
  }
  return label;
}

export function recordDisplayName(row: Record<string, unknown>): string | undefined {
  const uid = typeof row.uid === "string" ? row.uid : undefined;
  const displayName = row.display_name === "Unnamed record" ? undefined : row.display_name;
  for (const candidate of [displayName, row.name, row.title, row.text, row.code]) {
    const label = normalizeDisplayName(candidate, uid);
    if (label) return label;
  }
  return undefined;
}
