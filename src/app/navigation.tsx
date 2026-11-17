import { defineNavigationApplication } from "@dev-mainsequence/command-center-sdk/navigation";

function DocumentationIcon({ className }: { className?: string }) {
  return <svg aria-hidden="true" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5C9 3 5 3 3 4v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-2-1-6-1-9 1Zm0 0v15" /></svg>;
}

export const documentationDestination = {
  id: "erp.documentation", label: "Documentation", href: "/docs/", icon: DocumentationIcon,
};
export const documentationApplication = defineNavigationApplication({
  ...documentationDestination, description: "User guides for CRM, Business Directory, Settings and Catalog", subApplications: [],
});
