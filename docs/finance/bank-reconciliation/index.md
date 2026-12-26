---
title: Banking connector
description: Open Banking from ERP and set up an account for its operating company.
audience: end-user
pageType: feature
slug: /finance/bank-reconciliation/
---

# Banking connector

## Open this page

Open **Settings → Connectors**, find **Banking**, and select **Configure**.
An ERP administrator can turn on Banking once the Finance module is active.

## What you can do

Connect a bank account with read-only access and review submitted transactions
against Finance records. Bank approval may share account details, balances and
transactions. Banking uses account details for setup, retrieves transactions
for the dates you choose, and cannot move money.

## Common tasks

Select **Add bank** and choose the operating company that owns the account. Under **Find your bank**, choose the bank's country and select **Find business banks**. Choose your bank and review the access details before selecting **Connect** to open the bank page. Approve access at the bank and return to Banking. Banking checks for approval automatically.

Review the accounts your bank approved. Choose **Link account** beside the account you want, even if only one appears. Banking connects that account and shows it under **Connections**.

When you want to review transactions, open **Connections** and choose **Sync transactions** on the account. Enter a date range and select **Sync and preview**. Choose the transactions you want Finance to review. Open **Finance → Bank reconciliation** to review the proposed receipt and allocations before posting.

1. In **Transactions to review**, look for the booking date, amount and
   currency from your statement. Select the transaction row to compare
   the proposed details with your evidence.
2. For an entry already in Finance, go to **Saved movements** and select
   the **Finance bank account**. Select a row to see its details and actions.
   Use **Why unmatched?** to investigate a debit.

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

### Remember a merchant on future debits

Open **Why unmatched?** on a saved debit. If **Confirm merchant alias**
appears, check the exact merchant, company, masked account and bank source.
Use independent evidence to choose the **Legal supplier**. Enter an
**Evidence reference**, choose **Review alias**, and confirm with **Save alias**.
After the debit refreshes, compare the confirmed supplier with
[Business Directory](../../base/business-entities/index.md#confirm-a-bank-merchant-alias).

Only matching debits in that scope can reuse the supplier. When you open
**Reconcile vendor payment**, check the suggested vendor before allocating
anything. If the alias changes, reopen the review. A correction
for one movement stays separate. An alias leaves a draft unpaid and leaves
posting and recurring payment rules unchanged. If a save is interrupted,
reload the assignment before trying again. If the merchant is unclear or
the action is unavailable, review the movement individually.

## Understand what you see

In **Connections**, choose **Automatic sync** beside an account’s **Sync configuration**. Choose **Daily** for midnight UTC every day or **Weekly** for midnight UTC on Mondays, then save. Choose **Off** to unsubscribe. Open **Sync history** to review completed periods. **Manual only** means you start each sync and choose its booking dates. **Next sync** then shows **Not scheduled**. You can also see when you linked the account and when it last synced successfully. **Date unavailable** means Banking has no recorded time for that event. **No sync yet** means the account has never completed a sync.

Banking tracks account access and brings in transactions. Finance owns the resulting payments, allocations and ledger entries. Disconnecting an account preserves posted Finance records.

## If something goes wrong

If the connector is unavailable, check its switch and access with your administrator. If the operating company is missing, check **Business Directory → Operating companies**.
