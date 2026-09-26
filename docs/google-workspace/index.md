---
title: Google Workspace
description: Connect your Google account and review contacts or meetings before bringing them into CRM.
audience: end-user
pageType: section
---

# Google Workspace

This optional section appears when the CRM deployment enables Google Workspace and you have import access. Google authorization lets the CRM read selected data from your Google account. It does not change your Main Sequence sign-in or CRM permissions.

## What you can do

- Review saved Google Contacts and choose which people to create or link in CRM.
- Search Gmail correspondents within a chosen query and date range, then review each Contact proposal. The CRM reads message headers for this feature, not bodies or attachments.
- Review Google Calendar meetings and choose a CRM Company before creating a meeting Interaction.
- Disconnect Google access. CRM records already imported remain in CRM.

Nothing is imported automatically. A preview expires after 15 minutes. When you create or link an item, it becomes available to other CRM users according to their Main Sequence access.

## Choose a feature

Open **Google Workspace** in CRM, then choose **Google Contacts**, **Gmail correspondents**, or **Calendar meetings** in its navigation. If that source is not authorized yet, choose **Connect**. Google authorization opens in a new tab; use the fallback link if the browser blocks it. Select your Google account and grant the requested access. Return to the original CRM window when the new tab says authorization is finished.

For Gmail, enter a query and a date range of at most 90 days. For Calendar, choose a calendar and a date range of at most 90 days. Select **Preview selected source**. Each item starts at **Skip**; deliberately choose **Create**, **Link**, or **Update linked meeting** where offered, then apply that item’s choice. A meeting needs a CRM Company. An ambiguous Contact match needs your selection.

If the section is not available, ask your CRM operator to follow [Set up Google access](set-up-google-access.md). Gmail may also require Google's restricted-scope verification before your organization can enable it broadly.
