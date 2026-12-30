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
creation and editing require editing access. Posting, rechecking and voiding
require posting access. Select a row to open its
financial terms and history.

## What you can do

Search by reference or customer/vendor and filter by status. Create a standalone
invoice or bill, or choose **Invoice Sales order** when Sales integration is
available. Inspect totals, payment allocations and posting entries.

On an imported vendor bill, the heading shows the supplier’s invoice number
when available. **Reference** is the identifier used to find the record in
Finance. The two numbers can differ.

The list and summary separate **Accounting status**, **Collection method**
and **Payment confirmation**. The summary also shows the supplier or customer,
operating company, total and **Balance in Finance**. Choose **ⓘ**
beside a label to see what the value means. In a draft, edit the outlined
fields under **Financial terms** and choose **Save record**. Once posted,
the terms are read-only. Find the invoice file under **Supporting documents**.

### Supplier bills

A supplier bill is a request for payment from a supplier. For example, a bill for ten pumps at €80 each asks you to pay €800. If you enable the Google Workspace Inbox import, a complete bill can create a draft vendor invoice for you to review and post in Finance.

When a bill gives no due date, Finance can save the draft and its supporting documents with **Due date** blank. Add the date while the bill is a draft if you confirm it later. An automatic charge notice describes how the supplier plans to collect payment. Check the supplier's receipt or bank statement before recording a payment through [Bank reconciliation](../bank-reconciliation/index.md).

If **Collection method** shows **Not recorded** and **Check collection
method** is available, choose it to review the saved PDF. Finance shows
the proposed method when the instructions are clear. Choose **Save
collection method** to accept it or **Cancel** to leave the bill unchanged.
Saving a method leaves the accounting status and payment confirmation
unchanged. This option requires editing access and a bill with no prior
collection decision.

Some suppliers print a line amount without a unit price. On an imported bill,
**Printed line amount** shows whether that amount includes tax or comes before
tax. You can edit the description and tax rate. Finance keeps the printed
amount when you save. Only lines priced by quantity and unit price have
a **Discount (%)** input.

### Why an imported bill can still be a draft

The Inbox uses the date the message arrived. Finance uses the date printed
on the invoice. A bill received in November can appear under 31 October.
Search by supplier or invoice number if the dates differ.

![AI selects and reads the invoice. Finance checks for duplicates, saves the new draft and posts it only if the company policy, evidence and authority checks pass. Otherwise the draft stays open for review.](imported-bill.svg)

**Accounting status** shows **Draft** until Finance records the bill in the
company’s accounts. To do that yourself, choose **Post bill manually** and
confirm. This works with automatic posting off. Posting never sends money or
confirms a payment.

Open **Import information** below **Supporting documents** to see which
service supplied the bill. Any posting issues appear near the bill summary.

Select the **Supplier** name to open the saved business or person in
Business Directory. **No supplier assigned** means the bill has no linked
supplier. If automatic posting requires confirmation of the invoice issuer,
review **Supplier assignments** in Business Directory. A merchant name on a
bank charge has its own assignment for that account.

If you see no new draft, check for an existing bill with the same supplier
and invoice number. A second delivery can point to that bill. An invoice
addressed to a person may appear under [Employee expenses](../employee-expenses/index.md).
For an email that still needs attention, check the Inbox review queue.

### Review repeated deliveries

A delivery is one copy submitted to Finance. For example, two inboxes and
Google Drive could supply the same invoice. **Source history** on the bill
or [employee expense](../employee-expenses/index.md) can show all three
deliveries against one record. A different scan may still need review.
Leave the accounts connected. Other imports can continue.

If your organization has enabled **Private Drive preview**, the account
owner can open [Settings → Connectors](../../base/connectors/index.md) and
choose **Configure** for Google Workspace. Open the Drive workflow and
choose **Review with DocumentIntelligence**. Select the company, enter the
folder ID and, for a Shared Drive, its drive ID. **Include subfolders**
allows scanning the whole selected tree. **Start or resume preview** sends
eligible files for extraction. Keep the preview open to advance it or
return later to resume.

Open the proposed details and compare each image citation with its source.
Choose **I verified every image** only after checking them all. To deliver a
reviewed copy, choose **Submit to Finance** and confirm **Send original to
Finance**. An unreadable file may still need attention in Drive. If a
delivery is uncertain, use **Check receipt**. Finance reviewers see only
submitted copies they can access. An empty queue doesn't establish whether
a folder scan finished.

1. Choose **Finance → Invoices and bills → Review imports** if available.
   Check the operating company, source and differences. When the document
   details are available, compare the supplier, date, currency, total and
   printed reference. **Email** or **Cloud storage** may appear when the
   service name is unavailable.
2. If offered, choose **Download submitted original** to inspect this copy.
   Compare it with the file under **Supporting documents** on the proposed
   bill or expense. A confirmed original means Finance retained the file.
   Downloading the submitted copy and deciding a match require approval
   rights as well as Finance editing access.
3. Choose an available action below. Give a **Reason** and confirm. If the
   result is uncertain, choose **Check decision**. If Finance still
   cannot find the request, **Retry same decision** reuses it.
   If the record changed, reload and compare the latest copies. After a
   link or a new draft, open the saved record and check **Source history**.

| Action | When to use it |
| --- | --- |
| **Link to existing** | Select the proposed bill or expense. Where available, choose **Compare supplier bill** or **Compare employee expense** to check the saved record before linking. Linking a scan keeps the earlier original intact. |
| **Keep separate** | The evidence establishes a different purchase and Finance offers a new draft. If **Distinct reference** appears, enter only a verified reference. Otherwise Finance uses the details on the document. |
| **Defer** | The match is uncertain or you need more evidence. The delivery stays open. This may be the only available action. |

If a purchase receipt shows **Reference unavailable**, leave the number
unknown. Two receipts for €25 on the same day could represent different
purchases. Check each original. For a company purchase, link a verified
bill if offered. Otherwise defer until you can establish the match. A
receipt alone cannot tell you that an employee paid. Reviewing an import
doesn't post a bill or record a payment.

### Upload and track a document

Use **Review imports** to track a file before a bill exists. If you also
review connector deliveries, choose **Upload or track documents**. These
controls appear when direct intake is available to you.

1. Check **Operating company**. Choose **Upload document** and select one
   PDF, PNG or JPEG within the size shown. Choose **Save document**.
2. Keep the document number. **Version history** shows the current file
   first. For a correction, choose **Add version** on that document, check
   the number and choose **Save new version**. Earlier versions stay in
   history, even if an earlier extraction finishes later.
3. Use **Start extraction** if offered. If a delay appears, wait and choose
   **Refresh documents**. Use **Check progress** or **Retry extraction**
   when available. **Extracted** means the file was processed. This step
   creates no bill, expense or payment.

**Duplicate** means an earlier copy was recognized. Check for an existing
submission, including in the Drive and email review queue. **Needs review**
means the result requires a separate check. For **Failed**, check the
original before supplying a corrected version.

If confirmation is lost, choose **Retry same upload** while the form is
open. If you left the page, check the history before uploading again.
If a version could not be saved, compare the current file details first.
If the same file is already queued, finish processing that version.

### Manage automatic posting

Open [Finance → Settings → Automatic posting](../automatic-posting/index.md). Choose the operating
company if more than one is available. When the rule is **Off**, new bills
from Google Workspace Inbox start as drafts.

1. If you have permission to change the rule, choose **Set up rule** or
   **Edit rule**.
2. Select the supplier. Check the importing account and company currency.
   Enter the first and last invoice dates, maximum per bill, tax rates and
   reason for the change.
3. Choose **Review change**. Check the company, supplier and limits before
   confirming. Replacing the rule changes which future imports qualify.

Turning on a rule leaves earlier manual drafts unchanged, even if you
import the email again. If the rule already applied when a bill arrived,
Finance can check again when it receives the file or verifies the
supplier. The same rule must still apply and all current checks must pass.

Choose **Recheck posting** on an imported draft to run the check again.
You can repeat this check with the rule off. It leaves the draft unchanged
and tells you whether manual posting is needed. If the rule is on and the
bill qualifies, review the proposal and confirm **Post bill** or cancel.
Save any edits before rechecking. If the bill or rule changed, reload first.
To stop automatic posting for future
bills, choose **Turn off automatic posting** in settings and confirm the
change. Existing accounting entries stay in place.

### Issued customer invoices

A customer invoice asks your customer to pay you. If you enable the Google Workspace Sent import, it checks the invoice you emailed against the posted customer invoice in Finance. A matching email points to that existing invoice.

## Common tasks

### Create and post a record

1. Choose **New invoice or bill** and enter a unique **Reference**.
2. Choose **Customer invoice** or **Vendor bill** and set the **Document date**.
   Enter a **Due date** on or after the document date for a customer invoice.
   Enter it for a vendor bill when you know it.
3. Select **Customer / vendor**, **Operating company** and **Currency**. The currency
   must match that operating company. These shared records must be active.
4. Choose **Add line**. Enter its description, positive quantity, nonnegative unit
   price, discount percentage and tax percentage. Add up to 100 lines.
   To remove an editable line, select the bin at the right of its heading.
5. Choose **Save record**. **Net** is the amount before tax, **Tax** is
   the tax on the line and **Total** includes tax. When you change a price,
   quantity or rate, save to recalculate the amounts.
6. Review the saved terms. Choose **Post invoice manually** or **Post bill manually**, then confirm the amount and company.
   The status changes to **Posted**, the terms become read-only and
   **Accounting entries** shows the recorded amounts.

Save changes before posting. A positive total and a document date no later than
today are required. Percentages range from zero to 100. Rounding follows the
selected currency; tax is calculated on each discounted line's rounded net amount.

### Manage supporting documents {#attach-or-download-the-original-invoice}

Open **Supporting documents** on an invoice or bill to see each filename,
file type and available actions. Choose **Download** beside the file you need.

Finance editors can select **Add document**, choose a PDF, PNG or JPEG up to 2 MB,
and select **Upload document**. Repeat to add more files. To correct a file,
choose **Replace** beside it, choose the new file, and select **Save replacement**.
Choose **Remove** and confirm to take a file off the active list.

Finance retains earlier file versions and records who changed each document and
when. You can manage documents on a posted invoice or bill. Save any unfinished
edits to the financial terms before changing documents.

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
bill** or **Void invoice**, enter a **Reason**, then **Continue**. The original record and reason
remain visible; posted amounts receive opposite reversal entries and the amount
due becomes zero. Voiding is final for this record.

## Understand what you see

- **Accounting status** shows **Draft** while terms can change, **Posted**
  once the document is recorded in the accounts, or **Void** after cancellation.
- **Collection method** describes how payment is expected. **Automatic charge**
  means the supplier plans to collect the amount automatically. If you also
  see **Payment unconfirmed**, check for a charge before paying again.
  **Not recorded** means Finance has no method on file. The invoice may
  still contain instructions.
- **Payment confirmation** shows **Payment unconfirmed** when Finance cannot
  verify payment. The supplier may already have collected it. Only active
  payment allocations count toward **Partially paid** or **Paid**. A cancelled
  document shows **Not applicable**.
- **Balance in Finance** is the balance after payments recorded against this
  document. Check for recent charges before paying again.

**Payment allocations** names both linked records and shows each amount and
active/reversed state. Use **Open** to inspect the corresponding payment. Where
history spans multiple pages, use **Next allocations** and **Previous allocations**.
**Accounting entries** shows the initial entries and any reversal. Positive amounts
are debits and negative amounts are credits. Each amount belongs to the saved
operating company and uses the currency shown on the document. On connections
with the [accounting workspace](../index.md#accounting-workspace), use
**View journal entries** to follow the record to the journal.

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
