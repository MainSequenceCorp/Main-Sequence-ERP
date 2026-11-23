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

function SettingsIcon({ className }: { className?: string }) {
  return <svg aria-hidden="true" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3" /><path d="m10 3-.5 3-2 1-2.5-1-2 3 2 2v2l-2 2 2 3 2.5-1 2 1 .5 3h4l.5-3 2-1 2.5 1 2-3-2-2v-2l2-2-2-3-2.5 1-2-1L14 3Z" /></svg>;
}

export function buildAdministrationApplication(canManageModules = false) {
  return defineNavigationApplication({
    id: "administration", label: "Settings", description: "Organization settings and reference data", href: "/directory/operating-companies", icon: SettingsIcon,
    defaultDestinationId: "directory.operating-companies",
    subApplications: [
      { id: "administration.erp", label: "ERP settings", destinations: [
        { id: "erp.user-preferences", label: "User Preferences", href: "/user-preferences", icon: SettingsIcon },
        { id: "erp.connectors", label: "Connectors", href: "/connectors", icon: SettingsIcon },
        ...(canManageModules ? [{ id: "erp.modules", label: "Modules", href: "/module-settings", icon: SettingsIcon }] : []),
      ] },
      { id: "administration.organization", label: "Organization settings", destinations: destinations(organizationSettings) },
      { id: "administration.reference", label: "Reference data", destinations: destinations(referenceData) },
    ],
  });
}
