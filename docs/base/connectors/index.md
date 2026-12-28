---
title: Connectors
description: Check access to Banking and Google Workspace and find the records you bring into ERP.
audience: end-user
pageType: feature
slug: /settings/connectors/
---

# Connectors

## Open this page

Choose **Settings → Connectors**. Use **Search connectors** to find
**Banking** or **Google Workspace**. The list depends on your access.

## What you can do

An administrator decides which services are available in ERP. If you see
**Configure**, you can open that service’s window and check your account
permissions. Turning on a connector alone does not connect an account.

## Common tasks

| I want to… | Start here | Check the result here |
| --- | --- | --- |
| Review bank transactions | [Connect a bank account](banking.md) | [Finance → Bank reconciliation](../../finance/bank-reconciliation/index.md) |
| Save a Google contact | [Google Contacts](../../crm/google-workspace/contacts/index.md) | [Business Directory → People](../people/index.md) |
| Add a sender or recipient to CRM | [Gmail correspondents](../../crm/google-workspace/gmail/index.md) | [CRM → Contacts](../../crm/contacts/index.md) |
| Record a meeting | [Calendar events](../../crm/google-workspace/calendar/index.md) | [CRM → Interactions](../../crm/interactions/index.md) |
| Share a particular Gmail message | [Review the message and audience](../../crm/emails/index.md) | [CRM → Emails](../../crm/emails/index.md) |
| Find a purchase from the Inbox | [Google Workspace](../../crm/google-workspace/index.md) | [Invoices and bills](../../finance/invoices/index.md) or [Employee expenses](../../finance/employee-expenses/index.md) |

To make a connector available as an administrator, check the requirements
beside **Access in ERP**. For example, Banking needs Finance. If an approval
is needed, check with your team before activating a module for everyone in
[Settings → Modules](../modules/index.md). Turn on the connector and check
that **On** appears. Select **Configure** to review the account in its own
window. Close the window to return to the list.

## Understand what you see

**Access in ERP** shows whether the service is available in this environment.
Switching it off closes its settings. Saved ERP records remain in place.
To withdraw account permission, use the connector’s disconnect option.

## If something goes wrong

- **No connectors match your search.** Clear the search. If the service is
  still missing, ask your administrator whether it is available to you.
- **Configure is missing.** Check that access is on. Some entries have no
  settings window. For **Configuration unavailable** or **Access denied**,
  ask your administrator to check the connector and your access.
- **The window failed to open.** Select **Retry** if offered. This reopens
  the window without starting an import or sync.
