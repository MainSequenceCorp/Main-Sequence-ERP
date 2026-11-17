import { defineNavigationApplication } from "@dev-mainsequence/command-center-sdk/navigation";

export const directoryResources = [
  ["parties", "People and organizations"], ["affiliations", "Affiliations"],
  ["addresses", "Addresses"],
] as const;
const organizationSettings = [
  ["operating-companies", "Operating companies"], ["number-sequences", "Number sequences"],
  ["settings", "Shared defaults"],
] as const;
const referenceData = [
  ["countries", "Countries"], ["subdivisions", "Subdivisions"],
  ["languages", "Languages"], ["currencies", "Currencies"],
] as const;

export function baseNavigationId(path: string) {
  const key = path.split("/")[2];
  return [...organizationSettings, ...referenceData].some(([resource]) => resource === key)
    ? "administration" : "directory";
}

function destinations(resources: readonly (readonly [string, string])[]) {
  return resources.map(([key, label]) => ({
    id: `directory.${key}`, label, href: `/directory/${key}`, icon: DirectoryIcon,
  }));
}

function DirectoryIcon({ className }: { className?: string }) {
  return <svg aria-hidden="true" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M4 4h16v16H4zM4 10h16M10 10v10" /></svg>;
}

export function buildDirectoryApplication() {
  return defineNavigationApplication({
    id: "directory", label: "Business Directory", description: "People, organizations and relationships", href: "/directory/parties", icon: DirectoryIcon,
    defaultDestinationId: "directory.parties",
    subApplications: [
      { id: "directory.main", label: "Business Directory", destinations: destinations(directoryResources) },
      { id: "directory.personal", label: "Personal", destinations: destinations([["preferences", "My preferences"]]) },
    ],
  });
}

export function buildAdministrationApplication() {
  return defineNavigationApplication({
    id: "administration", label: "Administration", description: "Organization settings and reference data", href: "/directory/operating-companies", icon: DirectoryIcon,
    defaultDestinationId: "directory.operating-companies",
    subApplications: [
      { id: "administration.organization", label: "Organization settings", destinations: destinations(organizationSettings) },
      { id: "administration.reference", label: "Reference data", destinations: destinations(referenceData) },
    ],
  });
}
