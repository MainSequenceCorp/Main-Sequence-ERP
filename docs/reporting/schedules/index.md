---
title: Schedules
description: Activate and pause private local report refresh schedules.
audience: end-user
pageType: feature
slug: /reporting/schedules/
---

# Schedules

## Open this page

Choose **Reporting and automation → Schedules**, then open a schedule or choose **New schedule**.

## What you can do

Choose a saved report, set a fixed interval from 1 to 1,440 minutes, activate or pause
refreshes, inspect worker availability and open the latest queued run. Management
permission is required. Schedules are private to their creator.

## Common tasks

1. Enter a name, choose an active **Saved report** and set **Repeat every (minutes)**.
2. Choose **Save schedule**. A new schedule is paused.
3. Choose **Activate schedule** and confirm. The first run is due on the next worker check.
4. Confirm that the local worker is available. Refresh the saved schedule and choose
   **Open latest run** to inspect progress and results.
5. Choose **Pause schedule** to stop future refreshes. Pause before editing its settings.

## Understand what you see

The worker must be running locally for automatic progress. Its status reflects a recent
successful check for your signed-in user; a stopped worker becomes unavailable after
30 seconds. The next due time does not mean execution has succeeded. There is no burst
of missed historical runs and no overlap with an already queued or running execution.
Paused schedules retain their latest run; pausing does not cancel work already queued.

## If something goes wrong

If the worker is unavailable, ask the local operator to start it; manually queued runs
can still be continued from their detail page. Inspect failed or interrupted runs and
use their explicit recovery actions. An archived report pauses a due schedule with a
reason. Restore the report before reactivating. After uncertain changes refresh the
saved schedule; after a conflicting edit reload and review before saving. Hosted
background scheduling is not enabled in this release.
