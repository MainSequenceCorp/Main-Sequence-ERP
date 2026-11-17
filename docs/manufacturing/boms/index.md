---
title: Bills of materials
description: Define a finished product, exact component quantities and ordered work operations.
audience: end-user
pageType: feature
slug: /manufacturing/boms/
---

# Bills of materials

## Open this page

Choose **Manufacturing → Bills of materials**. Use **New bill of materials** to begin,
or open an existing row. **Help** returns to this guide.

## What you can do

Create and edit a draft recipe, activate it for production, or archive it. Recipe
configuration requires the appropriate Manufacturing access. Active recipes are
frozen so production has a stable reference.

## Common tasks

1. Enter a unique uppercase reference and positive output quantity.
2. Choose the finished physical product and add one to eight distinct physical
   components. Use each product's default unit and exact supported quantity increment.
3. Enter one to 20 operations in the order work should happen.
4. Choose **Save bill of materials**, review the saved quantities, then **Activate recipe**.
5. Create a [production order](../orders/index.md) from the active recipe.

To change an active recipe, create a new draft. **Archive recipe** prevents new
production and prevents existing draft orders from reserving the archived recipe.
It retains historical quantities and already reserved production.

## Understand what you see

Output quantity is the amount this recipe produces. Component quantities scale
proportionally for a production order. Components cannot repeat or equal the output.
A manufactured component is treated as stock already available; no nested recipe
is automatically expanded. Units come from [Catalog](../../catalog/index.md).

Draft recipes can be edited. Active recipes can be used in production. Archived
recipes remain visible as history. Search and the status filter narrow the list.

## If something goes wrong

A precision error means a quantity does not match the product unit increment.
Choose active products and units. A conflict requires **Reload saved record** and
review of the latest version. After an uncertain creation choose **Check saved record**;
inspect the saved result before another attempt. Unsaved changes are protected when
navigating away. Missing configuration actions indicate insufficient access.
