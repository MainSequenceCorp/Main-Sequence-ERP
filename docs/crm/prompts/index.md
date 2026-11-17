---
title: Prompts
description: Save, edit, read, and copy reusable fixed Markdown instructions in the CRM.
audience: end-user
pageType: feature
slug: /prompts/
---

# Prompts

## Open this page

Select **Prompts** in the CRM navigation. You need CRM read access. Creating,
editing, and archiving require the corresponding CRM permissions; unavailable
actions are not shown. Prompts are available independently of optional modules.
**Prompt help** opens this guide in a separate tab without leaving your draft.

## What you can do

Save fixed Markdown instructions, edit formatted content inline or use source
mode, read the rendered document, and copy its Markdown for use elsewhere.
Prompts do not automatically call an AI model, send a message, or replace
variables. Text such as `{{ contact.first_name }}` stays literal.

This core library is separate from Solution Selling **Prompters**, which are
templates for personalized outreach drafts.

## Information in a prompt

| Field | What it means |
| --- | --- |
| Name | Required label, at most 255 characters. Names do not have to be unique. |
| Description | Optional explanation of when to use it, at most 2,000 characters. |
| Markdown content | Required, non-blank instructions, at most 64 KiB in UTF-8. |
| Updated | When the saved record was last changed. |
| Archived | Hidden from the active list but kept for restoration. |

## Common tasks

### Create or edit

Select **New prompt**, enter a name and optional description, and write your
instructions. **Formatted** offers headings, emphasis, links, lists, tables,
quotes, and code blocks. **Source** exposes the Markdown directly with a live
preview below it. Switching modes without editing keeps the exact source;
formatted edits can normalize Markdown syntax. Unsupported constructs stay in
source mode so their content is not lost.

Select **Save prompt** to persist it. To change a saved document, open it and
select **Edit prompt**. There is no autosave. **Cancel** or leaving the page
asks before discarding an unsaved draft.

### Find, read, and copy

Search names and descriptions, sort by name or date, and use the list's pages
(50 records per page). The list loads only metadata, not every prompt body.
Open a prompt to read formatted Markdown or select **Markdown source** to see
its stored text. **Copy Markdown** copies the fixed source, not a personalized
or automatically executed result. If clipboard access is unavailable, copy
from the source view manually.

### Archive or restore

Open a prompt, select **Archive prompt**, and confirm. Its content is retained.
Choose **Archived** in the list's Status filter, open the record, select
**Restore prompt**, and confirm to return it to the active list. Restore before
editing an archived prompt. There is no permanent-delete action.

## Understand what you see

Raw HTML and executable MDX are not rendered. Code blocks are text only. Unsafe
links are not clickable. Images are displayed as alternative text rather than
automatically fetching a remote image. Saving or previewing Markdown does not
execute its instructions.

## If something goes wrong

If someone changes or archives a prompt while you edit, the save is rejected
and your draft stays open. Select **Read latest saved version**, compare the
saved content, then either **Use saved content** or explicitly **Keep draft
against this version** before saving again. The second choice replaces the
reviewed version with your draft; it is not an automatic merge.

If a save loses its response, it might already have succeeded. Do not repeat
the write. Read the saved version first; for a new prompt, copy your draft and
check the list before creating another. **Copy draft Markdown** helps retain
content. Drafts are held in the open page, not permanently backed up; changing
accounts or closing the page can discard them.

If the list is empty, clear your search or check the Status filter. If loading
fails, use **Refresh** or **Read saved version** and check your access with your
administrator. The body limit counts UTF-8 bytes, so some characters take more
than one byte.
