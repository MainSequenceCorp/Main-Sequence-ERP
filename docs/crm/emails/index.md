---
title: Emails
description: Select historical Gmail messages to share on Leads and choose future replies separately.
audience: end-user
pageType: feature
slug: /emails/
---

# Emails

## Open this page

Choose **Emails** in CRM or **Email conversations** on a Lead.

## What you can do

Save selected correspondence as shared CRM history. Everyone with CRM read access
can read the saved copies. Your Gmail connection stays private to you; the original
Gmail link still requires access to that mailbox.

## Common tasks

### Share one Gmail message

1. Open **Settings → Connectors → Google Workspace → Configure**. In **Gmail**, search for the message and select **Review**.
2. Read the message, choose its **Contact** and check any **Company** or **Deal**. Check that the entire message is suitable for everyone with CRM read access.
3. Select **Publish email to shared CRM readers** to save the reviewed content. Open **CRM → Emails** to read the published record.

### Choose future reply sync separately

From a saved Gmail message, the mailbox owner can choose **Enable thread sync**
and confirm. Only replies arriving in that exact thread after enrollment qualify.
Existing unselected history and other conversations stay excluded. Checks run
while that owner has the reader open and visible; **Sync this thread now** checks
explicitly. This is not an unattended background service.

Other CRM readers can read the saved history but cannot use your Gmail connection
or control its sync. **Stop thread sync** stops new retrieval. Disconnecting Google
leaves published CRM copies readable. Reconnecting imports no new history and does
not enroll another conversation. Re-enabling after a stop sets a new future boundary.

## Understand what you see

Saved messages show their publisher, source mailbox owner, audience and sync
state. Copies captured from two mailboxes remain separate; a possible duplicate
notice identifies a matching Message-ID without merging sources or permissions.

Use **Create follow-up** for a separate Task. You can reuse an open Task and keep
its wording, owner and due date, or link it as the Contact's Lead next action.
Completing the Task clears that next-action pointer without changing Lead status.

**Record email** supports manual history and labels it as manually recorded.
Imports store supported plain text and metadata. Binary attachments, Bcc, sending,
private/team-only sharing, email purge and portable email export are unavailable.

## If something goes wrong

After an uncertain save or conflict, read saved history before retrying; reviews
expire after 15 minutes and changed content requires another review.
