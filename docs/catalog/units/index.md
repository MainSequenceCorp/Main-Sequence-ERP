---
title: Units of measure
description: Define compatible units and calculate quantities with explicit rounding.
audience: end-user
pageType: feature
slug: /catalog/units/
---

# Units of measure

Use units to give quantities a consistent meaning, such as individual pieces,
dozens, hours or working days.

## Open this page

Choose **Catalog → Units of measure**. Viewing and converting quantities require
Catalog read access. Creating and changing unit records requires configuration
access. Create the [Unit group](../unit-groups/index.md) first.

## What you can do

Define a group's reference unit, add compatible units, search existing units,
convert a quantity and archive units no longer used by active records.

## Common tasks

1. Select **New record**, enter **Name** and a unique uppercase **Code**, and
   select **Unit group**.
2. For the first unit in that group, set **Reference unit** to **Yes**. Its
   **Conversion factor** is fixed at 1.
3. For another unit, leave **Reference unit** at **No** and enter how many
   reference units equal one of this unit. A dozen has factor 12 when the
   reference is one piece; a working day can have factor 8 when it is one hour.
4. Enter **Rounding increment**, such as 1 for indivisible pieces or 0.05 for
   multiples of five hundredths. Enter a positive ordinary decimal.
5. Select **Save record** and confirm that the saved record opens.

To convert, open a saved active unit and use **Convert a quantity**. Enter
**Quantity**, choose **Convert to** and **Rounding**, then select
**Convert quantity**. The result states the converted quantity and whether it
was rounded. For example, 2 dozens convert exactly to 24 pieces.

## Understand what you see

Conversion stays within one unit group. **Away from zero** rounds up in magnitude;
**Nearest, ties away from zero** and **Nearest, ties to even** choose the nearest
increment with their stated tie rule. The target unit supplies the increment.
The calculation does not change products, orders or stock.

A saved unit's group, factor, reference status and rounding increment are fixed.
Its name, code and description can be edited. Create a new unit to change its
quantity definition. Each group has one active reference unit once setup is
complete. An empty list means no active units match the search.

## If something goes wrong

Create the reference unit before another unit in the group. A second active
reference is refused. To archive a unit, first archive products or services that
use it. To archive a reference unit, also archive the other units in its group.
Restore the reference unit before restoring those units.

Use ordinary decimals such as 0.5, not scientific notation. For a stale edit,
select **Reload saved record** and review the latest values. After an uncertain
creation, check the list for its code before creating another unit.
