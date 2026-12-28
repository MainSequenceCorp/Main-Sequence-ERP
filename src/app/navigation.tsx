import { defineNavigationApplication } from "@dev-mainsequence/command-center-sdk/navigation";

function DocumentationIcon({ className }: { className?: string }) {
  return <svg aria-hidden="true" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5C9 3 5 3 3 4v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-2-1-6-1-9 1Zm0 0v15" /></svg>;
}

export const documentationDestination = {
  id: "erp.documentation", label: "Documentation", href: "/docs/", icon: DocumentationIcon,
};
export const documentationApplication = defineNavigationApplication({
  ...documentationDestination, description: "Help for all ERP sections and connectors", subApplications: [],
});

function TutorialsIcon({ className }: { className?: string }) {
  return <svg aria-hidden="true" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="m2 9 10-5 10 5-10 5zM6 11v6q6 5 12 0v-6M22 9v7" />
  </svg>;
}

export const tutorialsDestination = {
  id: "erp.tutorials", label: "Tutorials", href: "/tutorials", icon: TutorialsIcon,
};
export const tutorialsApplication = defineNavigationApplication({
  ...tutorialsDestination, description: "Guided tours of ERP sections and connectors", subApplications: [],
});
