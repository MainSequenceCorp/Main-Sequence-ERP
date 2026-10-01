---
name: build-mainsequence-crm-metatables
description: "Build the CRM storage and integrity layer using SQLAlchemy-authored Main Sequence MetaTables, migration providers and governed atomic commands. Use for table design, schema evolution, scoped queries, idempotency, merges, pipeline moves or runtime catalog binding; not for creating authentication."
---

# CRM MetaTables backend

## Read before changing code

Read repository AGENTS.md and `engineering/crm-handoff/START_HERE.md`. Read these application specifications:

- `engineering/crm-handoff/specs/02_metatables_and_integrity.md`
- `engineering/crm-handoff/specs/03_data_model.md`
- `engineering/crm-handoff/specs/10_gaps_and_risks.md`

Then use the installed MetaTables client skills, copied by `metatables copy-metatables-skills`; never edit them during application work:

- `.agents/skills/metatables/metatables-meta-tables/SKILL.md`
- `.agents/skills/metatables/metatables-migrations/SKILL.md`

Pinned source IDs: M01, M02, M03, M04, M07, M08, A02, A06, A11. Resolve them through `engineering/crm-handoff/SOURCE_MAP.md` and the source lock. Missing installed guidance is an installation/compatibility task, not permission to guess an API. The M-series pins describe `mainsequence` 8.1.21; the installed `metatables` skills are authoritative for the current client.

## Workflow

1. Confirm the actual installed `mainsequence` and `mainsequence-metatable` versions (`python -m metatables.sdk_compat`), selected provider, current repository branch and trusted runtime scope. Resolve active bindings using the verified application adapter; do not ask the user to supply an environment or data-source UID that the platform normally derives.
2. Run CRM-002 before implementing multi-table writes. Capture a real governed final-INSERT DML CTE, table-permission enforcement, rollback, typed bindings and once-only execution. A local SQL compilation is not the platform test.
3. Implement every column/check/relation from the dictionary with meaningful labels/descriptions and repository-prefixed table names. Use composite workspace relations. Do not add User, Role or Sale tables.
4. Use the `metatables migrations` scaffold/provider/CLI lifecycle. Generate and inspect revisions, apply outside API startup, then verify finalization and fresh-process binding. Do not directly register platform-managed models or rewrite applied revisions.
5. Compile safe SQLAlchemy operations with `metatables.compiled_sql.v1` for the bound DataSource; the engine enforces table permissions, so never recreate the removed table scopes. Route domain mutations through one workspace CAS gate, entity versions and immutable receipt. Pass actor/workspace explicitly; never accept client SQL.
6. Implement merge and board operations set-wise over all related records, communicating CTE results through RETURNING. Never mutate the same row twice in one statement. Guard all prerequisites before advancing the workspace epoch.
7. Test cross-workspace relations, stale versions, concurrent identical commands, unknown outcomes, injected constraint failure and data type round trips. Record exact failing capability instead of adding a direct database fallback.

## Required output

Verified migration/provider files, governed gateway/repositories, data-integrity tests and actual platform evidence. Report any atomicity or runtime-binding blocker explicitly.

List actual files changed and tests run. Clearly distinguish implementation, local checks, mocked behavior and verified platform behavior. Preserve existing repository instructions and scaffold markers.
