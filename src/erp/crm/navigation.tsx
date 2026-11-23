import { defineNavigationApplication, findNavigationDestination, type NavigationApplicationDefinition, type NavigationDestinationDefinition } from "@dev-mainsequence/command-center-sdk/navigation";
import type { ReactNode } from "react";
import type { Capability } from "./models";
import { OUTREACH_SEQUENCES_PATH, OUTREACH_SEQUENCES_SLUG } from "./routes";

type IconProps = { className?: string };
function Icon({ className, children }: IconProps & { children: ReactNode }) {
  return <svg aria-hidden="true" className={className} fill="none" viewBox="0 0 24 24">{children}</svg>;
}

export function CrmIcon({ className }: IconProps) {
  return <svg aria-hidden="true" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <circle cx="9" cy="10" r="2" />
    <path d="M5.5 16a3.5 3.5 0 0 1 7 0M15 10h3m-3 4h3" />
  </svg>;
}
function PeopleIcon({ className }: IconProps) {
  return <Icon className={className}><path d="M8.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20a6 6 0 0 1 12 0M16 10a3 3 0 1 0 0-6M15.5 14.5A5.5 5.5 0 0 1 21.5 20" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" /></Icon>;
}
function CompanyIcon({ className }: IconProps) {
  return <Icon className={className}><path d="M4 20V5h10v15M14 10h6v10M7.5 8h3m-3 4h3m-3 4h3m6.5-2h1" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></Icon>;
}
function DealsIcon({ className }: IconProps) {
  return <Icon className={className}><path d="M4 7h16M7 4v6m10-6v6M5.5 7h13A1.5 1.5 0 0 1 20 8.5v10a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5v-10A1.5 1.5 0 0 1 5.5 7ZM8 14h8" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></Icon>;
}
function TasksIcon({ className }: IconProps) {
  return <Icon className={className}><rect height="17" rx="2" stroke="currentColor" strokeWidth="1.8" width="16" x="4" y="3.5" /><path d="m8 9 1.5 1.5L12 8m2 2h3m-9 5 1.5 1.5L12 14m2 2h3" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></Icon>;
}
function ActivityIcon({ className }: IconProps) {
  return <Icon className={className}><path d="M3 12h4l2-5 4 10 2-5h6" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" /></Icon>;
}
function TransferIcon({ className }: IconProps) {
  return <Icon className={className}><path d="M4 7h15m-4-4 4 4-4 4M20 17H5m4 4-4-4 4-4" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></Icon>;
}
function SettingsIcon({ className }: IconProps) {
  return <Icon className={className}><circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.8" /><path d="M19 12a7 7 0 0 0-.1-1l2-1.5-2-3.4-2.4 1a7 7 0 0 0-1.8-1L14.4 3h-4l-.4 3.1a7 7 0 0 0-1.8 1l-2.4-1-2 3.4 2 1.5a7 7 0 0 0 0 2l-2 1.5 2 3.4 2.4-1a7 7 0 0 0 1.8 1l.4 3.1h4l.4-3.1a7 7 0 0 0 1.8-1l2.4 1 2-3.4-2-1.5c.1-.3.1-.7.1-1Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" /></Icon>;
}
function SolutionSellingIcon({ className }: IconProps) {
  return <Icon className={className}><path d="M4 19h16M6 16V7l6-3 6 3v9M9 12h6m-3-3v6" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></Icon>;
}

export function buildCrmApplication(capabilities: readonly Capability[]) {
  const destinations: NavigationDestinationDefinition[] = [
    { id: "contacts", label: "Contacts", description: "People and relationship history", href: "/contacts", icon: PeopleIcon },
    { id: "companies", label: "Companies", description: "Organizations and linked contacts", href: "/companies", icon: CompanyIcon },
    { id: "emails", label: "Emails", description: "Selected email history and follow-ups", href: "/emails", icon: ActivityIcon },
    { id: "interactions", label: "Interactions", description: "Calls, meetings, workshops, and email conversations", href: "/interactions", icon: ActivityIcon },
    { id: "deals", label: "Deals", description: "Pipeline board and deal records", href: "/deals", icon: DealsIcon },
    { id: "tasks", label: "Tasks", description: "Open and completed follow-ups", href: "/tasks", icon: TasksIcon },
    { id: "activity", label: "Activity", description: "CRM event timeline", href: "/activity", icon: ActivityIcon },
    { id: "prompts", label: "Prompts", description: "Reusable fixed Markdown instructions", href: "/prompts", icon: TasksIcon },
  ];
  if (capabilities.includes("crm.transfer.import")) destinations.push({ id: "submitted-records", label: "Submitted records", href: "/submitted-records", icon: TransferIcon });
  if (capabilities.includes("crm.transfer.import") || capabilities.includes("crm.transfer.export")) destinations.push({ id: "data-transfer", label: "Data transfer", description: "Imports and durable run history", href: "/data-transfer", icon: TransferIcon });
  if (capabilities.includes("crm.configure")) destinations.push({ id: "settings", label: "Settings", description: "CRM configuration", href: "/settings", icon: SettingsIcon });
  return defineNavigationApplication({ id: "crm", label: "CRM", description: "Customer relationships and sales", href: "/contacts", icon: CrmIcon, defaultDestinationId: "contacts", subApplications: [{ id: "crm.main", label: "CRM", destinations }] });
}

export function buildSolutionSellingApplication() {
  const destinations: NavigationDestinationDefinition[] = [
    { id: "solution-selling.leads", label: "Leads", description: "People selected for outreach and their next action", href: "/solution-selling/leads", icon: PeopleIcon },
    { id: "solution-selling.prospecting-profiles", label: "Prospecting profiles", description: "Reusable role and potential-pain guidance", href: "/solution-selling/prospecting-profiles", icon: CompanyIcon },
    { id: "solution-selling.prompters", label: "Prompters", description: "Reusable drafts for introductions and conversations", href: "/solution-selling/prompters", icon: TasksIcon },
    { id: "solution-selling.opportunities", label: "Opportunities", description: "Maintained Solution Selling assessments of deals", href: "/solution-selling/opportunities", icon: DealsIcon },
    { id: "solution-selling.diagnoses", label: "Diagnoses", description: "Conversation-specific questions and conclusions", href: "/solution-selling/diagnoses", icon: ActivityIcon },
  ];
  return defineNavigationApplication({ id: "solution-selling", label: "Solution Selling", description: "Prospecting and opportunity methodology", href: "/solution-selling/leads", icon: SolutionSellingIcon, defaultDestinationId: "solution-selling.leads", subApplications: [{ id: "solution-selling.main", label: "Solution Selling", destinations }] });
}

function OutreachSequencesIcon({ className }: IconProps) {
  return <Icon className={className}><path d="M4 6h5v4H4zM15 4h5v4h-5zM15 12h5v4h-5zM9 8h3m0 0V6h3m-3 2v6h3M4 14h5v4H4z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></Icon>;
}

export function buildOutreachSequencesApplication() {
  const id = OUTREACH_SEQUENCES_SLUG;
  const label = "Outreach Sequences";
  const destinations: NavigationDestinationDefinition[] = [
    { id: `${id}.sequences`, label, description: "Task graphs, enrolled contacts and A/B results", href: OUTREACH_SEQUENCES_PATH, icon: OutreachSequencesIcon },
    { id: `${id}.prompts`, label: "Step prompts", description: "Agent Prompts with declared inputs and result fields", href: `${OUTREACH_SEQUENCES_PATH}/prompts`, icon: TasksIcon },
  ];
  return defineNavigationApplication({ id, label, description: "Multi-step outreach graphs", href: OUTREACH_SEQUENCES_PATH, icon: OutreachSequencesIcon, defaultDestinationId: `${id}.sequences`, subApplications: [{ id: `${id}.main`, label, destinations }] });
}

export function destinationHref(applications: readonly NavigationApplicationDefinition[], destinationId: string): string | null {
  for (const application of applications) {
    const href = findNavigationDestination(application, destinationId)?.destination.href;
    if (href) return href;
  }
  return null;
}
