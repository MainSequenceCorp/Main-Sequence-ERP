const DEFAULT_DESTINATION = "contacts";
const RELATED_RESOURCE_ROUTES = new Set(["notes", "tags"]);
const SOLUTION_SELLING_ROUTES = new Set(["leads", "prospecting-profiles", "prompters", "opportunities", "diagnoses"]);
export const OUTREACH_SEQUENCES_SLUG = "outreach-sequences";
export const OUTREACH_SEQUENCES_PATH = `/${OUTREACH_SEQUENCES_SLUG}`;

export interface ApplicationRouteResolution {
  activeDestinationId: string;
  routeParts: string[];
  problem?: "retired-outreach-route" | "outreach-unavailable";
}

export function resolveApplicationRoute(
  pathname: string,
  visibleDestinationIds: ReadonlySet<string>,
  solutionSellingEnabled = false,
  outreachSequencesEnabled = false,
): ApplicationRouteResolution {
  const parts = pathname.split("/").filter(Boolean);
  const requested = parts[0] ?? DEFAULT_DESTINATION;
  if (requested === "solution-selling" && solutionSellingEnabled && SOLUTION_SELLING_ROUTES.has(parts[1])) {
    return { activeDestinationId: `solution-selling.${parts[1]}`, routeParts: parts };
  }
  if (requested === "campaigns") {
    return { activeDestinationId: "", routeParts: parts, problem: "retired-outreach-route" };
  }
  if (requested === OUTREACH_SEQUENCES_SLUG) {
    if (!outreachSequencesEnabled) {
      return { activeDestinationId: "", routeParts: parts, problem: "outreach-unavailable" };
    }
    return { activeDestinationId: `${OUTREACH_SEQUENCES_SLUG}.${parts[1] === "prompts" ? "prompts" : "sequences"}`, routeParts: parts };
  }
  if (visibleDestinationIds.has(requested)) {
    return { activeDestinationId: requested, routeParts: parts.length ? parts : [requested] };
  }
  if (RELATED_RESOURCE_ROUTES.has(requested) && parts.length === 2 && parts[1] !== "new") {
    return { activeDestinationId: DEFAULT_DESTINATION, routeParts: parts };
  }
  return { activeDestinationId: DEFAULT_DESTINATION, routeParts: [DEFAULT_DESTINATION] };
}
