---
name: build-mainsequence-crm-metatables
description: Document a CRM persistence or migration dependency from frontend behavior. Use to request integrity and recovery evidence from MainSequenceERPAPI.
---

# CRM persistence issues

## Repository scope

Follow [the frontend boundary](../../../erp/development/develop-erp-frontend/SKILL.md). Verify the assigned root and origin. Read-only inspection of other repositories is allowed. Keep changes and execution in Main-Sequence-ERP. Use released packages, published contracts and authorized APIs for integration. Request external changes through linked GitHub issues. Keep dependent work blocked until verified here and close only local issues.

## Diagnose and report

Use the authorized read API to compare the record and version before and after the operation. Record whether a reload exposed a partial effect, stale version or inconsistent relationship. An ambiguous timeout needs a fresh read before retrying.

Ask the API owner to verify schema compatibility, scoped writes, foreign keys, rollback and concurrency on the owning data source. Keep direct CRM record identities and the shared settings model. Do not query tables, run migration commands, introduce a client-side write workaround or alter schema. Verify the observable result from the frontend.

Use [the issue protocol](../../../erp/development/develop-erp-frontend/references/development-protocol.md). Search for an existing MainSequenceERPAPI issue or file one when authorized. Link the required contract and acceptance tests. Report the local findings and any unverified dependency. The API owner implements and closes the external issue.
