---
title: Calendar events
description: Review Google Calendar events and create or update CRM Interactions with their participants.
audience: end-user
pageType: feature
slug: /google-workspace/calendar/
---

# Calendar events

## Open this page

Select **Google Workspace → Calendar events**. You need import access and Google Calendar read access. Creating a CRM Interaction also requires CRM create access.

## What you can do

Preview events from one calendar over a range of at most 365 days. Events appear by start time, earliest first, including across preview pages. Choose which events become CRM Interactions. An event already linked to an Interaction can be reviewed and updated when you have edit access.

## Common tasks

Select **Connect Google Workspace** if needed. Google requests Contacts, Gmail, and Calendar read permissions together in a new tab. If Calendar permission was declined, select **Complete Google permissions** when you want to request it again. Choose a **Calendar**, or enter its ID if the calendar list is unavailable. Enter any whole number from 1 to 365 in **Days**, then choose **Past** or **Next** to fill **From** and **Until**. The default is 7 days. You can also edit the dates directly. Select **Preview selected source** to load that range. For an event you want to import, select **Review and create Interaction**. The dialog prefills the organizer and attendees. Review each person's email or name, optionally link a CRM Contact, or use **New Contact** to create one. Add or remove people as needed. A CRM Company is optional; you can search for one or use **New Company**. Review the subject and status, then select **Create Interaction**. For an already linked event, select **Review and update Interaction**; its Company context remains fixed. To leave an event out, select **Skip event**; **Undo skip** restores its review action without importing anything.

## Understand what you see

The CRM records the event time on an Interaction. A past scheduled time does not by itself mean the Interaction was completed. Opening the review dialog does not import anything; saving requires an explicit confirmation. A newly created Company or Contact is saved immediately and selected in the still-open Interaction review. The Interaction is saved only when you confirm it. Imported Interactions remain in CRM after Google is disconnected.
If Google omits attendees or an event has more people than the preview can list,
the dialog warns you. Check the event and add missing people before saving.

## If something goes wrong

Enter `primary` as the Calendar ID when you need your main calendar and calendar-list access was declined. Identify at least one person before creating an Interaction. If the linked Interaction has changed in CRM since the preview, reload the source and review it again. If Google authorization fails, start the connection again.
