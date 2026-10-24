const DEFAULT_DESTINATION = "contacts";
const RELATED_RESOURCE_ROUTES = new Set(["notes", "tags"]);
const SOLUTION_SELLING_ROUTES = new Set(["leads", "prospecting-profiles", "prompters", "opportunities", "diagnoses"]);
const GOOGLE_WORKSPACE_ROUTES = new Set(["contacts", "gmail", "calendar"]);
const CAMPAIGN_SUBSECTIONS = new Set(["prompts"]);

export interface ApplicationRouteResolution {
  activeDestinationId: string;
  routeParts: string[];
}

export function resolveApplicationRoute(
  pathname: string,
  visibleDestinationIds: ReadonlySet<string>,
  solutionSellingEnabled = false,
  googleWorkspaceEnabled = false,
  campaignsEnabled = false,
): ApplicationRouteResolution {
  const parts = pathname.split("/").filter(Boolean);
  const requested = parts[0] ?? DEFAULT_DESTINATION;
  if (requested === "solution-selling" && solutionSellingEnabled && SOLUTION_SELLING_ROUTES.has(parts[1])) {
    return { activeDestinationId: `solution-selling.${parts[1]}`, routeParts: parts };
  }
  if (requested === "campaigns" && campaignsEnabled) {
    return { activeDestinationId: CAMPAIGN_SUBSECTIONS.has(parts[1]) ? `campaigns.${parts[1]}` : "campaigns.campaigns", routeParts: parts };
  }
  if (requested === "google-workspace" && googleWorkspaceEnabled) {
    const source = parts.length === 1 ? "contacts" : parts[1];
    if (parts.length <= 2 && GOOGLE_WORKSPACE_ROUTES.has(source)) {
      return { activeDestinationId: `google-workspace.${source}`, routeParts: ["google-workspace", source] };
    }
  }
  if (visibleDestinationIds.has(requested)) {
    return { activeDestinationId: requested, routeParts: parts.length ? parts : [requested] };
  }
  if (RELATED_RESOURCE_ROUTES.has(requested) && parts.length === 2 && parts[1] !== "new") {
    return { activeDestinationId: DEFAULT_DESTINATION, routeParts: parts };
  }
  return { activeDestinationId: DEFAULT_DESTINATION, routeParts: [DEFAULT_DESTINATION] };
}
