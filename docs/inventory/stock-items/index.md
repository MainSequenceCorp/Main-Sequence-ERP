---
title: Stock items
description: Set the fixed stock unit, company currency and standard cost for a physical product.
audience: end-user
pageType: feature
slug: /inventory/stock-items/
---

# Stock items

A stock item connects a physical Catalog product to its stock settings in one
operating company. It starts with zero stock and does not create a receipt.

## Open this page

Choose **Inventory → Stock items**. Configuration access is required for setup,
archive and restore; readers can inspect the fixed settings.

## What you can do

Create one stock item per product/company, inspect its fixed unit and standard cost,
open its Catalog product, and archive an unused stock item.

## Common tasks

1. Choose **New stock item**, then **Operating company** and **Catalog product**.
2. Enter **Standard cost** as a nonnegative amount per product stock unit in company currency.
3. Choose **Save record** and review the unit, quantity increment and fixed cost.
4. Record a receipt under **Movements** to add physical stock.

**Open Catalog product** opens the shared product definition. Use **Archive record**
only when no stock, reservations or unfinished movements remain. **Restore record**
reactivates it; a saved link can reopen an archived detail.

## Understand what you see

Services cannot carry physical stock. Unit, increment, company currency and standard
cost become fixed after creation. There is no cost editing, FIFO/average costing or
revaluation flow yet. A repeated setup for the same product/company is refused.
Use the existing stock item rather than creating another identity for it.

## If something goes wrong

Check that the product and its unit/category and the operating company/currency are
active. Resolve duplicate setup by finding the existing stock item. After an uncertain
save use **Check saved record**. After a conflict reload before another action.
**Help** opens this guide; **Documentation** opens the full ERP guide.
