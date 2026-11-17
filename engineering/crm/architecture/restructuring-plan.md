# CRM domain restructuring

Status: existing CRM relocated; obsolete paths and forwarding shims removed.
See [the implemented layout](layout.md), [the move inventory](file-moves.json)
and [verification evidence](../verification/domain-relocation.md).

The current ERP expansion plan lives in `engineering/architecture/erp-expansion-plan.md`.
This document describes only the CRM relocation across the existing frontend and
API repositories.

## Domain ownership

| Material | Location |
| --- | --- |
| CRM business code and frontend features | `src/erp/crm/` |
| CRM HTTP and MCP adapters | API: `api/erp/crm/` |
| CRM agent implementation | API: `src/agents/crm/` |
| CRM agent ASGI entrypoint | API: `api/agents/crm/main.py` |
| Domain coding instructions | `.agents/domains/crm/AGENTS.md` |
| Project development skills | `.agents/skills/domains/crm/development/` |
| Frontend CRM business-usage pack | `.agents/skills/domains/crm/usage/` |
| CRM runtime/business skills | API: `.tau/skills/crm/` |
| CRM tests and fixtures | `tests/erp/crm/` |
| User/API documentation | `docs/crm/` |
| Frontend help configuration and navigation | `documentation/crm/` |
| Maintainer documentation | `engineering/crm/` |
| CRM configuration | API: `config/erp/crm/` |
| Migration provider and all existing revisions | API: `src/erp/crm/migrations/` |
| Migration Job implementation | API: `jobs/erp/crm/migrate.py` |
| CRM scripts and agent verification | `scripts/erp/crm/` |
| CRM UI and agent assets | `assets/erp/crm/` |

Root package manifests, toolchain files and deployment declarations retain the
locations their tools require. Installed SDK skill namespaces remain managed
by their installers. Existing domain-neutral iframe and SDK localization adapters
remain under `src/platform/`; the Vite root composes CRM through `src/app/App.tsx`.

## Direct runtime paths

The API workflow directly names `api/erp/crm/main.py`,
`api/agents/crm/main.py` and `jobs/erp/crm/migrate.py`. Local launchers use
`api.erp.crm.local:app`. No old API module re-exports, old Job launchers,
forwarding documentation pages or resource-projection scripts remain.

The migration provider imports as `src.erp.crm.migrations:migration`.
Its persisted catalog identity is still `src.crm:mainsequence-crm`; that stored
identity is independent of the Python import path. Existing table identities,
revision IDs and migration history remain intact. No importable `src.crm`
compatibility package is retained.

The SDK's authoritative CRM runtime files are `.tau/SYSTEM.md` and
`.agents/agent_card.json`. Each has one authored copy. The native Tau extension
`.tau/extensions/crm.py` registers the local CRM MCP transport; its implementation
lives in `src/agents/crm/`. It is an SDK integration entrypoint rather than an
old-path module alias. Domain coding guidance remains under `.agents/domains/crm/`.
Future deployed agents must use the platform's supported agent declarations and
runtime-resource selection; folder names alone do not create or isolate agents.

## Tests and documentation

CRM tests, helpers and fixtures live under `tests/erp/crm/`, grouped by unit,
integration, agent, browser and documentation concerns as applicable. Test
discovery, imports and executable paths point directly to the domain layout.

Frontend guides live in `docs/crm/`; `documentation/crm/` and
`scripts/erp/crm/docs/` produce the existing `/docs/` routes in `dist/docs/`.
API concepts, reference, ADRs and delivery guidance live in the API repository's
`docs/crm/`. Engineering material stays outside the served frontend guide.

## Verification

Use private local SQLite/PostgreSQL fixtures for migration and integrity checks.
Check all existing revisions through the relocated provider and verify its
persisted identity. Run the CRM API suite and strict MkDocs build. Run frontend
unit tests and documentation validation after changing their references.

Before any API push, run the repository's actual local-agent gate with the
workflow's provider/model. Deploy only within the user's approved scope and
verify the resulting exact-commit deployment separately from local tests.
