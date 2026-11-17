---
title: Locations
description: Define company locations and the boundaries used for stock receipts and issues.
audience: end-user
pageType: feature
slug: /inventory/locations/
---

# Locations

Locations describe where stock moves from and to. Only **Internal** locations hold
on-hand quantities; supplier, customer and adjustment locations represent boundaries.

## Open this page

Choose **Inventory → Locations**. Configuration access is needed to create, rename,
archive or restore a location; readers can inspect it.

## What you can do

Create company locations, update their name or code, and archive unused locations.
Company and usage stay fixed after creation.

## Common tasks

1. Choose **New location** and enter **Location name** and a unique uppercase **Code**.
2. Choose **Operating company** and **Usage**: Internal, Supplier, Customer or Adjustment.
3. Choose **Save record**. Open an existing row to rename it or change its code.

Choose **Archive record** and confirm only after its stock, reservations and unfinished
movements are cleared. **Restore record** on an archived detail makes it available
again. Keep a saved link to archived records; the default list shows active locations.

## Understand what you see

Receipts move from supplier to internal; deliveries from internal to customer.
Transfers use two internal locations in the same company. Adjustments use one
adjustment boundary and one internal location. There are no location hierarchies,
transit routes or cross-company transfers in this release.

## If something goes wrong

If a code conflicts, choose a different code in that company. If archiving is blocked,
review stock balances and unfinished movements. After a conflict choose **Reload saved
record**, review the latest values and re-enter your rename. After uncertain creation,
use **Check saved record** before trying again. **Help** opens this guide.

Production locations represent the transformation of components into finished goods.
Use one in the same company as the internal component and finished-goods locations
when creating a [production order](../../manufacturing/orders/index.md).
