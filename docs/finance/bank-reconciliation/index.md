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
