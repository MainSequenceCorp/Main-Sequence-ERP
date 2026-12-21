---
name: build-mainsequence-crm-portability
description: Identify server-side CRM import, export and worker dependencies for the ERP frontend. Use to request a transfer contract or recovery fix from MainSequenceERPAPI.
---

# CRM transfer contract issues

## Repository scope

Follow [the frontend boundary](../../../erp/development/develop-erp-frontend/SKILL.md). Verify the assigned root and origin. Read-only inspection of other repositories is allowed. Keep changes and execution in Main-Sequence-ERP. Use released packages, published contracts and authorized APIs for integration. Request external changes through linked GitHub issues. Keep dependent work blocked until verified here and close only local issues.

## Diagnose and report

Trace the selected profile, upload, mapping, review, execution and report through the documented transfer API. Use a sanitized case with string identifiers. Preserve large IDs, decimal amounts and source precision. Distinguish unsupported inputs, missing mappings, ambiguous values and stale plans.

Ask the owner for tests of input checksums, mapping changes, permissions, sealed plans, restart after partial progress, duplicate replay and safe export. Confirm supported outcomes and retained fields from the API. Never control a worker process or edit server data. Use the [transfer UI skill](../build-mainsequence-crm-frontend-transfers/SKILL.md) for local rendering and progress.

Use [the issue protocol](../../../erp/development/develop-erp-frontend/references/development-protocol.md). Search for an existing MainSequenceERPAPI issue or file one when authorized. Link the required contract and acceptance tests. Report the local findings and any unverified dependency. The API owner implements and closes the external issue.
