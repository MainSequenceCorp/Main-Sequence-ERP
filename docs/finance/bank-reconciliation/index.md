---
title: Bank reconciliation
description: Review bank transactions, investigate unmatched debits and check how payments were applied to bills.
audience: end-user
pageType: feature
slug: /finance/bank-reconciliation/
---

# Bank reconciliation

## Open this page

Choose **Finance → Bank reconciliation**. You need Finance access to see
saved movements. Recording a payment requires permission to post in Finance.

## What you can do

Check whether a bank charge has been recorded, whether it belongs to a
supplier bill and how much is still due. To connect an account or schedule
a sync, follow [Connect a bank account](../../base/connectors/banking.md).

## Common tasks

1. In **Transactions to review**, look for the booking date, amount and
   currency from your statement. Select the transaction row to compare
   the proposed details with your evidence.
2. For an entry already in Finance, go to **Saved movements** and select
   the **Finance bank account**. Select a row to see its details and actions.
   Use **Why unmatched?** to investigate a debit.
3. After a match, open the payment and check the amount applied to the
   bill and the balance that remains. If the evidence is unclear, leave
   the movement unmatched.

## Review a possible duplicate

In **Finance → Bank reconciliation**, select a row in **Transactions to review**. If you see
**Possible duplicate**, compare the booking with the saved movement. The same
date and amount can occur twice. Choose **Link duplicate movement** only when
you have verified that both entries describe the same transaction. For a
separate purchase, enter the reason and choose **Save evidence for review**.
You can leave the account connected and continue reviewing other transactions.

If Finance cannot confirm a save, choose **Check result**. This checks the
original request without submitting another payment or movement. You can
close the review and return to it on the same page. If you leave the page,
check the saved movements before trying again.

### Match a card repayment

When the main bank account pays the company card, keep both bookings.
For example, the bank shows −50 EUR and the card shows +50 EUR. The
purchases are already on the card. Recording the repayment as another
expense would count that spending twice.

1. In **Saved movements**, select the bank account and open its debit.
   Choose **Match card repayment**. You can also start from the credit
   on the card account if it was classified as a repayment.
2. Select the corresponding booking. Compare the masked accounts, dates,
   amounts and source records with both statements. If two amounts are
   equal, check the references before choosing. Leave the pair unmatched
   if you cannot distinguish them.
3. Give a **Reason for match** and choose **Confirm transfer**. Each
   account now shows **Internal transfer** and the same two bookings.
   This records a link. It sends no money and creates no payment or expense.

Finance looks for an opposite booking in the same currency within seven
calendar days at the same operating company. Check that both movements
are saved and booked. A file preview alone cannot be matched. Keep refunds,
fees and reversals separate. If the result is uncertain, choose **Check
transfer result** before taking another action.

To correct a mistake, open either linked movement and choose **Undo match**.
Explain why and choose **Confirm undo**. Both bookings return to review.
The bank payment itself stays in place. You need Finance write access to
confirm or undo a match.

### Check a transaction export

In the Banking connector, open **Upload statement**. Choose the company,
Finance account and statement type. Check the last four digits against
the account, then select a CSV or JSON file. If the file picker only
accepts PDF and images, the installed connector needs an update.

Choose a file up to 3 MiB with at most 250 records. Use a single CSV
table with distinct column names or a single JSON list of transactions.
If the file contains several lists, export just the one you need.

Check what will be shared with the model before giving consent. Choose
**Extract and preview** and compare the suggested dates, currency and
charge direction with the original. In **Review field mapping and signs**,
check which columns supply the date and amount. If a purchase appears as
a credit, check **Amount direction** against the original. **Apply mapping**
reads the file again and replaces unsaved row edits. Make these corrections
before editing individual rows. Check whether each card credit is a
refund or a repayment. A preview alone creates no transaction in Finance.

After submission, select the same account under **Bank reconciliation**.
**Transaction exports** shows partial activity. **Balance not verified**
means the file cannot establish the opening or closing balance.

- A CSV record number includes the header. A quoted description can span
  several lines and still belong to one record.
- A JSON path such as `/entries/0` identifies the first item in that list.
  If the location is private, ask the person who submitted it to check the
  original entry.

If you see the same purchase in two exports or a bank feed, compare the
originals before choosing **Link to existing**. Choose **Keep separate**
only for distinct transactions. Leave an uncertain match for review.
A card repayment reduces the amount owed on the card. Do not count it as
another purchase.

### Check an uploaded statement entry

If **Statement entries** appears, select the Finance account and compare the
page and row with your original bank or card statement. A purchase can appear
both on a statement and in a later bank sync. Choose **Link to existing**
only after verifying the saved transaction. Two real purchases can have the
same date and amount. Choose **Keep separate** for a distinct purchase,
give the reason and confirm. If you cannot tell them apart, leave the entry
for review. A statement entry by itself does not confirm payment of a bill.

## Settle a saved bank debit

In **Finance → Bank reconciliation → Saved movements**, select the bank account, open the booked debit and choose **Reconcile vendor payment**. Select the vendor and choose an eligible posted payment or **Record a new vendor payment**. Enter the amounts to apply to posted vendor bills. You can link an existing payment with allocations without entering new amounts. Choose **Review settlement**, then **Record settlement**. Finance shows any unallocated amount. **Open recorded payment** opens its accounting record.

### Why a debit can remain unmatched

An imported debit can appear under **Saved movements** before the related
bill is posted. Check the bill in [Invoices and bills](../invoices/index.md)
and compare the bank's merchant with the legal supplier on the original.

Under **Saved movements**, choose **Why unmatched?** on a booked debit.
Check the reason, the supplier assignment and any related bills. A related
bill may be only a possible match. Use **Check supplier assignment** to
review the merchant in Business Directory. If a next check is shown, the
movement may be reconsidered then. A manual hold requires a separate
decision. Use **Refresh** to read the latest status.

![A booked debit and a posted bill must refer to the same company and supplier. When evidence supports a unique match, confirm the payment and allocation. Otherwise keep the debit unmatched.](match-a-debit.svg)

- **Draft bill.** With manual posting, an authorized person must post it before
  it can receive an allocation.
- **Different suppliers.** A brand can represent several legal companies.
  [Check the business entities](../../base/business-entities/index.md#check-a-merchant-against-an-invoice)
  before changing an assignment or merging records.
- **No reliable payment reference.** An equal amount and similar merchant
  name can help you investigate. Check the statement or supplier receipt
  before applying the debit. A recurring payment without a reference needs
  separate authorization, one eligible posted bill and independent evidence
  tying the debit to the supplier. A model suggestion cannot authorize it.
  Leave the movement unmatched if the evidence is unclear.

After settlement, use **Payment details** or **Open recorded payment** to
check allocations and the remaining balance. A saved movement alone does
not mean that a bill has been paid.

### Review a proposed match

Choose **Why unmatched?** and **Open this debit** to keep a link to the
booking. Check the original bill and the supplier before proceeding.

- **Posting required** means the bill is still a draft. Choose **Review bill
  for posting** to open the bill separately. Return to the debit and select
  **Refresh decision** after an authorized person has posted the bill.
- Under **Proposed match**, compare **Bank debit** with **Posted bill**.
  Check the company, account, merchant, verified supplier, dates, currency
  and outstanding balance. Open the bill number to check the original.
  The supplier and amount can match even when the bank details don’t say
  which invoice was paid. Look for the invoice number on the supplier’s
  receipt or in their billing history. Check that the charge paid that
  invoice. If you’re unsure, choose **Leave unmatched**.
- Expand **Match details and related bills** to check the payment status
  and see other bills. Open **Supplier alias** to review a saved merchant
  assignment.
- Choose **Leave unmatched** to close without changing the balance, or
  **Reconcile vendor payment** to review other choices. On a single debit,
  this action is under **Other actions**. **Confirm match**
  records the payment and applies the full amount to this bill only. It
  does not send money or approve future debits.

If the decision changes, review the new result. If confirmation is
interrupted, check the saved result before attempting payment again.
Verify the linked payment, active allocation and zero balance together.

### Set up recurring matching

Open **Why unmatched?** on the saved debit. Check the company, masked
account, merchant and verified supplier. If the supplier is provisional,
choose **Check supplier assignment** and verify the legal entity first.
An unidentified merchant cannot have a shared rule.

Automatic bank checks schedule a review of the account. [Automatic posting](../invoices/index.md#manage-automatic-posting)
records a liability. **Recurring matching** controls when Finance may apply
a debit that lacks a trusted payment reference. Turning on one setting leaves
the other two unchanged.

1. If you have permission to configure and post, choose **Set up recurring
   matching** or **Change recurring rule**. Check the supplier and account
   again. Changes affect other qualifying charges in that scope.
2. Select **Mandate** or **Billing account** and the maximum time between
   the bill and booking dates, from 1 to 90 days.
3. If available, choose **Verified bank and invoice evidence** to use
   independently supplied identifiers. Enter the exact **Identifier scheme**
   agreed by the two sources. Without a supported shared identifier this
   option cannot settle a charge. Choose **Operator approval for each debit**
   for separately reviewed evidence.
4. Give a reason and cite the supporting agreement. Select **Review change**,
   check the scope and confirm. Read back the saved rule. **Turn off recurring
   matching** stops future use of that rule and preserves previous payments.

### Review a single debit

**Review payment evidence** appears when Finance needs corroboration and
there is an eligible posted bill. Choose the bill and read the reference
independently from each source. Cite the approval record. Confirming
evidence may allow the next authorized check to settle that debit.
An amount, card description or AI suggestion alone cannot prove a match.

To keep a debit out of automatic matching, choose **Exclude this debit**,
cite the review record and confirm the exclusion. This leaves other
movements unchanged. An automatic check cannot lift this hold. When an eligible
posted bill and verified rule are available, an authorized operator can choose
**Review evidence to lift hold**. Check both sources and confirm **Lift hold
and confirm evidence** only for the intended debit and bill.

If a request times out or the decision changes,
reload the saved rule and movement before trying again. Only the recorded
payment, allocation and bill balance establish the outcome.

### Remember a merchant on future debits

Open **Why unmatched?** on a saved debit. If **Confirm merchant alias**
appears, check the merchant name, company and last digits of the bank account.
Use independent evidence to choose the **Legal supplier**. Enter an
**Evidence reference**, choose **Review alias**, and confirm with **Save alias**.
After the debit refreshes, compare the confirmed supplier with
[Business Directory](../../base/business-entities/index.md#confirm-a-bank-merchant-alias).

Only matching debits in that scope can reuse the supplier. When you open
**Reconcile vendor payment**, check the suggested vendor before allocating
anything. If the alias changes, reopen the review. A correction
for one movement stays separate. An alias alone cannot confirm payment or change
posting and recurring payment rules. If a save is interrupted,
reload the assignment before trying again. If the merchant is unclear or
the action is unavailable, review the movement individually.

## Understand what you see

**No transactions to review** means the review queue is empty. Check
**Saved movements** for transactions already recorded. A payment can still
have an unallocated amount if only part of it was applied to bills.

## If something goes wrong

- If you expected a transaction, check the account and booking dates in
  [Banking](../../base/connectors/banking.md), then choose **Refresh**.
- If the saved list fails to load, choose **Reload movements**. Verify the
  account and any recorded payment before retrying a settlement.
- If the company is missing, check [Settings → Operating companies](../../base/operating-companies/index.md).
