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

The Finance review here handles customer receipts. The vendor-charge contract
lets Banking register a debit before a supplier bill is available. A later
Banking review can send a confirmed decision to Finance, which posts or links
the vendor payment and applies it to the bill. Registering the debit by itself
does not create a payment.

## Understand what you see

In **Connections**, choose **Automatic sync** beside an account’s **Sync configuration**. Choose **Daily** for midnight UTC every day or **Weekly** for midnight UTC on Mondays, then save. Choose **Off** to unsubscribe. Open **Sync history** to review completed periods. **Manual only** means you start each sync and choose its booking dates. **Next sync** then shows **Not scheduled**. You can also see when you linked the account and when it last synced successfully. **Date unavailable** means Banking has no recorded time for that event. **No sync yet** means the account has never completed a sync.

Banking tracks account access and brings in transactions. Finance owns the resulting payments, allocations and ledger entries. Disconnecting an account preserves posted Finance records.

## If something goes wrong

If the connector is unavailable, check its switch and access with your administrator. If the operating company is missing, check **Business Directory → Operating companies**.
