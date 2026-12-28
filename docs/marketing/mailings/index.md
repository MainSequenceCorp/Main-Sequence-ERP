---
title: Mailings
description: Prepare a mailing, check a preview for each recipient and test a follow-up.
audience: end-user
pageType: feature
slug: /marketing/mailings/
---

# Mailings

**Local capture** means ERP saves the message as a preview. No email is sent.

## Open this page

Choose **Marketing → Mailings**. You need write access to prepare a draft.
Management access lets you queue, capture or cancel a mailing, simulate
results and link an existing CRM task.

## What you can do

Write a plain-text message and add up to 100 [subscribers](../subscribers/index.md).
Review previews in batches of ten. Open a recipient’s row to see the saved
message or the reason they were skipped.

## Common tasks

1. Choose **New mailing**. Enter **Mailing name**, **Subject**, **Sender email** and
   **Message text**. Add a **Source label** if useful. Choose **Save record**.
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
The history marks the event **Simulated**. You can record each event once.
Choose a bounce only for a recipient without a simulated open, click or reply.

After a simulated reply, select **Existing CRM task** and choose **Link follow-up**.
The selected task must be active and belong to the same person's CRM Contact.
If needed, open the person in [Business Directory](../../base/people/index.md),
choose **Add to CRM** and create the task in CRM first. **Open CRM follow-up**
opens that task. Linking preserves the person’s Outreach Sequence progress.

## Understand what you see

**Draft** allows content and audience edits. **Queued** means ready for local capture.
**Completed** means every audience member has a local result.
**Cancelled** preserves previous results and cancels pending work.

**Captured** means you can review the sender, address, subject and message. **Suppressed** means
the subscription was withdrawn, the person is unavailable or the email is no longer
recorded on that person. **Pending** waits for a later batch. The sender
address is used only for the preview. All engagement counts are simulated.

## If something goes wrong

After a conflict, use **Reload saved record** or **Reload saved recipient**, review
current results and re-enter the intended change. Reload discards unsaved detail edits.
After uncertain creation or audience addition, use **Check saved record**. After an
uncertain capture, reload the saved mailing and review pending/results before taking
another action. Never assume that a lost response means the operation failed.

If a CRM task cannot be linked, check its Contact, archive state and your CRM access.
Save or discard draft details before navigating. **Help** opens this guide, while
**Documentation** opens all ERP guides.
