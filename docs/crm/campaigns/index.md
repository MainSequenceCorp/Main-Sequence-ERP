---
title: Campaigns
description: Design a multi-step outreach graph, enroll contacts, and work each contact's tasks by outcome.
audience: end-user
pageType: section
slug: /campaigns/
---

# Campaigns

## What you can do

A campaign is a live graph of **task definitions**. Each box is a task with a prompt; each outcome of a task connects to the next task or to **Finish**. When you enroll a Contact, the CRM creates that person's actual Tasks one at a time, following the outcomes you record. This section is available only when your CRM deployment includes Campaigns; your normal CRM access still controls what you may view or change.

The campaign definition and a person's progress are different things: editing a step changes the definition for everyone's future tasks, while the Task created for one Contact, the prompt variant they were assigned and the outcomes you recorded stay facts for that person.

## Choose a feature

- [Design a campaign](designer/index.md) creates the graph: steps, prompts, outcomes and connections, with validation before you save.
- [Step prompts](step-prompts/index.md) are Agent Prompts with declared inputs and result fields that steps reuse, singly or as A/B variants.
- [Participants and tasks](participants/index.md) enrolls Contacts and works their tasks: prepare the briefing, submit an outcome with evidence, wait, block or reconcile.

## Example: Dubai LinkedIn outreach

Objective: pilots with preferred pricing and free GPU hours for Dubai prospects. Shared context holds the offer terms. The graph is **Send connection request** (outcome *sent*) → **Await acceptance** (*accepted* → next step; *expired* → Finish) → **Send offer** with two A/B prompts, *GPU first* and *Pricing first*, 50/50 → **Assess response** (*interested* → Finish, *declined* → Finish). Enroll Sarah and Omar. Sarah accepts, is assigned one offer variant and ends *interested*; Omar's request expires and his path finishes after two tasks. The **A/B results** tab counts both outcomes by variant once their observation window has passed; it never declares a winner.

## If something goes wrong

Every save checks the campaign's version. If someone else saved first, select **Read saved version**, then keep or discard your draft. A task that was completed from the ordinary Tasks page, a changed step or an archived prompt shows as **blocked** on the participant; open the participant and use **Reconcile** to continue, reopen or cancel it explicitly.
