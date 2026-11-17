# ERP Base frontend verification

Date: 17 November 2026. Status: expansion step 1 locally verified; platform
deployment and hosted integration await explicit user approval. Step 2 has not
started. The [maintainer guide](README.md) gives reproducible local commands.

## Local evidence

| Check | Result |
| --- | --- |
| Base TypeScript and Vite app build | Passed; independent output `dist/base/` |
| Guide navigation/content checks | Passed, 12 pages |
| Combined app + Docusaurus guide build | Passed; guide at `dist/base/docs/` |
| Command Center closed theme audit | Passed, one Base-owned CSS file |
| Local app integration browser check | Passed: startup gate, failed readiness/manual retry, create/edit, real stale-update conflict, reload, archive/restore and actual resource-list responses |
| SDK layout/shell checks | Passed across all six published viewports, including actual coarse-pointer contexts, with light/dark SDK presets |
| Relationship/action browser check | Passed: typed reference pickers, affiliation and operating-company creation, scoped sequence allocation, immutable company selection and decimal rounding |
| Built documentation browser check | Passed: all 12 pages on desktop/mobile, light/dark, local Help round-trip and production direct-open gate |
| Existing frontend unit suites | 9 passed |
| Companion Base API | 18 tests passed against verified local MetaTables SQLite |
| Existing CRM backend regression | 365 passed, 58 skipped; skipped checks remain unverified |

The real local API runs on port 38651; Vite serves Base on port 5175.
The runtime was checked for local mode, ready SQLite initialization and source
`75b7fd29-3b1f-565d-be8d-a3a27d643de2`. Backend mutations use existing verified
SDK identity. Browser fixtures are archived locally. No hosted data was used
for Base mutation tests or migrations.

Browser entrypoints are `tests/erp/base/browser/base.browser.mjs`,
`relationships.browser.mjs` and `docs.browser.mjs`. They use the real local API;
only readiness is briefly held/failed to exercise loading and retry. They do not
mock successful authentication. Light/dark app checks use actual public SDK
presets, and mobile contexts emulate the corresponding pointer type.

The machine's development watcher limit was exhausted. Vite used polling;
guide verification used the built artifact on a simple loopback server. An
attempt to run Docusaurus development and production builds concurrently caused
generated-config conflicts; stopping the development process and running a
single build resolved them. The final combined build passed. A nonfatal
Docusaurus update-check permissions notice does not affect the artifact.

## Approval boundary

The previous working tree was committed as `4b2fc26` before Base work
(API baseline `0925a31`). Base implementation is separately reviewable.
The parallel session's CRM cleanup is outside these Base commits.

No platform push, release tag, hosted migration or deployment has been performed.
No active Base workflow was added. The production host handshake, delegated
release binding, Team grants, disconnection/reconnection and production-engine
behavior still require validation against an approved release. The local
direct-open browser does not prove those hosted paths.

Base has its own build/guide and consumes its own backend provider; CRM imports
and CRM extraction are outside step 1. Current text is English with SDK fallback
messages. The frontend's number-allocation retry ID is held for the current
editor session; callers needing durable recovery across sessions must retain
their API request ID.

The module's local work is complete. Its platform deployment and final hosted
frontend integration gates remain open until the user explicitly approves the
prepared release. Do not begin another module before those gates close.
