---
title: Saved reports
description: Choose a private report kind and source search.
audience: end-user
pageType: feature
slug: /reporting/definitions/
---

# Saved reports

## Open this page

Choose **Reporting and automation → Saved reports**. Open a report or choose **New report**.

## What you can do

Name, save, edit and archive your report definitions, then queue a run. Definition
editing and execution are separate permissions. Archived reports retain their history.

## Common tasks

1. Enter a name and choose **Commercial reconciliation** or **Operations status**.
2. Optionally enter **Source search**. Each source applies its own search behavior.
3. Choose **Save report**, then **Run report** to open the queued execution.
4. Use [Report runs](../runs/index.md) to continue manually or follow worker progress.

## Understand what you see

Commercial reports read confirmed Sales orders and posted customer Finance invoices.
They show order net, invoice net/total, recorded allocations and remaining amounts
separately, grouped by company and currency. Operations reports count source states.
A run freezes the definition and search; later edits affect future runs only.
Archive prevents new runs. The worker pauses due schedules for archived definitions.

## If something goes wrong

Narrow the search if a source exceeds 200 records. A missing module or denied source
permission fails visibly instead of producing a partial total. Reload after a conflicting
edit. After an uncertain save use **Check saved record**; after an uncertain queue use
**Check queued run** before repeating the action. These checks inspect the original
attempt. Save or discard edits before navigating away.
