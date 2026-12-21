---
title: Invoices and bills
description: Create, review and post customer invoices and vendor bills and follow their payment balances.
audience: end-user
pageType: feature
slug: /finance/invoices/
---

# Invoices and bills

Record customer charges or vendor bills, review rounded line amounts, and follow
the balance as payments are allocated.

## Open this page

Choose **Finance → Invoices and bills**. You need Finance viewing access. Draft
creation and editing require editing access; **Post record** and **Void record**
require posting access. Select a row to open its financial terms and history.

## What you can do

Search by reference or customer/vendor and filter by status. Create a standalone
invoice or bill, or choose **Invoice Sales order** when Sales integration is
available. Inspect saved totals, payment allocations and posting entries.

### Supplier bills

A supplier bill is a request for payment from a supplier. For example, a bill for ten pumps at €80 each asks you to pay €800. If you enable the Google Workspace Inbox import, a complete bill can create a draft vendor invoice for you to review and post in Finance.

### Review repeated deliveries

When **Source history** is available, check which copies came from Gmail
or Google Drive. Two inboxes can receive the same bill. Each delivery keeps
its own history, even when both refer to the same saved invoice.

1. In **Finance → Invoices and bills**, choose **Review imports** if available.
   Check the company, reference, original file status and differences. A
   scanned copy may need review even when the amount matches.
2. Choose **Link to existing** only if you verified the same document. For
   a genuinely distinct invoice, choose **Keep separate** and enter its
   distinct reference. Choose **Defer** if you need more evidence.
3. Give a reason and confirm. If the result is uncertain, choose **Check
   decision**. Open the saved bill or expense to verify it. Posting and
   payment are separate actions.

Only permitted decisions appear. Leave the accounts connected. An unresolved
delivery can wait while other invoices continue to import.

### Issued customer invoices

A customer invoice asks your customer to pay you. If you enable the Google Workspace Sent import, it checks the invoice you emailed against the posted customer invoice in Finance. A matching email points to that existing invoice.

## Common tasks

### Create and post a record

1. Choose **New invoice or bill** and enter a unique **Reference**.
2. Choose **Kind**: **Customer invoice** or **Vendor bill**. Set the **Document date**
   and **Due date**; the due date cannot be earlier than the document date.
3. Select **Customer / vendor**, **Operating company** and **Currency**. The currency
   must match that operating company. These shared records must be active.
4. Choose **Add line**. Enter its description, positive quantity, nonnegative unit
   price, discount percentage and tax percentage. Add up to 100 lines.
5. Choose **Save record**. The saved page shows its reference, draft status and
   calculated amounts. Each line shows saved net, tax and total amounts.
6. Review the saved terms. Choose **Post record**, then **Continue**. The status
   becomes posted, the terms become read-only and **Posting entries** appears.

Save changes before posting. A positive total and a document date no later than
today are required. Percentages range from zero to 100. Rounding follows the
selected currency; tax is calculated on each discounted line's rounded net amount.

### Attach or download the original invoice

Open a saved vendor bill and find **Original invoice file**. If the bill has
no original, Finance editors can choose a PDF, PNG, or JPEG up to 2 MB and
select **Attach original**. Save any changes to the financial terms first. You
can attach an original to a posted bill without editing its terms.

Once attached, the original is kept with the bill. Choose **Download original**
whenever you have access to view the bill. The source email is separate from the
original document.

### Invoice a Sales order

Choose **Invoice Sales order**, enter the reference and dates, select a confirmed
**Sales order**, enter **Tax (%)**, then choose **Save record**. The draft invoice
retains the order's customer, company, currency, lines and net amount. Those source
terms are read-only; you can review tax percentages before posting. **Open Sales
order** returns to the linked order. Only one full invoice is supported per order;
voiding it retains that association.

### Correct a posted record

Posted financial terms cannot be edited. If the record is incorrect, first reverse
its active allocations using **Reverse allocation** and confirm. Choose **Void
record**, enter a **Reason**, then **Continue**. The original record and reason
remain visible; posted amounts receive opposite reversal entries and the amount
due becomes zero. Voiding is final for this record.

## Understand what you see

**Draft** means terms can still change. **Posted** means terms are fixed.
**Void** retains the history of a cancelled record. **Payment status** is unpaid,
partial, paid or void; **Amount due** reflects active payment allocations.

**Payment allocations** names both linked records and shows each amount and
active/reversed state. Use **Open** to inspect the corresponding payment. Where
history spans multiple pages, use **Next allocations** and **Previous allocations**.
**Posting entries** shows the initial entries and any reversal; positive amounts
are debits and negative amounts are credits.

An empty list means no records match your search and filter. Clear them to see
other records. A new draft has no posting entries or payment allocations.

## If something goes wrong

For a changed-record conflict, choose **Reload saved record**, review it and reapply
only the intended changes. If creation has an uncertain result, choose **Check
saved record** before saving again. Never assume a failed response means nothing
was saved. Invalid fields or inactive references must be corrected before retrying.

If posting says currency precision changed, review and save the draft again. If
voiding is blocked by active allocations, reverse those allocations first. Cancel
the discard dialog to keep unsaved terms when leaving a form. If Finance cannot
open, read the message and use **Retry**. Ask your administrator about denied access.

Purchasing can create one received-order supplier bill. Its source commercial terms
stay locked; use **Open purchase order** to review the original order and receipt status.
Supplier returns require financial review and do not automatically create credits.
