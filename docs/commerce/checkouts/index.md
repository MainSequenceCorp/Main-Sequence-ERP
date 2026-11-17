---
title: Checkouts
description: Trace placed customer service orders to their Sales documents and recorded payments.
audience: end-user
pageType: feature
slug: /commerce/checkouts/
---

# Checkouts

## Open this page

Choose **Website and commerce → Checkouts**, then open an order. Customers see their
own orders through the [customer portal](../grants/index.md).

## What you can do

Review frozen customer, service and price details, open the confirmed Sales order,
create one linked Finance draft invoice, and inspect recorded payment status. Invoice
creation requires Commerce management and the corresponding Sales/Finance permissions.

## Common tasks

1. Open a placed checkout and review the customer and net amount.
2. Choose **Open Sales order** to inspect its confirmed commercial terms and source link.
3. When ready to bill, enter an invoice reference, due date and applicable tax percentage.
   Choose **Create invoice**. Tax selection remains your responsibility.
4. Choose **Open invoice** to review and post it in Finance. Record an observed payment
   and allocate it using [Finance](../../finance/index.md).
5. Refresh the checkout or customer portal to review the resulting payment status.

## Understand what you see

Checkout creates one confirmed Sales order and preserves the published offer quantities
and prices. It is immutable. An uncertain retry with the same original request cannot
silently create another order. The invoice is separate and initially a draft.

**Not invoiced**, **draft**, **unpaid**, **partial**, **paid** and **void** reflect the linked
Finance record. Paid means a posted invoice has its total covered by recorded allocations.
Reversing an allocation changes that status again. No card payment or bank transfer is
executed here. Invoice totals can include tax, while the checkout amount excludes it.

## If something goes wrong

After a conflict reload the saved checkout before another invoice attempt. After an
uncertain invoice creation inspect the existing invoice link; never create another
blindly. An unavailable payment status means Finance could not be read, not that a
payment succeeded or failed. Resolve access in the owning module. Source-linked Sales
orders cannot be freely cancelled while related records exist. Refunds and cancellation
of placed web orders are outside this first release and require separate business review.
