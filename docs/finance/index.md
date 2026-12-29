---
title: Finance
description: Record invoices, bills and observed payments and reconcile their outstanding amounts.
audience: end-user
pageType: section
slug: /finance/
---

# Finance

Use Finance to record what customers owe, what you owe vendors, and payments
already received or made. Match payments to invoices and bills to track the
remaining amounts. You can enter records independently or invoice a confirmed
Sales order.

## What you can do

Create draft financial records, review their calculated amounts, and post them.
Posting fixes the financial terms and records balanced entries. Allocate recorded
payments in full or in parts. Reverse an allocation when it was matched incorrectly;
void an incorrect record while retaining its history.

Finance uses the operating company's currency. Enter tax percentages explicitly;
this release does not select tax rules for you, exchange currencies, transfer money,
or produce statutory accounts. Check your organization's accounting requirements
before using these records for financial reporting.

Viewing, editing drafts and posting are separate permissions. Ask your administrator
when a required action is unavailable.

## Choose a feature

- [Invoices and bills](invoices/index.md) lets you create customer invoices or
  vendor bills, invoice a confirmed Sales order and inspect amounts due. If
  **Review imports** is available, you can also
  [compare repeated deliveries](invoices/index.md#review-repeated-deliveries).
- [Automatic posting](automatic-posting/index.md) lets you choose which
  imported bills Finance can record in the company’s accounts automatically.
- [Employee expenses](employee-expenses/index.md) shows draft expenses from the
  Finance email import, their person links and their supporting documents.
- [Payments](payments/index.md): record an observed customer receipt or vendor
  payment, then allocate it to matching financial records.
- [Bank reconciliation](bank-reconciliation/index.md) explains how to check a
  saved debit, compare it with a posted bill and verify the allocation.

Open **Finance** in the application's left menu, then choose a destination from
its submenu. Use **Help** on each page for its detailed steps.

## Accounting workspace

These steps apply only if **Accounting** appears under **Finance**. The
workspace requires a connection that provides general accounting and access
to the operating company. On other connections, use **Accounting entries**
on each saved document to inspect its postings.

### Set up one company

1. Select the operating company and confirm its book currency. Finance offers
   twelve starter accounts. The first accounting write saves the chart and
   fixes the currency for that company. Review the defaults before posting.
2. In **Chart of accounts**, create a group to organize related accounts.
   Choose **Posting account** for accounts that will hold amounts. Codes keep
   leading zeros. Put child accounts under a group of the same type.
3. In **Accounting settings**, assign default accounts and map each funding
   account you use. If a necessary account is missing, complete that mapping
   before posting. Set **Locked through** to protect completed periods.
4. Archive a retired account to keep its history. Choose **Include archived**
   to find and restore it. Review its mappings before using it again.

### Review a document

Save changes to an invoice, bill, expense or payment first. Choose **Review
accounting**. Check each amount, choose a line account and enter the approved
tax amount to post separately. Select a tax account for any positive share.
The full tax on a customer invoice is posted separately. On a vendor bill,
the remaining tax stays in the line cost. On a payment, check which bank or
other funding account was used. A payment with no specific funding account
uses the default cash and bank mapping.

Choose **Save assignments** and resolve any remaining messages. **Preview
journal** shows the proposed debits and credits. Confirm only after checking
the company, date and amounts. For example, a bill for 125.50 with 25.50
assigned separately could debit equipment by 100.00 and tax by 25.50, and
credit the supplier balance by 125.50. Recording the bill leaves it unpaid.
Match any subsequent payment through its allocation.

Employee expenses use their own approval and settlement workflow. You can
assign a cost account on a draft and follow the entries after settlement.
Stock purchases use a clearing account until both the bill and receipt have
posted. If receipt value differs from purchase cost, check the variance entry.

### Record or correct a journal

In **Journal entries**, choose **New journal entry**. Use **Opening balances**
only for balances brought forward into the books. Enter positive debits and
negative credits, using a decimal point. The amounts must total zero. Choose
**Preview journal** and check every line before **Confirm posting**.

Open the saved entry to see its source. For a permitted full reversal, choose
**Reverse entry**, specify an open date and explain the correction. Review the
opposite amounts and confirm once. Follow the link back to the original.
Correct a source-controlled transaction in its owning workflow when a direct
reversal is unavailable.

If a preview expires or a record changes, reload the saved values and review
again. When a result is uncertain, use **Check receipt** in the same browser
tab. Avoid submitting a second entry while the first result is unknown.

### Trace a balance

Choose the period in **Trial balance** or **General ledger**. Follow a linked
account to its movements, select a journal reference and open the original
record. **Integrity checks** shows findings that need investigation. Review
any warnings before relying on the totals.

Use **Balance sheet** for a date and **Income statement** for a period. Choose
**Compare periods** for a second date or range. Use **Receivables aging** and
**Payables aging** to inspect amounts outstanding at a cutoff. Choose **Run
report** after changing dates. Totals cover the whole result across pages.
Open payments reduce net aging. If you enter an adjustment directly against
a receivables or payables account, **Integrity checks** can show a difference
from the open documents. Trace the adjustment before closing the period.
