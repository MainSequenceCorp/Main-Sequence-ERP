---
title: Movements
description: Record physical stock changes, full returns and selected Sales/Finance handoffs.
audience: end-user
pageType: feature
slug: /inventory/movements/
---

# Movements

Movements retain the physical quantity, locations, standard-cost value and history
of a receipt, transfer, delivery or adjustment. Saved details stay fixed.

## Open this page

Choose **Inventory → Movements**. Write access creates drafts; management access
prepares, completes, cancels, returns and links valuation. Optional Sales and Finance
operations also require access in the owning module.

## What you can do

Create a full-quantity movement, reserve stock, record completion, release an unfinished
reservation, return a completed movement once, and review its immutable entries.

## Common tasks

1. Choose **New movement** and enter **Reference**.
2. Choose **Stock item**, then **Source location** and **Destination location**.
3. Enter **Quantity** in the displayed unit, using an exact multiple of its increment.
   Enter **Reason**, which is required for an adjustment. Choose **Save record**.
4. Choose **Prepare movement**, review and **Continue**. This reserves the full
   internal-source quantity, or prepares a receipt with no source stock to reserve.
5. After the physical movement, choose **Complete movement** and confirm.

Use supplier → internal for a receipt, internal → customer for delivery, internal →
internal for transfer, and adjustment ↔ internal for observed count corrections.
All locations must belong to the stock item's company. To correct an unfinished
mistake, **Cancel movement** and create a corrected draft.

To fulfill Sales, choose **Use Sales order line**, select **Sales order** and **Order
line**, then the matching **Stock item** and delivery locations. Save, prepare and
complete as above. The full line is claimed once; cancellation does not release that
commercial claim. **Open Sales order** opens the source. Partial/replacement shipments
and automatic invoice changes are not part of this flow.

After completion, **Post valuation to Finance** records the standard-cost change as
balanced subledger entries. **View Finance entries** requires Finance read access.
This creates neither an invoice nor a payment. Internal transfers need no company
valuation posting. Stock operations can proceed while Finance is unavailable.

For an original completed movement, choose **Return full movement**, enter **Return
reason** and confirm. The full compensating movement preserves the original. If its
valuation was posted, the opposite Finance entries must also succeed. Use **Open
return** or **Open original movement** to inspect the trace.

## Understand what you see

**Draft** is saved but unreserved. **Ready** has reserved its full internal-source
quantity. **Done** records the physical change; **Cancelled** preserves the unfinished
record without its reservation. Completed entries cannot be edited or cancelled.

Returns require enough unreserved stock at their source, can happen once and cannot
be returned again. An unposted returned pair cannot later post only one half to
Finance. Fixed standard cost is a bounded subledger value, not full statutory
accounting. Lot/serial tracking, partial quantities, backorders and cost changes
are not available in this release.

## If something goes wrong

A stock conflict changes nothing: review **Stock balances**, then reload saved state.
After a stale command use **Reload saved record** before deciding what to do next.
After uncertain creation or return use **Check saved record**; after an uncertain
command reload and inspect its current state instead of repeating blindly.

If a Sales line is refused, verify the current confirmed order and matching company,
product and unit. If Finance refuses a handoff or return, check access and the active
company currency. Save or discard draft changes before navigating. **Help** opens this
guide; **Documentation** opens all ERP guidance.

Purchasing creates full supplier receipts with fixed source quantities. Prepare and
complete them here, then use **Open purchase order** to return to the supplier order.
A later return remains visible there; it never automatically credits a supplier bill.

Manufacturing movements belong to a complete production batch. **Open production
order** returns to its work operations. Reserve, complete, cancel and post the batch
there; individual transitions and returns are unavailable for these linked movements.
