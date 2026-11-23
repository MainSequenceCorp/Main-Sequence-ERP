---
title: Participants and tasks
description: "Enroll contacts and work their sequence tasks: briefing, outcome, wait, block, report and reconcile."
audience: end-user
pageType: feature
slug: /outreach-sequences/participants/
---

# Participants and tasks

## Open this page

Open an outreach sequence and select **Participants**, then a participant row. You need permission to create records to enroll and to edit records to work tasks.

## What you can do

Enroll an existing Contact once per sequence; enrolling schedules the entry step and sends nothing. The participant page shows the current step, when it becomes eligible and every task created so far with its state: **open**, **waiting**, **blocked**, **completed** or **cancelled**.

## Common tasks

**Create next task** makes the CRM Task for the scheduled step and assigns the prompt variant; selecting it again finds the existing task instead of creating another. **Prepare briefing** reads the current objective, step, assigned prompt, resolved inputs, allowed outcomes and next steps without changing anything. Do the work yourself or with the assistant, then **Submit outcome** with the outcome, the result fields the prompt declares and at least one evidence item. The task completes and the participant moves to the next step, waits for the connection's delay or finishes.

**Wait** records when to reconsider a task; **Block** records what stops it; **Report facts** saves evidence or partial results without completing. **Pause**, **Resume** and **Withdraw** change the participant; withdrawing archives open tasks. **Reroute** sends a participant to a step that has no task yet after a live edit.

## Understand what you see

If the step, prompt or sequence changed after you prepared the briefing, submitting an outcome saves the facts and marks the task **blocked** as a stale briefing instead of routing. Completing an outreach sequence task from the Tasks page blocks it as *outcome required*; reopening a completed one blocks it as *task reopened*. **Reconcile** resolves blocked work: **reopen** refreshes the briefing, **resume** accepts the stored result against the current graph, and **cancel** archives the task and reroutes or finishes the participant.

## If something goes wrong

Commands check the participant's version. After a conflict or a lost response, select **Read saved version** before trying again; a task cannot be created twice for the same step.
