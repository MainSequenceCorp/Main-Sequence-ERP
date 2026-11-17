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

Follow each source step, continue manually, cancel unfinished work, retry a failed step
or recover an expired interrupted step. Successful results support source drill-down,
CSV download and checking current source versions.

## Common tasks

1. Open a queued run and choose **Continue run** for each source, or wait for the local worker.
2. Review **Saved results**, source counts and the capture window after success.
3. Review commercial totals and invoice source links. Open an invoice or Sales order
   to inspect its owner record. Select a captured row to open its original module.
4. Choose **Check current sources** to identify changed or missing captured records.
5. Choose **Download CSV** for the retained source rows.

## Understand what you see

States are queued, running, failed, succeeded and cancelled. Completed steps remain
saved across retries. Successful results are immutable: a source check does not refresh
the captured amounts. Queue a fresh run to capture new records or current values.

Linked invoices show whether the Sales order was captured, outside this capture,
unlinked or inconsistent. Separate order and invoice figures describe different stages;
do not add them as revenue. Recorded allocations are Finance records, not executed payments.
CSV protects spreadsheet formula prefixes. Results require current permission for every
source, including when exporting or checking versions.

## If something goes wrong

Read the failed step, resolve its source access or search limit, then choose **Retry
failed step** and continue. A running source claim expires after two minutes; **Recover
interrupted step** becomes available after expiry. Recovery prevents the old worker
from saving output. **Cancel run** stops unfinished work without changing source records.
After an uncertain action use **Refresh saved record** or **Reload saved record** before
another attempt. The worker never automatically retries failures or expired claims.
