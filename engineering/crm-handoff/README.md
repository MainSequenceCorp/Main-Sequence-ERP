# Main Sequence CRM — implementation handoff

**Prepared September 22, 2026.** Atomic-inspired tracking, existing identity, FastAPI, governed Main Sequence MetaTables, Vite/React and Command Center. This package contains specifications, coding skills and implementation aids, not the finished application.

**Begin with [START_HERE.md](START_HERE.md).** For a single reading document, open [FULL_SPECIFICATION.md](FULL_SPECIFICATION.md).

## Contents

| Deliverable | Where |
|---|---|
| Decisions and exact scope | [Scope](specs/00_decisions_and_scope.md) |
| Service boundaries and repository layout | [Architecture](specs/01_architecture.md) |
| MetaTable lifecycle, commands, merge and concurrency | [Integrity specification](specs/02_metatables_and_integrity.md) |
| 18 tables / 260 fields | [Field dictionary](specs/03_data_model.md) and `contracts/data_dictionary.json` |
| 98 proposed API routes, strict request/response schemas | [API behavior](specs/04_backend_api.md), [catalogue](contracts/API_CATALOGUE.md), `contracts/*.schema.json` |
| Five migration input profiles and consistent exports | [Import/export](specs/05_import_export.md) |
| Embedded frontend, lists/details, Kanban and transfer flows | [Frontend](specs/06_frontend.md) |
| 15 dependency-ordered tickets; final ticket optional | [Implementation plan](specs/07_implementation_plan.md) |
| 25 acceptance cases covering platform, API, migration and UI | [Acceptance](specs/08_test_acceptance.md) |
| PR #37 findings and optional agent integration | [Tau lane](specs/09_tau_optional.md) |
| Unverified platform capabilities, with required evidence | [Gaps and risks](specs/10_gaps_and_risks.md) |
| 50 pinned source-file references across four repositories | [Source map](SOURCE_MAP.md), `sources.lock.json` |
| Nine actual project-owned skills; five frontend-focused | `.agents/skills/mainsequence_crm_development/`, [skill index](SKILLS.md) |
| 28 synthetic schema fixtures plus semantic relationship cases | [Fixtures](fixtures/README.md) |
| Pure normalization examples, tests and integration Protocols | [Examples](examples/README.md) |
| Local checks and unexecuted integration boundaries | [Verification report](verification/REPORT.md) |

The small product has contacts, companies, deals, tasks, notes/activity and data transfer. The larger implementation dictionary includes internal migration/audit/integrity tables, not additional user-facing modules. No invoice/marketing/telephony suite or new authentication product is included.

## Source authority

`mainsequence-sdk/ms-tau-sdk` PR #37 is a release/version change, so the specification also inspects the separate `mainsequence` SDK for MetaTables and FastAPI contracts. Atomic code paths, source schemas and production-vs-demo differences are pinned in the map. The frontend guidance follows the Command Center skills rather than copying Atomic's standalone shell.

## Use and verification

Copy to `engineering/crm-handoff/`, install the project skills with the safe preview/apply script, and merge the provided AGENTS fragment without replacing existing instructions. Source and schema validators are supplied for execution against real pinned checkouts. The local report distinguishes what was executed here from live platform/browser/deployment checks still required.

Retain [Atomic's MIT notice](legal/ATOMIC_MIT_NOTICE.txt) for adapted portions and review [reuse boundaries](legal/REUSE_BOUNDARIES.md). Main Sequence's proprietary SDK is not relicensed by this handoff. No secrets, real client contacts or downloaded font files are included.
