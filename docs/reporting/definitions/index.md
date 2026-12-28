---
title: Saved reports
description: Choose what a report includes and run it whenever you need fresh figures.
audience: end-user
pageType: feature
slug: /reporting/definitions/
---

# Saved reports

## Open this page

Choose **Reporting and automation → Saved reports**. Open a report or choose **New report**.

## What you can do

Save a report to reuse the same settings. You can have permission to edit a
report without permission to run it. Archiving keeps the results of past runs.

## Common tasks

1. Enter a name and choose **Commercial reconciliation** or **Operations status**.
2. To narrow the results, enter **Source search**. Each module searches the
   fields it supports. Check the records included in the first run.
3. Choose **Save report**, then **Run report**.
4. Open [Report runs](../runs/index.md) to follow progress or continue manually.

## Understand what you see

Commercial reports read confirmed Sales orders and posted customer Finance invoices.
They show order net, invoice net/total, recorded allocations and remaining amounts
separately, grouped by company and currency. Operations reports count source states.
Changing the search only affects future runs. Archiving prevents new runs.
When the next scheduled refresh comes due, the service pauses the schedule.

## If something goes wrong

- If a module has more than 200 matches, narrow the search.
- If you cannot read one of the sources, the report stops. Ask your
  administrator to check that module and your permissions.
- If you lost the connection, choose **Check saved record** after a save or
  **Check queued run** after starting a run. Check the result before retrying.
  If someone else changed the report, reload it and review their edits.
