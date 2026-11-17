---
title: Projects
description: Plan and complete customer projects and create a draft invoice for delivered service-order work.
audience: end-user
pageType: feature
slug: /projects/projects/
---

# Projects

Keep a customer's delivery work together and review its progress before marking
it delivered. A project can stand alone or retain a confirmed service-order link.

## Open this page

Choose **Projects and services → Projects**. Viewing requires Projects access.
Creating or editing details requires editing access; starting, delivering, closing,
cancelling and creating an invoice require project-management access.

## What you can do

Search project names and descriptions, filter by status and open a project to see
its customer, company, tasks and recorded effort. Create a project, add delivery
tasks, manage its lifecycle and open linked Sales or Finance records when available.

## Common tasks

### Create and deliver a project

1. Choose **New project**. Enter a unique **Project name** and a description.
2. Select an active **Customer** and **Operating company**. Optionally set **Start
   date** and **Due date**; a due date cannot precede the start date.
3. Choose **Save record**. The saved project opens with **Planned** status.
4. Choose **Start project**, then **Continue**. The status becomes **Active**.
5. Choose **New delivery task** to add work. The project is already selected.
   Assign a person, set an estimate and deadline as needed, then save the task.
6. Complete the delivery tasks. Use **Open project** on a task to return here.
7. Choose **Mark delivered**, then **Continue**. At least one task must be completed;
   every other task must be completed or cancelled. The status becomes **Delivered**.

Task and effort changes are frozen while delivered. **Reopen project** returns an
unbilled delivered project to active so you can correct work. **Close project** is
final. **Cancel project** also retains history and requires no open tasks.

### Create from a service order

Choose **Create from service order** when available. Enter a project name, choose
**Service order**, optionally set a due date, and choose **Save record**. A planned
project opens with the source customer/company and one task for each order line.
Only confirmed orders containing active service items are supported. Mixed goods
and services orders are rejected. Each order can produce one project; cancellation
retains that association. Source customer and company cannot be changed here.

### Create an invoice after delivery

For a delivered service-order project, choose **Create invoice**. Enter a unique
**Invoice reference**, **Invoice date**, **Invoice due date** and **Tax (%)**, then
choose **Continue**. The project becomes **Closed** and **Open invoice** appears.
Open that draft in Finance to review, post and follow its payment balance.

This creates one full invoice from the order's commercial terms. Recorded effort
does not change the amount. Standalone projects do not offer this action. If the
order was already invoiced, no second invoice is created and the project stays
unchanged. Review the existing invoice in Finance before deciding the next step.

## Understand what you see

**Planned** is preparation; **Active** permits delivery work and effort recording;
**Delivered** confirms task completion; **Closed** and **Cancelled** are retained,
final states. Billing closes the delivered project. The task counts summarize its
current work, and **Recorded effort** excludes voided entries.

Choose a task under **Delivery tasks** to open it. If the list spans multiple pages,
use **Next page** and **Previous page**. An empty list means no tasks have been added.
A project list may also be empty because its search or status filter excludes records.

## If something goes wrong

If work changes while you are editing or changing status, choose **Reload saved
record** and review the new project version and tasks. For an uncertain creation,
choose **Check saved record** before saving again. For uncertain billing, reload the
project and look for **Open invoice** before trying again.

If delivery or cancellation is blocked, finish or cancel the remaining open tasks.
Correct inactive references or invalid dates before saving. Cancel the discard
prompt to keep unsaved details. Use **Retry** if the module cannot open. Ask your
administrator about unavailable actions or missing Sales/Finance access.
