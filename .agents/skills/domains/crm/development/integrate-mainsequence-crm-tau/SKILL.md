---
name: integrate-mainsequence-crm-tau
description: Triage CRM assistant dependencies through the frontend and published MCP capabilities. Use for a separate assistant integration request or a missing runtime operation.
---

# CRM assistant integration issues

## Repository scope

Follow [the frontend boundary](../../../erp/development/develop-erp-frontend/SKILL.md). Verify the assigned root and origin. Read-only inspection of other repositories is allowed. Keep changes and execution in Main-Sequence-ERP. Use released packages, published contracts and authorized APIs for integration. Request external changes through linked GitHub issues. Keep dependent work blocked until verified here and close only local issues.

## Diagnose and report

Check the frontend assistant surface and the authorized `/mcp` catalog. Separate a client rendering problem from missing tool publication, requester delegation, authorization or provider availability. Keep private prompts and identity proofs out of the report.

Ask the API owner to verify authorization and version checks, provider failure, cancellation and availability when the assistant is disabled. Normal tracking and transfer workflows remain independent of agent availability. Never edit a deployed agent, its runtime skills or credentials. Verify the supported capability from the local client without dispatching another agent to fix it.

Use [the issue protocol](../../../erp/development/develop-erp-frontend/references/development-protocol.md). Search for an existing MainSequenceERPAPI issue or file one when authorized. Link the required contract and acceptance tests. Report the local findings and any unverified dependency. The API owner implements and closes the external issue.
