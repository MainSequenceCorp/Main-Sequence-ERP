---
title: People
description: Find and manage people and their contact details in Business Directory.
audience: end-user
pageType: feature
slug: /directory/people/
---

# People

## Open this page

Select **Business Directory → People** in the main left navigation. Your directory access determines whether you can view or edit people.

## What you can do

Keep a person's name, email addresses and phone numbers together so you can find them across ERP. Use [Affiliations](../affiliations/index.md) to record their role at a business entity and [Addresses](../addresses/index.md) to add a postal address.

## Common tasks

1. Select **New person**. To edit a person, search by name or full email address and open their row.
2. Enter **Name**, or use **First name** and **Last name** to build it. Add one email address or phone number per line. Use **Show social profiles** if you want to enter public profile links.
3. Select **Save record**. You return to **People**, where you can search for the saved name and open the record again.

Where available, select **Add to CRM** on a saved person to create a CRM contact. If they already have a contact, select **Open CRM profile** to manage their sales activity.

## Understand what you see

**People** lists individual people. **Refresh** loads the latest results. An empty list means no person matches the current search and archive filter. An asterisk marks required fields.

One person can have several email addresses. Each address belongs to one person across all operating companies in the ERP Environment. Directory matching ignores surrounding spaces and case.

Use **Archive record** to retire a person. Their email addresses stay reserved. To find and restore an archived person, use the **Archived** filter, open their record and select **Restore record**. A Directory administrator can move a reserved address to an active person.

## Google Workspace users

Under **Settings → Connectors → Google Workspace**, an administrator can use **Workspace users** to import an approved roster. Business Directory matches each person by primary work email, preserving their name, contact details and archive status. A new email and name create a person.

For active staff, the sync also registers an employee under the selected operating company. If no company is selected, ERP uses the operating company in **Settings → Shared defaults**. Open **People → Employees** to check the employer and enter a verified employment start date when available.

If a Workspace account becomes inactive, ERP keeps the person and their employment history. For an account first seen inactive, ERP uses the work email to find the person or creates one if a name is also available. The account stays linked as inactive. Inactivity alone never creates or ends employment.

## If something goes wrong

If you cannot find a person, clear the search or check the **Archived** filter. When an edit conflicts with a newer version, select **Reload saved record**, review the saved values and reapply the edits you still want.

If an email already belongs to someone, remove it from your draft or use the existing person. For an address on an archived person, contact your Directory administrator to request reassignment.

If a person is missing after sync, check the **Workspace users** results for an account without a usable work email or name. If the person appears here but an active employee is missing, check the company and People editing access, then run **Sync now** again. The saved person stays in Business Directory.

If archival is blocked, review active affiliations, addresses or linked profiles for the person. Ask your administrator if you need directory access.
