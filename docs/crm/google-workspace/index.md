---
title: Google Workspace
description: Connect your Google account and review people or Calendar events before bringing them into CRM.
audience: end-user
pageType: section
slug: /google-workspace/
---

# Google Workspace

This optional section appears when the CRM deployment enables Google Workspace and you have import access. Google authorization lets the CRM read selected data from your Google account. It does not change your Main Sequence sign-in or CRM permissions.

## What you can do

- Review saved Google Contacts and choose which people to create or link in CRM.
- Search Gmail correspondents within a chosen query and date range, then review each Contact proposal. The CRM reads message headers for this feature, not bodies or attachments.
- Review Google Calendar organizers and attendees before creating a CRM Interaction; Company is optional context.
- Disconnect Google access. CRM records already imported remain in CRM.

Nothing is imported automatically. A preview expires after 15 minutes. When you create or link an item, it becomes available to other CRM users according to their Main Sequence access.

## Choose a feature

Open **Google Workspace** in CRM, then choose **Google Contacts**, **Gmail correspondents**, or **Calendar events** in its navigation. Select **Connect Google Workspace** once from any of those pages. Google asks for read access to Contacts, Gmail, and Calendar together. Gmail read access is a restricted Google permission. Authorization opens in a new tab; use the fallback link if the browser blocks it. Select your Google account, review the requested permissions, and return to the original CRM window when the new tab says authorization is finished.

The account card lists the features Google granted. If you decline one, the others remain available. Select **Complete Google permissions** when you want to request the missing feature again. Connecting does not import anything.

For Gmail, enter a query and a date range of at most 90 days. For Calendar, choose a calendar and a date range of at most 365 days. Select **Preview selected source**. Review each item and choose an offered Contact or Interaction action. An Interaction needs at least one identified person; Company is optional. An ambiguous Contact match needs your selection.

If the section is not available, ask your CRM operator to follow [Set up Google access](set-up-google-access.md). Gmail may also require Google's restricted-scope verification before your organization can enable it broadly.
