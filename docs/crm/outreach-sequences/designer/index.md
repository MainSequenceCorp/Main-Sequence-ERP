---
title: Design an outreach sequence
description: Build and edit the task graph with the canvas or the keyboard outline, validate it, and save one versioned change.
audience: end-user
pageType: feature
slug: /outreach-sequences/designer/
---

# Design an outreach sequence

## Open this page

Select **Outreach Sequences → Outreach Sequences**, then **New outreach sequence** or an existing sequence. The **Designer** tab shows the graph. You need permission to edit records to change it.

## What you can do

Create the sequence with a name, a Markdown objective and shared context (a JSON object with the facts prompts may use, such as the offer). Then add steps. Each step is a task definition: a title, the task text, completion criteria, the outcomes it can end with, and one step prompt or two A/B variants with allocation weights. Connect every outcome to a next step or to **Finish**, optionally with a delay in hours. Choose the entry step.

## Common tasks

**Add a step** with the toolbar button, then edit it in the side panel. **Connect an outcome** by clicking the outcome chip on a card and then the next card or **Finish**, or by choosing the next step in the **Steps and connections** list below the canvas, which also sets the delay. Drag cards to arrange them; positions are presentation only and never change behavior.

**A/B variants**: add a second variant and the comparison appears: a comparison key, the control variant, the metric step, the success outcomes at that step and an observation window in days. Both variants' prompts must declare the same inputs and result fields.

**Input bindings** map a prompt's declared inputs to data paths such as `campaign.context.offer`, `contact.first_name`, `participant.context.note` or `previous.<step uid>.result.message`.

Select **Validate** to see diagnostics (a missing connection, a cycle, an unreachable step, an unknown outcome, a prompt mismatch) and the impact on current participants. Select **Save graph** to save the whole graph as one change. Drafts may be saved with diagnostics; **Activate** and edits to a running sequence require none.

## Understand what you see

The sequence summary shows its status (**draft**, **active**, **paused**, **completed**) and the number of participants. A running sequence can be paused, resumed or marked completed. Editing a step that participants are working on blocks their open tasks for reconciliation; retiring a step keeps its history and either blocks or, with the cancel policy, archives its open tasks. Changing prompts, weights or the comparison marks earlier A/B assignments as changed exposure.

## If something goes wrong

If saving reports a version conflict, select **Read saved version**; your draft stays on screen and you can keep it against the new version or discard it. A failed save changes nothing. If the browser lost the response, read the saved version before saving again.
