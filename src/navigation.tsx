import { defineNavigationApplication, findNavigationDestination, type NavigationDestinationDefinition } from "@dev-mainsequence/command-center-sdk/navigation";
import type { ReactNode } from "react";
import type { Capability } from "./models";

type IconProps = { className?: string };
function Icon({ className, children }: IconProps & { children: ReactNode }) {
  return <svg aria-hidden="true" className={className} fill="none" viewBox="0 0 24 24">{children}</svg>;
}

export function CrmIcon({ className }: IconProps) {
  return <img alt="" aria-hidden="true" className={className} src="/crm-people-icon-192.png" />;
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
function AssistantIcon({ className }: IconProps) {
  return <Icon className={className}><path d="m12 2 1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8L12 2Zm7 13 .6 2.4L22 18l-2.4.6L19 21l-.6-2.4L16 18l2.4-.6L19 15Z" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.6" /></Icon>;
}

function SolutionSellingIcon({ className }: IconProps) {
  return <Icon className={className}><path d="M4 19h16M6 16V7l6-3 6 3v9M9 12h6m-3-3v6" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></Icon>;
}

export function buildCrmApplication(capabilities: readonly Capability[], assistantEnabled = false) {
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
  if (assistantEnabled) destinations.push({ id: "assistant", label: "Assistant", description: "Chat with the CRM assistant", href: "/assistant", icon: AssistantIcon });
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

function CampaignsIcon({ className }: IconProps) {
  return <Icon className={className}><path d="M4 6h5v4H4zM15 4h5v4h-5zM15 12h5v4h-5zM9 8h3m0 0V6h3m-3 2v6h3M4 14h5v4H4z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></Icon>;
}

export function buildCampaignsApplication() {
  const destinations: NavigationDestinationDefinition[] = [
    { id: "campaigns.campaigns", label: "Campaigns", description: "Task graphs, enrolled contacts and A/B results", href: "/campaigns", icon: CampaignsIcon },
    { id: "campaigns.prompts", label: "Step prompts", description: "Agent Prompts with declared inputs and result fields", href: "/campaigns/prompts", icon: TasksIcon },
  ];
  return defineNavigationApplication({ id: "campaigns", label: "Campaigns", description: "Multi-step outreach graphs", href: "/campaigns", icon: CampaignsIcon, defaultDestinationId: "campaigns.campaigns", subApplications: [{ id: "campaigns.main", label: "Campaigns", destinations }] });
}

export function buildGoogleWorkspaceApplication() {
  const destinations: NavigationDestinationDefinition[] = [
    { id: "google-workspace.contacts", label: "Google Contacts", description: "Review saved Google Contacts", href: "/google-workspace/contacts", icon: PeopleIcon },
    { id: "google-workspace.gmail", label: "Gmail correspondents", description: "Review people from selected message headers", href: "/google-workspace/gmail", icon: PeopleIcon },
    { id: "google-workspace.calendar", label: "Calendar events", description: "Review events for CRM Interactions", href: "/google-workspace/calendar", icon: ActivityIcon },
  ];
  return defineNavigationApplication({ id: "google-workspace", label: "Google Workspace", description: "User-authorized imports", href: "/google-workspace/contacts", icon: TransferIcon, defaultDestinationId: "google-workspace.contacts", subApplications: [{ id: "google-workspace.main", label: "Google Workspace", destinations }] });
}

export function destinationHref(applications: readonly ReturnType<typeof buildCrmApplication>[], destinationId: string): string | null {
  for (const application of applications) {
    const href = findNavigationDestination(application, destinationId)?.destination.href;
    if (href) return href;
  }
  return null;
}
