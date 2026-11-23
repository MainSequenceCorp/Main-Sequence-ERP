import { useMemo } from "react";
import { ResourceListPage } from "@dev-mainsequence/command-center-sdk/views";
import { createResourceDefinition, type CrmApi } from "../api";
import { addressLabel, type EmailSummary } from "./types";
const stamp = (value: string | null) => value ? new Date(value).toLocaleString() : "Not recorded";

export function EmailCollection({ api, navigate, filters, embedded = false, actions = [] }: {
  api: CrmApi; navigate: (href: string) => void; filters?: Record<string, unknown>; embedded?: boolean;
  actions?: { id: string; label: string; onSelect: () => void; tone?: "primary" }[];
}) {
  const definition = useMemo(() => createResourceDefinition<EmailSummary>(api, "email-messages", "Emails", [
    { id: "subject", header: "Email", importance: "primary", sortableKey: "subject", getValue: item => item.subject || "(No subject)" },
    { id: "sender", header: "From", importance: "secondary", renderCell: item => addressLabel(item.sender) },
    { id: "sent-at", header: "Sent", importance: "secondary", sortableKey: "sent_at", renderCell: item => stamp(item.sent_at) },
    { id: "source", header: "Source", importance: "tertiary", getValue: item => item.source === "manual" ? "Manually recorded" : item.source },
  ], "Email"), [api]);
  return <ResourceListPage definition={definition} embedded={embedded} filters={filters} searchable refreshable
    pageSize={25} tablePresentation="auto" primaryActions={actions} emptyContent="No saved emails match this selection."
    searchPlaceholder="Search email subject, people and body" navigation={{ open: intent => navigate(`/emails/${encodeURIComponent(String(intent.uid))}`) }} />;
}
