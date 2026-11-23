---
title: Mailings
description: Prepare a fixed mailing audience, capture previews locally and review traceable simulated outcomes.
audience: end-user
pageType: feature
slug: /marketing/mailings/
---

# Mailings

Mailings hold plain-text content and an explicit audience. All delivery is local
capture; no inbox delivery, email opening or customer response is inferred.

## Open this page

Choose **Marketing → Mailings**. Read access permits inspection; write access permits
draft preparation; management access permits queueing, capture, cancellation,
simulated outcomes and existing CRM follow-up links.

## What you can do

Create draft mailings, add up to 100 unique subscribed recipients, freeze content
and audience, capture ten pending recipients per batch and review local results.
Open an audience row to see its captured content, reasons and outcome history.

## Common tasks

1. Choose **New mailing**. Enter **Mailing name**, **Subject**, **Sender email** and
   **Message text**; optionally enter **Source label**. Choose **Save record**.
2. Select **Subscriber** and choose **Add recipient** for each intended member.
3. Choose **Queue local capture**, review that no email will be sent and confirm
   with **Continue**. Content and audience are now fixed.
4. Choose **Capture next batch** and confirm. Repeat after reviewing each result
   until no recipients remain pending and the mailing is **completed**.

Before queueing, open an audience row and choose **Remove from audience** to remove
that pending member. **Cancel mailing** cancels remaining pending recipients while
retaining any previous captures. A completed or cancelled mailing cannot be restarted.
Create a new draft for another wave.

Open a captured recipient and choose **Simulate opened**, **Simulate clicked**,
**Simulate replied** or **Simulate bounced**. Enter **Simulation evidence** and confirm.
The history explicitly marks the event **Simulated**. A bounce cannot coexist with
positive engagement; an event cannot be recorded twice.

After a simulated reply, select **Existing CRM task** and choose **Link follow-up**.
The selected task must be active and belong to the same person's CRM Contact.
Create the task through CRM first if needed; adopt the person into CRM if necessary.
**Open CRM follow-up** opens that existing task. Linking leaves the person's
Outreach Sequence enrollment and progress as they are. CRM connection and
permissions must be available.

## Understand what you see

**Draft** allows content and audience edits. **Queued** means ready for local capture.
**Completed** means every audience member has a local result; it does not mean email
was delivered. **Cancelled** preserves previous results and cancels pending work.

**Captured** stores the local sender/address/subject/text preview. **Suppressed** means
the subscription was withdrawn, the person is unavailable or the email is no longer
recorded on that person. **Pending** waits for a later batch. Simulated engagement
counts are separate from captures and are not real campaign measurements.

The sender is a preview value, not an outbound verified identity. Captured message
text is shown safely as plain text. There are no attachments, provider sends,
schedulers, tracking pixels, public unsubscribe pages or A/B tests in this release.

## If something goes wrong

After a conflict, use **Reload saved record** or **Reload saved recipient**, review
current results and re-enter the intended change. Reload discards unsaved detail edits.
After uncertain creation or audience addition, use **Check saved record**. After an
uncertain capture, reload the saved mailing and review pending/results before taking
another action. Never assume that a lost response means the operation failed.

If a CRM task cannot be linked, check its Contact, archive state and your CRM access.
Save or discard draft details before navigating. **Help** opens this guide, while
**Documentation** opens all ERP guides.
