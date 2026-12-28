---
title: Business entities
description: Find and manage companies, charities and other organizations in Business Directory.
audience: end-user
pageType: feature
slug: /directory/business-entities/
---

# Business entities

## Open this page

Select **Business Directory → Business entities** in the main left navigation. Your directory access determines whether you can view or edit business entities.

## What you can do

Keep the name, contact details and optional tax identifier for a company, charity or other organization. If it is one of the companies you do business as, you can select it by name when setting up an [operating company](../operating-companies/index.md).

## Common tasks

1. Select **New business entity**. To edit a business entity, search by name and open its row.
2. Enter **Name** and fill in the contact information you have. You can include a website, a main phone number, a tax identifier, a logo link and the address as recorded by the business entity.
3. Select **Save record**. You return to **Business entities**, where you can search for the saved name and open the record again.

Where available, select **Add to CRM** on a saved business entity to create a CRM company. If it already has a CRM company, select **Open CRM profile**.

### Check a merchant against an invoice

**Unassigned merchant** can represent several unrelated payments without
reliable merchant details. Review each movement in Finance. A shared
placeholder cannot be assigned to a single legal supplier.

The name on a bank statement may be a short brand shared by several
suppliers. Search **Business entities** for the merchant name and for the
full legal name on the invoice. Compare the issuing company, tax identifier
and address with the original document. Check the supplier's details
separately from the buyer's.

![Compare the bank merchant with the invoice issuer. Merge only confirmed duplicate organizations. Otherwise keep them separate and check the transaction assignment.](merchant-or-supplier.svg)

If the payment points to the wrong supplier, review the saved debit in
[Bank reconciliation](../../finance/bank-reconciliation/index.md).
Changing which supplier a transaction belongs to affects that payment.
Merging organizations affects every reference to the duplicate. Leave
the records separate whenever the legal identity is uncertain.

### Correct a supplier assignment

1. Open the business that appears as the merchant. In **Supplier assignments**,
   check the operating company, source and bank account. A provisional name
   or a bill with the same amount is a lead to investigate.
2. If you have permission and independent evidence, choose **Correct assignment**.
   Search for the **Legal supplier** and enter an **Evidence reference** that
   explains your choice. Keep personal details and account numbers out of it.
3. Choose **Review assignment**. Confirm the company, account and legal
   supplier before choosing **Save assignment**. Reload if another person
   changed the assignment while you were reviewing it.

The change applies to matching for that source. Both businesses and their
original documents stay in place. To withdraw a saved assignment, choose
**Revoke assignment**, give supporting evidence and review the change.
If you cannot see a correction action, check your access with an administrator.

### Confirm a bank merchant alias

Under **Bank merchant aliases**, check the merchant name, operating
company and last digits of the bank account against your records. Choose **Confirm
merchant alias**, select the **Legal supplier**, and enter an **Evidence
reference**. Review the scope with **Review alias**, then choose **Save alias**.
Check the confirmed supplier after the page refreshes.

Later debits with the same merchant in that scope can use this decision
even when the bank sends no counterparty identifier. Use **Correct merchant
alias** to replace the supplier or **Revoke alias** to stop reuse. A change
preserves the original booking and both business entities. If the evidence
conflicts, review the records before approving another alias.

### Merge duplicate business entities

1. Open the duplicate record and select **Merge duplicate**.
2. Under **Business entity to keep**, search for and select the record whose name and details you want to use.
3. Select **Review merge**, then **Merge records**. The directory opens the record you kept.

The duplicate’s old name and any names it inherited in earlier merges appear under **Alternate names**. Search by any of those names to find the surviving business entity. Bookmarks and existing references to the duplicate still open the surviving entity. Historical documents continue to display the names captured when they were recorded.

## Understand what you see

**Business entities** lists organizations. **Refresh** loads the latest results. An empty list means no business entity matches the current search and archive filter. An asterisk marks required fields.

Use **Archive record** to retire a business entity. To find and restore an archived business entity, use the **Archived** filter, open its record and select **Restore record**.

## If something goes wrong

If you cannot find a business entity, clear the search or check the **Archived** filter. When an edit conflicts with a newer version, select **Reload saved record**, review the saved values and reapply the edits you still want.

If archival is blocked, review active operating companies, affiliations, addresses or linked profiles that use the business entity. Ask your administrator if you need directory access.

If either record changes while you review a merge, select **Reload saved record** and check both records again. If each business entity represents a separate operating company, review those operating companies before merging.
