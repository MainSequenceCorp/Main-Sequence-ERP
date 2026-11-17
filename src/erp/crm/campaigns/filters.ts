/**
 * The SDK list sends each picker's string value as a filter. Map the picker
 * vocabulary to the API's strict query: "all" means no filter, and the
 * participant "attention" choice is the boolean `attention=true`.
 */
export function campaignQueryFilters(filters: Readonly<Record<string, unknown>> = {}): Record<string, unknown> {
  const query: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(filters)) {
    if (value === undefined || value === null || value === "" || value === "all") continue;
    if (key === "attention") { if (value === true || value === "attention" || value === "true") query.attention = true; continue; }
    query[key] = value;
  }
  return query;
}
