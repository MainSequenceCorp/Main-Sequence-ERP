---
title: Purchase orders
description: Confirm supplier terms, record full delivery and create a supplier bill with its original order trace.
audience: end-user
pageType: feature
slug: /purchasing/orders/
---

# Purchase orders

Use a purchase order to agree supplier terms and follow full receipt through to a
supplier bill. Products arrive through Inventory; services use explicit acceptance.

## Open this page

Choose **Purchasing → Purchase orders**. Search by reference or supplier, filter by
status, then open a row. **New purchase order** starts a draft when you have write
access. Receipt, acceptance, closing and billing actions require management access;
Inventory and Finance also check your access independently.

## What you can do

- Save draft supplier, company, currency, expected delivery, terms and item lines.
- Mark an RFQ ready, revise its draft or confirm the order.
- Accept a full service with evidence or create a full Inventory receipt.
- Review receipt status, close a received order and open its linked supplier bill.

### Supplier quotations

A quotation is a supplier’s offer. For example, a supplier may offer ten pumps at €80 each. If you enable the Google Workspace Inbox import, a complete quotation can prepare a draft purchase order with those terms. You decide whether to confirm the order.

### Sent purchase orders

A purchase order tells a supplier what you want to buy. If you email the order and enable the Google Workspace Sent import, Purchasing can match the email to an existing order or create a draft from its lines. The supplier’s later request for payment belongs in Finance as a supplier bill.

## Common tasks

### Prepare and confirm supplier terms

1. Choose **New purchase order** and enter a unique uppercase **Reference**.
2. Select **Supplier**, **Operating company** and **Currency**. Enter an expected
   delivery date and supplier reference if useful.
3. Choose **Add line**, select a purchasable item and enter quantity, unit price and
   discount. Quantities use the item's purchase unit. Prices exclude tax.
4. Choose **Save purchase order** to see the calculated net amount and purchase unit.
5. Choose **Mark RFQ ready** when prepared for supplier review, or **Confirm order**
   once the terms are agreed. Review and continue in the confirmation dialog.

RFQ ready sends no email. Confirmed commercial terms cannot be edited. **Return to
draft** is available for RFQ-ready or cancelled orders without receipts or a bill.
The expected delivery date does not expire the order.

### Receive a product or service

1. Open a confirmed order and find **Receipts and supplier bill**.
2. Select the **Receipt line** and review its ordered and stock quantities.
3. For a service, enter **Acceptance evidence**, choose **Accept service** and confirm.
4. For a product, enter **Receipt reference** and select the matching **Stock item**,
   **Supplier location** and **Receiving location**. Choose **Create Inventory receipt**.
5. Choose **Open Inventory receipt**, then prepare and complete it in Inventory.
   Return to the purchase order and choose **Refresh receipt status**.

The stock item must match the order's company, product and stock unit. Conversion is
exact; unsupported fractions are rejected. Inventory standard cost is separate from
purchase price. You can revoke an unbilled service acceptance with evidence. This
release retains one receipt per line: a revoked acceptance or cancelled/returned
physical receipt cannot be replaced on that line. Use a separately reviewed corrected
order when replacement is needed.

### Create and follow a supplier bill

1. Check that every line is received and no physical receipt has been returned.
2. Enter **Bill reference**, **Bill date**, **Bill due date** and **Tax percentage**.
3. Choose **Create supplier bill** and review the confirmation.
4. Choose **Open supplier bill** to review, post and follow payment in Finance.

The bill covers the full order, once. Its source supplier, currency, descriptions,
quantities, prices and discounts stay fixed. Review tax and dates in Finance. Closing
the purchase order does not require a bill; you can create the bill after closing
while all receipt evidence still holds. Supplier returns after billing require
financial review and do not automatically create credits.

## Understand what you see

**Draft** can be edited. **RFQ ready** is prepared for supplier review. **Confirmed**
locks terms and permits receiving. **Closed** means fully received at the time of
closing; review current receipt status for later returns. **Cancelled** retains history.
Receipts and bills block cancellation. **Refresh receipt status** reads the current
Inventory outcome; **Open purchase order** on an Inventory receipt returns here.

Inventory and Finance may be unavailable independently. Service purchasing and closing
still work without either integration. Product receipt needs Inventory; billing needs
Finance and access to each physical receipt. Unsaved form entries prompt before leaving.

## If something goes wrong

For stale data, choose **Reload saved purchase order** and review current state before
retrying. After an uncertain new save, use **Check saved purchase order**; it checks the
original attempt. After an uncertain receipt or bill action, reload the order and inspect
its receipt/bill link before doing anything again. Do not create a replacement blindly.

If a product cannot be selected, check that it is active and purchasable in Catalog.
If quantity conversion is rejected, choose a quantity compatible with the stock unit.
Missing choices may require a narrower search. For access errors, ask your administrator
to review your Purchasing and relevant Inventory/Finance access. A connection failure
has **Retry**; receipt-status failure has **Refresh receipt status**.
