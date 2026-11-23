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

### Add conversation history to a Lead

1. Open the Lead and choose **Email conversations → Add email conversation**.
2. Check the Lead and Contact. Choose optional Company, Deal or an existing email
   Interaction with matching context.
3. Open the Google Workspace configuration from **Settings → Connectors** if you need to connect your account. Search
   with a narrow query and a date range of at most 90 days.
4. Choose a conversation to review. Search dates apply to finding the message;
   the reviewed conversation may contain older history. Inspect the dated messages
   and move only the wanted ones to **Selected messages**. Nothing starts selected.
5. Confirm **Share selected messages with CRM readers**, check the selected count,
   and import. A review page contains at most 25 messages; another page requires
   another selection and import. A changed context clears the review.
6. Read the stored message or return to the linked Lead. Lead, Contact, Interaction
   and Deal sections show the same saved history, with the recorded associations.

Import saves only the reviewed message IDs. Connecting, searching, previewing or
reconnecting imports nothing. An import does not change Lead status or next Task.
A Gmail link in an older Task is only a reference until you import the messages.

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
