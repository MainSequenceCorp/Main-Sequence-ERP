---
title: Connectors
description: Find and connect services, then manage their configuration.
audience: end-user
pageType: feature
slug: /settings/connectors/
---

# Connectors

## Open this page

Open **Settings → Connectors** to see the catalog for your Environment.

## What you can do

Search by connector name. **Access in ERP** shows whether the connector is on
or off. Select **ⓘ** to see what the switch changes. Only administrators can
change it. When the connector is on and its site is available to you,
**Configure** opens its settings in a dialog.

If a connector's required modules are inactive, its switch shows which modules are needed. Activate them in **Settings → Modules**, then return to **Connectors** and turn the connector on. Banking requires Finance.

## Common tasks

1. Find the connector in the catalog and check its switch.
2. Select **Configure**. Use the connector's screen to manage its accounts and consent.
3. Close the dialog to return to the catalog.

## Understand what you see

A newly registered connector starts off. Switching it off closes its configuration. Saved business records remain in their ERP module. Use the connector's disconnect action to end provider consent.

## If something goes wrong

- If **Configure** is missing, check **Access in ERP**. Some connectors have no settings page.
- If you see **Configuration unavailable**, ask your administrator to check the connector’s settings site.
- If you see **Access denied**, ask your administrator for access to the site.
- If the site fails to open and offers **Retry**, select it to try opening the window again. This does not start an import or sync.
