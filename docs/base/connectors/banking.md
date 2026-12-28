---
title: Connect a bank account
description: Link the right account to an operating company and review the first transactions in Finance.
audience: end-user
pageType: task
slug: /settings/connectors/banking/
---

# Connect a bank account

## Before you start

Ask an administrator to check that Finance is active and Banking is on in
[Settings → Connectors](index.md). Identify the [operating company](../operating-companies/index.md)
that owns the account. You need permission to approve read access at the bank.

## Steps

1. Open **Settings → Connectors**, find **Banking** and select **Configure**.
2. Select **Add bank** and choose the operating company. Under **Find your bank**,
   select the bank’s country, then **Find business banks**.
3. Choose the bank and check what you are sharing. The bank may share account
   details, balances and transactions. Select **Connect** and approve access
   at the bank only if the details match.
4. Return to Banking and wait for the account list. Check the account details
   and choose **Link account** beside the correct account, even if only one appears.
5. Under **Connections**, choose **Sync transactions**. Pick a short date range
   you can compare with your statement. Select **Sync and preview** and
   review the entries before choosing which to send to Finance for review.

## Expected result

The linked account appears under **Connections**. Check **Sync history** for
the dates covered. Close the window and open
[Finance → Bank reconciliation](../../finance/bank-reconciliation/index.md).
Check **Transactions to review** and **Saved movements** for the account.
A saved debit alone does not mark a bill paid.

To schedule future checks, open **Automatic sync** beside **Sync configuration**.
**Daily** runs at midnight UTC. **Weekly** runs on Mondays at midnight UTC.
Choose **Off** to return to manual sync. Check **Next sync** after saving.

## If something goes wrong

- If the company is missing, check **Settings → Operating companies**.
- If the bank approved access but the account is missing, return to Banking
  and check whether you still need to choose **Link account**.
- **No sync yet** means no sync has completed. Check **Sync history** and the
  booking dates before trying again. **Manual only** means you start each sync.
- If the same transaction appears twice, [review the possible duplicate](../../finance/bank-reconciliation/index.md#review-a-possible-duplicate)
  before recording a payment.
