---
title: Payments
description: Record observed receipts and vendor payments and allocate them to matching invoices or bills.
audience: end-user
pageType: feature
slug: /finance/payments/
---

# Payments

Record a payment that has already occurred, then match it to invoices or bills.
The application records and reconciles the amount; it does not send money.

## Open this page

Choose **Finance → Payments**. Viewing requires Finance access, recording a draft
requires editing access, and posting or allocating requires posting access.
Select a payment to see its terms, unallocated amount and allocation history.

## What you can do

Search payments by reference or customer/vendor and filter by status. Record
customer receipts and vendor payments independently of Sales. Allocate part or all
of a posted payment, inspect the matching invoice, and reverse a mistaken match.

## Common tasks

### Record a payment

1. Choose **Record payment** and enter a unique **Reference**.
2. Choose **Customer receipt** or **Vendor payment** under **Kind**, then enter
   the **Document date**.
3. Select **Customer / vendor**, **Operating company** and its matching **Currency**.
4. Enter the positive **Amount**, optional **External reference** and **Notes**.
   The amount must fit the currency's decimal precision.
5. Choose **Save record** and review the saved draft and total.
6. Choose **Post record**, then **Continue**. The status becomes posted, the terms
   become read-only, and posting entries and allocation controls are available.

Posting a future-dated payment is blocked. Use the external reference to help
identify the observed payment in your own records.

### Allocate a payment

1. Open the posted payment and locate **Allocate payment**.
2. Select the posted **Invoice or bill** and enter **Allocation amount**.
3. Choose **Allocate payment**, then **Continue**.
4. Check the new active entry under **Payment allocations** and the reduced
   **Unallocated amount**. Use **Open** to inspect the invoice's updated amount due.

The payment and invoice must have matching customer/vendor, kind, operating
company and currency. The allocation cannot exceed either remaining balance.
You may split a payment across matching invoices or allocate an invoice in parts.

### Reverse or void

For a mistaken match, choose the allocation's **Reverse allocation** action and
confirm. Both remaining balances are restored and the reversed event remains in
history. Older events are available with **Next allocations** and **Previous
allocations**.

To void an incorrect payment, reverse all its active allocations, choose **Void
record**, enter a reason and confirm. Posted entries receive opposite reversals.
The original amount and history remain visible and the unallocated amount becomes
zero. A voided payment cannot be reopened.

## Understand what you see

A draft has no posting entries. A posted payment's **Unallocated amount** is the
portion still available to match; a zero balance means it is fully allocated.
A reversed allocation is retained for history and no longer consumes either
record's balance. The list can be empty because there are no payments or because
search and status filters exclude them.

The summary displays the company, customer/vendor, currency and current version.
**Accounting entries** shows debits as positive and credits as negative amounts.

## If something goes wrong

For a changed-record conflict, use **Reload saved record** and review both records
before retrying the allocation. If a save result is uncertain, use **Check saved
record** for a new payment or **Reload saved record** for an existing one. Inspect
allocation history before trying the action again.

For a mismatch or insufficient balance, select a compatible record or reduce the
amount. Correct invalid precision or inactive shared references before posting.
If voiding is blocked, reverse active allocations first. Cancel the discard dialog
to keep unsaved terms. Use **Retry** if Finance is unavailable, and ask your
administrator when an action is denied or missing.
