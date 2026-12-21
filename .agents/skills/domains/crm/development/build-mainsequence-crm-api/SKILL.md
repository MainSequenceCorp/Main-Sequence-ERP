---
name: build-mainsequence-crm-api
description: Document a CRM API contract gap observed by the ERP frontend and verify its published resolution. Use for API-owned dependencies affecting discovery, validation or actions.
---

# CRM API contract issues

## Repository scope

Follow [the frontend boundary](../../../erp/development/develop-erp-frontend/SKILL.md). Verify the assigned root and origin. Read-only inspection of other repositories is allowed. Keep changes and execution in Main-Sequence-ERP. Use released packages, published contracts and authorized APIs for integration. Request external changes through linked GitHub issues. Keep dependent work blocked until verified here and close only local issues.

## Diagnose and report

Compare the local client in `src/erp/crm/api.ts`, installed SDK fixtures and published OpenAPI with a redacted response. Include the actor scope, route, request shape and status. Distinguish an incorrect frontend request from a missing server operation.

For the issue, specify caller authorization, safe error responses, version checks, collection and discovery behavior and the expected response to stale or forged input. Ask the owner for HTTP contract tests. Verify the resulting authorized response in the local client. Never supply an identity header or bypass a server permission to make the screen work.

Use [the issue protocol](../../../erp/development/develop-erp-frontend/references/development-protocol.md). Search for an existing MainSequenceERPAPI issue or file one when authorized. Link the required contract and acceptance tests. Report the local findings and any unverified dependency. The API owner implements and closes the external issue.
