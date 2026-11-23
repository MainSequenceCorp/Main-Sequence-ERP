---
title: Step prompts
description: Create Agent Prompts with declared inputs and result fields, or specialize an existing Agent Prompt for sequence steps.
audience: end-user
pageType: feature
slug: /outreach-sequences/step-prompts/
---

# Step prompts

## Open this page

Select **Outreach Sequences → Step prompts**. You need permission to create records to add one and to edit records to change one.

## What you can do

A step prompt is an Agent Prompt plus a contract: the **inputs** it expects (name, type, required) and the **result fields** a completed task must report. One prompt can serve several steps. Two prompts used as A/B variants of the same step must declare the same contract.

## Common tasks

Select **New step prompt** and either write a new Markdown prompt or **specialize an existing Agent Prompt**; the Agent Prompt keeps its identity, text and version. Add inputs and result fields with lowercase keys; `outcome_key`, `result` and `evidence` are reserved. Open a prompt and select **Edit step prompt** to change it.

## Understand what you see

Editing the Markdown or the contract advances the shared prompt version, blocks open sequence tasks that were assigned this prompt until they are reconciled, and marks their A/B assignments as changed exposure. Archiving the prompt from the Prompts section has the same effect on open work; a participant's stored assignment is never switched to another variant.

## If something goes wrong

If saving reports a version conflict, select **Read saved version** and apply your change again; your edits stay on screen. A specialization is rejected when the Agent Prompt is archived or already specialized: restore it or open the existing step prompt instead.
