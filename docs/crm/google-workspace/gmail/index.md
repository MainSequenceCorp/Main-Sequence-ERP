---
title: Gmail correspondents
description: Find people in selected Gmail message headers and review Contact proposals for CRM.
audience: end-user
pageType: feature
slug: /google-workspace/gmail/
---

# Gmail correspondents

## Open this page

Select **Google Workspace → Gmail correspondents**. You need import access and a Google account that has granted Gmail read access to the CRM.

## What you can do

Search a chosen part of your mailbox and preview sender and recipient addresses. The CRM reads names and addresses in matching messages’ From, To, and Cc headers. It does not import message bodies or attachments, and it does not create Contacts until you review and save one.

## Common tasks

1. Select **Connect Google Workspace** if needed. Google requests Contacts, Gmail, and Calendar read permissions together. Complete consent in the new tab and return to CRM. If Gmail permission was declined, select **Complete Google permissions** when you want to request it again.
2. Enter a query in **Search Gmail messages**. The **Inbox**, **Sent**, and **Everywhere** buttons fill in useful starting queries; you can edit them. Use operators such as `from:person@example.com`, `to:person@example.com`, or `subject:proposal` to narrow the search. The default `in:anywhere` includes Spam and Trash. These operators come from [Gmail search help](https://support.google.com/mail/answer/7190?hl=en); the Gmail API supports most of the same syntax.
3. Choose **From** and **Until** dates no more than 90 days apart, then select **Preview selected source**. A spinner appears while the CRM reads matching Gmail messages and checks CRM matches. The CRM adds the selected date range to the Gmail query.
4. Use **Search previewed people** to filter names and email addresses on the current results page. This filter does not request more Gmail messages. To search the mailbox again, change the Gmail query or dates and preview again.
5. Select a person or **Review and create Contact** to inspect the prefilled form, then save it if the details are correct. If a possible CRM Contact match appears, choose it and select **Link selected Contact** instead. Nothing is created merely by previewing.

## Understand what you see

The preview groups correspondents by email address and excludes the connected account's own address. It shows one page of bounded results at a time; **Next source page** retrieves more matching Gmail messages when available. The results search filters only the page already shown. A possible CRM match is a review aid, not an automatic merge. Imported Contacts become visible under CRM access rules and remain after Google is disconnected.

## If something goes wrong

Narrow the query or date range if the results are too broad. If Google denies the Gmail scope, ask your CRM operator to check the Google app audience, Workspace controls, and Gmail scope approval. If a preview expires, run it again. A linked Contact must be edited in the CRM Contact editor.

To save an actual message and optionally sync its selected conversation, use
[CRM → Emails](../../emails/index.md). This correspondent finder continues to
propose Contacts only. Neither page imports a mailbox automatically.
