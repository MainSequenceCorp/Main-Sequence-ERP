---
name: Engineering change
about: Report a reproducible defect, a missing capability or a decision needed across ERP repositories.
---

<!-- Name the affected workflow and the observable outcome in the title.
Replace prompts with facts. Remove unused sections. Do not include personal or financial source data, credentials, private links, raw payloads or logs. -->

## Problem and expected behavior

Who is affected, what happened, what should happen, and why does the difference matter?
Indicate whether this is an observed defect, a missing capability or a policy proposal.

## Evidence

- Date, branch, revision and any uncommitted changes relevant to the finding
- Environment, provider mode and evidence type (code inspection, fixture, local run with real provider, or hosted observation)
- Smallest redacted observation, status or failing assertion and a stable source or test link
- For integration failures, identify the caller and receiver versions, operation and schema or capability checked

## How to reproduce

1. State the minimum setup and permissions. Use a sanitized example.
2. Give the action or read-only comparison and the actual result.
3. Identify the check that distinguishes success from failure.

## Suggested fix and ownership

Which owner can change the failing rule? Name the affected entities, existing contract, state transition and responsibilities that stay elsewhere.
Separate verified cause from hypotheses. Give a proposed approach and relevant compatibility, failure or recovery constraints.

## Ownership and dependencies

Identify the work owned by Main-Sequence-ERP. For each external dependency, link
the owning issue as `Blocked by owner/repository#number`, describe the required
published interface and specify a local verification step. State what can
proceed independently. Only the owner implements and closes its issue.

## Architecture and related work

Link the local ADR to amend, identify the new decision needed before implementation, or explain why the current decision already covers this change.
Name any change to the ERP relationship map, user guide or downstream contract.

## Acceptance criteria

- [ ] Specify the observable successful outcome and where to verify it.
- [ ] Specify a failure or denied case and which data must remain unchanged.
- [ ] For writes, verify retry, concurrency or duplicate delivery and the authoritative record.
- [ ] Identify the tests, documentation and any remaining live verification needed.
