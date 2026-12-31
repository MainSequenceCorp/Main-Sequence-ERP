---
title: Employees
description: Maintain employment details and assign an employee to eligible delivery work.
audience: end-user
pageType: feature
slug: /people/employees/
---

# Employees

Maintain a person's employment with an operating company, including their department,
job title and employment dates. The person's shared identity remains in Business Directory.

## Open this page

Choose **People → Employees**. You need People access to view records, editing access
to create or change them, and management access for archive, restore or staffing.

## What you can do

Search and filter employees, edit current employment, retain archived records and
start an absence request. With Projects and services available, you can assign the
employee's person to editable delivery work in the employing company.

## Common tasks

### Create or update an employee

1. Choose **New employee**.
2. Select **Person** and **Operating company**. Use existing Business Directory records.
3. Optionally select a **Department** after choosing the company, and enter a **Job title**.
4. Set **Start date**. Leave **End date** empty for ongoing employment or enter the last employment day.
5. Choose **Save record**. The employee's name, status and saved details appear.

Person and company cannot change on an existing employee. To edit other details,
open the record, change its fields and choose **Save record**. There is one employee
record per person/company pair, including archived records. Restore an existing
record instead of creating a duplicate. This action does not create a login.

### Check employees imported from Google Workspace

The **Workspace users** sync registers active staff with the selected operating company.
If the administrator leaves the company blank, ERP uses the operating company in
**Settings → Shared defaults**. Repeat syncs preserve existing employment details,
including ended and archived records.

If **Start date** shows **Unknown**, open the employee, enter the verified first day
of employment and choose **Save record**. You need that date before requesting an
absence or assigning delivery work. Google account dates do not establish when someone
started or left a job.

An inactive Workspace account keeps its Business Directory person and any employment
history. Someone first imported with an inactive account can appear in **Business
Directory → People** without an employee record.

### Request an absence

Open an active employee and choose **New absence request**. The employee is already
selected. Follow the [Absence requests](../absences/index.md) instructions to record
dates, save and submit them for a separate person's decision.

### Assign delivery work

1. Open a current active employee and find **Workforce actions**.
2. Choose a **Delivery task** and review its project and current assignee.
3. Choose **Assign delivery task**, review the confirmation and choose **Continue**.
4. Check **Task assignment**. Use **Open delivery task** to inspect the assignment in Projects and services.

You also need permission to change the delivery task. The project must use the same
operating company, and both project and task must permit editing. Assignment does
not reserve capacity or check absence dates against the work.

### Archive or restore

Choose **Archive record** and **Continue** to retain the employee as archived.
Resolve submitted or current/future approved absences first. Archived details are
read-only. **Restore record** returns them to active when their shared references
and department remain available. These actions do not change anyone's login access.

## Understand what you see

**Active** records can be maintained; **Archived** records retain history. Employment
dates describe the inclusive period. Department choices belong to the selected company.
An absent staffing action can mean the integration or your management access is unavailable.

The list can be searched, filtered by status, refreshed and paged. An empty list means
no records match. Names shown on employment records reflect their most recent save.

## If something goes wrong

If an active person appears only in Business Directory, ask the administrator to check
the **Workspace users** sync results, the operating company and People editing access.
After correcting the issue, choose **Sync now** and refresh **Employees**.

If another operation changes the employee, choose **Reload saved record**, review it
and reapply your intended change. Related absence operations can also change its version.
If creation has an uncertain result, use **Check saved record** before attempting it again.

A duplicate person/company already has an employment record; find it and restore it
if appropriate. For a staffing conflict, reload the employee and reselect the task to
review its current assignment. If the company differs or delivery is frozen, choose
eligible work. Ask your administrator about missing access. Save before navigating
away, or cancel the discard prompt to keep your edits.

## Private schedules

Where supported, authorized users can open **Agreements** from an employee.
Enter each interval in order with hours, time unit and restricted evidence.
An unknown employment start does not supply an agreement date. Use a
verified date for each interval. A parallel agreement has its own schedule.
For a correction, choose **Revise schedule** and include the unchanged
periods too. Set the last end date before shortening the employment.
Earlier revisions remain visible with the time they were saved.

**Compensation** requires separate access. Choose the agreement and enter
one component with its amount, currency, rate basis and conditions. Use the
same start and end date for a single allowance. End or move affected pay
intervals before shortening the agreement. If a save is uncertain, check
history or retry the same request. Close private records when finished.

**Payroll access** limits one processor to a specific employee, period and
expiry. A new authorization replaces the previous one. Revoke access when
processing ends. These actions leave the regular workforce list unchanged.
