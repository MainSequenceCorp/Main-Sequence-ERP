---
title: Production orders
description: Reserve all components, complete ordered work and produce a full finished batch.
audience: end-user
pageType: feature
slug: /manufacturing/orders/
---

# Production orders

## Open this page

Choose **Manufacturing → Production orders**, then **New production order** or an
existing row. **Help** opens this guide.

## What you can do

Create an immutable production plan from an active recipe, reserve all components,
record work and complete the whole batch. Managers can cancel before work begins.
When Finance is connected and your access permits it, post standard-cost valuation.

## Common tasks

1. Prepare active products, an active [bill of materials](../boms/index.md), and
   [stock policies and locations](../../inventory/index.md). Every product needs a
   stock policy in the chosen company. Components must be available in an internal
   location. Finished goods need an internal destination and a production location.
2. Enter a unique uppercase reference, output quantity, recipe, company and locations.
   Choose **Save production order** and review the scaled plan.
3. Choose **Reserve components**. All components reserve together; a shortage leaves
   the entire order unreserved. Arrange replenishment separately if needed.
4. **Start** the next operation, enter actual minutes and completion evidence, and
   **Finish** it. Follow the displayed order. Finish every operation.
5. Choose **Complete production** to consume all reserved components and create the
   full finished quantity together.
6. If appropriate, choose **Post standard-cost valuation**. Use **Open stock movement**
   to inspect the linked Inventory records and their Finance entries.

Use **Cancel production** only in draft or reserved status, before any work starts.
Cancellation releases all reservations. To revise a draft plan, cancel it and create
a replacement. Completed production cannot be partially undone or disassembled here.

## Understand what you see

The plan preserves the recipe, product names, units, scaled quantities and locations.
**Draft** has no stock effect; **ready** has reserved all components; **progress** means
work has started; **done** means stock changed for the full batch. **Cancelled** retains
the plan and releases reservations. Recorded minutes are evidence, not a costing rate.

Stock movement values use fixed standard costs from Inventory policies. Component
consumption and finished output can differ in value. That difference excludes labor
and overhead and is not actual production cost or profit. Finance posting is separate
from physical completion. A failed posting leaves the completed stock batch intact.
Individual production movements must be managed through their production order.

## If something goes wrong

Check company, unit increments, active recipe and stock availability before reserving.
Finish earlier operations before starting the next. If a record changed, close the
confirmation and **Reload saved record**. After uncertain creation use **Check saved
record**; after an uncertain action reload and inspect its status before repeating.
A Finance access failure requires the corresponding Finance permission as well as
Manufacturing and Inventory access. Unsaved operation evidence is protected when
leaving the page. Missing actions can reflect status or permissions.
