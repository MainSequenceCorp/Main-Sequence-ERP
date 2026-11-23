---
title: CRM
description: Learn what you can do in this application and how to complete common tasks.
audience: end-user
pageType: section
slug: /crm/
---

# CRM

Use **CRM** to manage contacts, companies, opportunities and follow-ups. Choose
**CRM** in the application’s left menu, then select a page from its submenu.

In this guide, expand **Modules → CRM** for CRM features. **General → Overview**
introduces the whole application; the other module guides remain in the same left
menu. Use **Back to application** to return to the ERP.

## Language

Shared controls such as pagination, pickers, selection, and confirmation dialogs follow the
language saved in your Command Center preferences: English, Spanish, German, French, or Italian.
Changing that language keeps your current CRM page, selections, and unsaved form entries.
CRM feature names, form labels, custom dialogs, record content, and this guide remain in English
or their original language. Unsupported languages and hosts that do not supply a language use English.

## What you can do

Maintain customer relationships, review opportunities, organize follow-ups and
record conversations. Additional CRM work areas appear when available to you.

## Choose a feature

Choose a feature from the guide navigation. The labels and order follow the CRM navigation.

| Feature | Use it when you need to… |
| --- | --- |
| [Contacts](contacts/index.md) | Find a person, see how to reach them, and understand the work and history connected to them. |
| [Companies](companies/index.md) | See an organization and the contacts and deals linked to it. |
| [Emails](emails/index.md) | Review selected email history and related follow-ups. |
| [Interactions](interactions/index.md) | Plan a particular conversation and record what was actually learned. |
| [Deals](deals/index.md) | Review opportunities by pipeline stage, amount, currency, and expected close date. |
| [Tasks](tasks/index.md) | Find follow-up work and see whether it is open or done. |
| [Activity](activity/index.md) | Review the dated history of CRM interactions. |
| [Prompts](prompts/index.md) | Save, edit, read, and copy fixed Markdown instructions. |
| [Assistant](assistant/index.md) | Ask questions in a right rail or full conversation page when your deployment enables the assistant. |
| [Solution Selling](solution-selling/index.md) | Pursue selected Contacts, prepare outreach, and maintain opportunity assessments when the optional section is enabled. |
| [Outreach Sequences](outreach-sequences/index.md) | Plan follow-up steps, enroll Contacts and complete their sequence Tasks. |
| [Google Workspace](google-workspace/index.md) | Connect your Google account and review Contacts, Gmail correspondents, and Calendar events before importing. |
| [Data transfer](data-transfer/index.md) | Bring in a supported CSV or JSON export and track its progress. This appears only where imports or exports are allowed. |
| [Settings](settings/index.md) | Set CRM currency and timezone defaults. This appears only for people allowed to configure the CRM. |

## Common CRM terms

| Term | Meaning |
| --- | --- |
| CRM | The shared place for contacts, companies, deals, tasks, settings, and relationship history. Your Main Sequence access determines which CRM features you can use. |
| Record | One saved CRM item, such as a contact, company, deal, task, note, or activity entry. |
| Owner | The teammate responsible for following up on a record. An owner helps show responsibility; it does not by itself give someone access to every record. |
| Status | A short label that describes the current state of a record, such as **Open**, **Done**, or a contact’s qualification state. |
| Tag | A reusable label used to group related records, for example **Partner prospect**. |
| Activity | A dated entry in the relationship history, such as a call, meeting, or other recorded interaction. |
| Interaction | One planned or completed call, meeting, workshop, or email exchange, including its preparation and outcome. |
| Archived | Kept for history but no longer treated as an active record. |

## How CRM information fits together

A **contact** is a person. A **company** is the organization the person works with. A **deal** is
an opportunity with a company or contact. A **task** is a follow-up that needs attention. A
**note** or **activity** records what happened and when. Opening a contact, company, or deal lets
you move between these related records rather than looking for the same information in several
places.

For example, the CRM might contain **Alex Example** as a contact at **Northstar Ltd.**, a
**Renewal 2026** deal, and an **Open** task to call Alex. Those records are separate so each can
have its own owner and history, but the CRM shows their links together.

## If you cannot see a record or feature

Features such as **Data transfer** and **Settings** appear only when your Main Sequence access
allows them. If a record is missing, clear the current search and refresh the list. Ask your
administrator for help with access; an unsaved record cannot be recovered from the CRM.
**Solution Selling** appears only when your deployment includes it. Its records remain separate
from core CRM Contacts, Companies, Deals, Tasks, and Interactions.
Open **Settings → Connectors → Google Workspace → Configure** to submit selected records. Review them in **CRM → Submitted records**. The [access guide](google-workspace/set-up-google-access.md) explains how to open the connector.
The shared **Assistant** launcher appears when ERP bootstrap supplies an available assistant. Local development
uses the local Tau runtime; a deployed Agent uses its Organization Environment. Its answers may
be inaccurate; verify important information before acting.

## If CRM cannot connect

The **CRM is unavailable** screen shows the connection or setup error instead
of opening incomplete CRM pages. Read the message, resolve the reported problem
or ask your administrator for help, then select **Retry**. Include the error
message and any error code when asking for help. If a request times out before
an error arrives, the screen tells you that no complete response was received;
it does not mean your records are missing.
