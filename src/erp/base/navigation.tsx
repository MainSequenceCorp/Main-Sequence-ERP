import { defineNavigationApplication } from "@dev-mainsequence/command-center-sdk/navigation";

export const directoryResources = [
  ["countries", "Countries"], ["subdivisions", "Subdivisions"],
  ["languages", "Languages"], ["currencies", "Currencies"],
  ["parties", "People and organizations"], ["affiliations", "Affiliations"],
  ["addresses", "Addresses"], ["operating-companies", "Operating companies"],
  ["number-sequences", "Number sequences"], ["settings", "Shared defaults"],
  ["preferences", "My preferences"],
] as const;

function DirectoryIcon({ className }: { className?: string }) {
  return <svg aria-hidden="true" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M4 4h16v16H4zM4 10h16M10 10v10" /></svg>;
}

export function buildDirectoryApplication() {
  return defineNavigationApplication({
    id: "directory", label: "Business Directory", description: "People, organizations and shared settings", href: "/directory/parties", icon: DirectoryIcon,
    defaultDestinationId: "directory.parties",
    subApplications: [{ id: "directory.main", label: "Business Directory", destinations: directoryResources.map(([key, label]) => ({
      id: `directory.${key}`, label, href: `/directory/${key}`, icon: DirectoryIcon,
    })) }],
  });
}
