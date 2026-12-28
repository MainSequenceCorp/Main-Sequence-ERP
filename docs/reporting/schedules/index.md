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

Refresh a saved report at a regular interval, from once a minute to once
a day. Only you can see your schedules. You need management permission
to change them. Automatic refreshes require a local reporting service,
called the **worker**. Hosted scheduling is unavailable.

## Common tasks

1. Enter a name, choose an active **Saved report** and set **Repeat every
   (minutes)**. Enter **60** for hourly or **1440** for daily.
2. Choose **Save schedule**. A new schedule is paused.
3. Choose **Activate schedule** and confirm. The first run is due on the next worker check.
4. Confirm that the local worker is available. Refresh the saved schedule and choose
   **Open latest run** to inspect progress and results.
5. Choose **Pause schedule** to stop future refreshes. Pause before editing its settings.

## Understand what you see

The next due time tells you when ERP should request a refresh. Check **Open
latest run** to see whether it finished. ERP skips missed intervals and
avoids starting another run while one is queued or running. Pausing keeps
your previous results and lets any queued work finish.

## If something goes wrong

- **Worker unavailable.** Ask your administrator to start the service.
  The status can take 30 seconds to change. You can still open
  [Report runs](../runs/index.md) and choose **Continue run** manually.
- **Schedule paused unexpectedly.** Check whether the report was archived.
  Restore it before activating the schedule again.
- **Unsure whether an edit was saved?** Refresh the schedule. If another
  edit conflicted with yours, reload and review the saved settings first.
