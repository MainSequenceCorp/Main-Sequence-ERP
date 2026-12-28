---
title: Report runs
description: Inspect source progress, recover interrupted work and review saved results.
audience: end-user
pageType: feature
slug: /reporting/runs/
---

# Report runs

## Open this page

Choose **Reporting and automation → Report runs**, or use **Run report** on a saved report.

## What you can do

Check whether your report finished. You can inspect the records behind the
totals, download a CSV or pick up an interrupted run.

## Common tasks

1. Open a queued run. Choose **Continue run** for each source or wait for
   the local reporting service, called the **worker**, to do this for you.
2. Review **Saved results**, source counts and the capture window after success.
3. Select a row to open the original record, such as a sales order or invoice.
4. Choose **Check current sources** to identify changed or missing captured records.
5. Choose **Download CSV** to save a copy of the rows from this run.

## Understand what you see

**Queued** means the run is waiting to start. **Running** means work has
begun. When the run succeeds, **Check current sources** compares the saved
rows with today’s records. To include new records or update amounts, start a
new run.

An invoice can refer to an order outside the search results. Check the link
before assuming the order is missing. Keep order and invoice amounts separate
to avoid counting a sale twice. An allocation shows how Finance applied a
payment. Check the bank statement to verify the transfer. Viewing, exporting
and comparing results require access to all sources.

## If something goes wrong

- **Failed.** Check the message for a missing permission or too many matches.
  If you fix access, choose **Retry failed step**. Completed steps stay saved.
  To change the search, edit the saved report and start a new run.
- **Stuck on Running.** After two minutes, look for **Recover interrupted
  step**. Choose it to resume. Failed or interrupted steps need your action.
- **Unsure whether an action worked?** Choose **Refresh saved record** or
  **Reload saved record** before trying again. **Cancel run** stops remaining
  work and leaves the original records unchanged.
