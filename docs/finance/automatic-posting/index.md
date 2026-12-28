---
title: Automatic posting
description: Check which new Google Workspace Inbox bills Finance can post for an operating company.
audience: end-user
pageType: feature
slug: /finance/automatic-posting/
---

# Automatic posting

## Open this page

Choose **Finance → Settings → Automatic posting**. Under **Google Workspace
Inbox**, check the operating company. If several are available, choose one.
Changing a rule requires permission to configure Finance and post bills.

## What you can do

Keep new bills as drafts for manual review or allow qualifying bills from one
supplier to enter the accounts automatically. This setting leaves existing
drafts and payments unchanged.

## Common tasks

1. Choose **Set up rule** or **Edit rule**. Check the company currency and
   the person shown under **Imported by**.
2. Choose **Supplier**. Enter the first and last invoice dates, including
   both days. Set **Maximum per bill** in the company currency.
3. Enter **Tax rates (%)** separated by commas. Include 0 if you want to
   allow a zero rate. Enter the **Reason for change**.
4. Choose **Review change**. Check the summary, then choose **Enable automatic
   posting** or **Replace rule** if the details are correct.
5. Check that the reloaded rule says **On** and shows the intended supplier,
   person, dates, amount and rates.

To stop automatic posting, select **Turn off automatic posting**, give a reason,
review the change and confirm. Check that the setting now says **Off**.

## Understand what you see

With a maximum of 200, a bill for 205 stays in draft. A bill for 190 still
has to pass the other checks, including every tax rate on the bill.
Open [Invoices and bills](../invoices/index.md#manage-automatic-posting)
to review the result. Posting records what you owe. Check payment separately
in [Bank reconciliation](../bank-reconciliation/index.md).

## If something goes wrong

If **Set up rule** is missing, check the message about permissions, Inbox
access or company currency. If a save is interrupted or someone changed
the rule, select **Reload settings** and check the saved values before
trying again.
