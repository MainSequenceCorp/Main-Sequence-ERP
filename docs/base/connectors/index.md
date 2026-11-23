---
title: Connectors
description: Find and connect services, then manage their configuration.
audience: end-user
pageType: feature
slug: /settings/connectors/
---

# Connectors

## Open this page

Open **Settings → Connectors** to see the optional connectors configured for
your environment.

## What you can do

Search the catalog by connector name. Select **Configure** to open an approved
connector in a modal. Close it to return to the catalog. Select **Details**
to see workflow permissions. Administrators can enable or disable workflows there.

If a connector offers approved MCP tools, use **Copy MCP endpoint** to connect a
compatible MCP client and sign in with Main Sequence. Select **Open agent** when
the connector offers an Agent you can use.

## Common tasks

1. Select **Configure** on the Google Workspace row.
2. In the configuration modal, select **Connect Google Workspace**, then
   **Authorize Google in a new tab**. Choose the Google account you want to use
   and return to ERP.
3. Select **Grant access** for the feature you want to use. Google may ask you
   to approve access for that feature on the connected account.
4. Select **Review available records** to preview items and submit them to CRM
   for review. To disconnect the account, select **Disconnect Google Workspace**.

For Banking, open **Configure** on the Banking row and select the source
account you want to manage in the configuration modal.

## Understand what you see

Previously saved Contacts, email and Interactions stay in CRM after disconnect. An
administrator can disable the workflow for everyone while retaining individual
account connections.

New connector deployments appear automatically. Administrators can select
**Review** for a connector awaiting approval, then approve its configuration
site, MCP server, or Agent separately. Use the corresponding **Revoke** action
to remove that approval. Main Sequence resource access still applies to MCP
and Agent use.

Through the connector registry, an administrator can limit a workflow
to ERP administrators and choose where to place its link. Google Workspace workflows may appear under
**Integrations → Google Workspace**, and Bank reconciliation may appear
in **Finance**. Administrator-only workflows can also appear in the connector's
configuration. You need the workflow's usual CRM or Finance permissions.

## If something goes wrong

If you see **Disconnect pending**, wait for CRM to finish closing the
connection or select **Retry disconnect**.

If a feature's **Grant access** action is unavailable, check that the
administrator has enabled the feature and that you have CRM import access.
