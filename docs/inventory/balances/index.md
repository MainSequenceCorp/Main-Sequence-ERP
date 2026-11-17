---
title: Stock balances
description: Inspect physical stock and reservations without editing quantities directly.
audience: end-user
pageType: feature
slug: /inventory/balances/
---

# Stock balances

Stock balances show each stock item at an internal location. Quantities change only
through recorded movements, so stock history can explain every change.

## Open this page

Choose **Inventory → Stock balances**. Inventory read access is sufficient.

## What you can do

Search products, compare on-hand/reserved/available quantities, and open a balance
for its location and stock unit. **Open stock item** shows the related fixed settings.

## Common tasks

1. Find the product and location in the list and open the row.
2. Review **On hand**, **Reserved** and **Available** in the displayed stock unit.
3. If availability is insufficient, review unfinished movements or record a real
   receipt before preparing another outgoing movement.

## Understand what you see

Available equals on hand minus reserved. Preparing an internal-source movement
reserves its full quantity; completing reduces on hand and releases that reservation.
Cancelling releases the reservation without moving stock. Zero balances can remain
as history. Supplier/customer/adjustment boundaries do not hold physical balances.

There is no direct balance editor or automatic negative stock. The current release
uses full quantities rather than partial reservations and backorders.

## If something goes wrong

Refresh after another operator changes stock. If a movement reports insufficient
stock, inspect this location's available quantity and its outstanding reservations.
Do not add an adjustment just to bypass a reservation; adjustments should explain
an observed physical difference. **Help** opens this guide.
