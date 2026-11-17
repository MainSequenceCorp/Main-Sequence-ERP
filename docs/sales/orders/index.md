---
title: Quotations and orders
description: Prepare, revise and confirm customer quotations with products, quantities and agreed prices.
audience: end-user
pageType: feature
slug: /sales/orders/
---

# Quotations and orders

Keep the customer's agreed products, quantities and prices together in one
commercial document.

## Open this page

Choose **Sales → Quotations and orders**. You need Sales read access, plus access
to Business Directory and Catalog references. Creating quotations and changing
their status requires Sales edit access.

## What you can do

Search by reference or customer, filter by **Status**, open a document, and
maintain its commercial terms while it is a draft. Confirm the order when its
terms are accepted. This page records commercial agreement; it does not send an
email, issue an invoice or reserve goods.

## Common tasks

1. Select **New quotation**. Enter a unique **Reference** using uppercase letters,
   numbers or hyphens. Optionally enter **Customer reference** and **Valid until**.
2. Choose **Customer**, **Operating company** and **Currency**. Search within a
   picker if the choice is not shown.
3. Enter any **Terms and notes**. If the quotation relates to an existing CRM
   opportunity, select **Link CRM opportunity** and choose it. For an opportunity
   with a company, select that company's shared customer identity.
4. Select **Add line**, choose **Item 1**, and enter **Quantity 1**, **Unit price 1**
   and **Discount (%) 1**. Add more lines as needed. Use a positive quantity,
   nonnegative price and a discount from zero to one hundred.
5. Select **Save quotation**. The saved reference opens with its status, version
   and **Net amount (tax excluded)**. Each line also shows its saved net amount
   and unit.
6. After communicating the quote yourself, select **Mark quoted** and then
   **Continue**. This records the status without sending a message.
7. When accepted, select **Confirm order** and then **Continue**. The status
   becomes **confirmed** and the commercial fields become read-only.

To revise a quoted document, select **Return to draft** and **Continue** before
editing. To stop an order, select **Cancel order** and **Continue**. A cancelled
document can return to draft if it has no linked downstream work. Save or discard
pending changes before using a status action. **Back to list** returns to the
collection; leaving unsaved changes requires your explicit choice to discard.

## Understand what you see

**draft** means the terms can be edited. **quoted** records a communicated quote.
**confirmed** freezes the agreed terms. **cancelled** retains the history while
stopping the commercial document. Cancellation may be blocked when linked
invoicing, delivery or service work exists.

Prices and totals exclude tax. Discounts apply to each line before its amount is
rounded using the chosen currency. The total sums those rounded amounts. All
quantities use the item's default unit. Saving refreshes item and customer details;
confirmation checks their current availability again. The final amount appears
after saving, so save before reviewing or confirming terms.

A quote needs at least one line before it can be marked quoted or confirmed.
An expired quote cannot be confirmed. Reference and amount fields remain visible
in read-only documents. An empty collection means no records match your search
and filters; loading feedback appears while results are fetched. Disabled actions
can reflect your access, unsaved edits, a pending request or the current status.

## If something goes wrong

For a duplicate reference, check the list for the existing quotation and choose
a different reference if this is a separate document. For an inactive customer,
company, currency or item, ask the relevant owner to restore it or choose an active
replacement. For a customer/opportunity mismatch, choose the linked company's
shared customer identity or choose **Not linked** in **CRM opportunity**.

If another person changed the document, select **Reload saved quotation**, review
the saved terms and reapply your changes. Reload discards your local draft.
If creation has an uncertain result, select **Check saved quotation** before
retrying. It opens the saved document if found, or tells you when you may retry.
An unavailable optional CRM link does not prevent creating an unlinked quotation.
