# Business Directory frontend verification

Date: 17 November 2026. Status: expansion step 1 locally verified; platform
deployment and hosted integration await explicit user approval. Step 2 has not
started. The [maintainer guide](README.md) gives reproducible local commands.

## Local evidence

| Check | Result |
| --- | --- |
| Base TypeScript and Vite app build | Superseded by the shared ERP root build, output `dist/` |
| Guide navigation/content checks | Passed, 12 pages |
| Combined app + Docusaurus guide build | Shared artifact guide now at `dist/docs/directory/` |
| Command Center closed theme audit | Passed, one Base-owned CSS file |
| Local app integration browser check | Passed: startup gate, failed readiness/manual retry, create/edit, real stale-update conflict, reload, archive/restore and actual resource-list responses |
| SDK layout/shell checks | Passed across all six published viewports, including actual coarse-pointer contexts, with light/dark SDK presets |
| Relationship/action browser check | Passed: typed reference pickers, affiliation and operating-company creation, scoped sequence allocation, immutable company selection and decimal rounding |
| Built documentation browser check | Passed: all 12 pages on desktop/mobile, light/dark, local Help round-trip and production direct-open gate |
| Existing frontend unit suites | 9 passed |
| Companion Base API | 18 tests passed against verified local MetaTables SQLite |
| Existing CRM backend regression | 365 passed, 58 skipped; skipped checks remain unverified |

The local Base API runs on port 38651 and CRM API on 38641. The one ERP Vite
site runs on port 5175; its production preview runs on port 4175.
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

## Shared ERP navigation correction

The root static site includes CRM, Business Directory and Administration. Separate Base
HTML/Vite entrypoints and its app build were removed. The existing `crm-site`
resource identity is retained; no declaration or platform release was activated.

`tests/application/modules.browser.mjs` checks one origin, all three left-menu items,
submenu expansion without changing the current page, explicit destination
navigation, retained navigation during page loading, preserved CRM work areas,
direct links, history/reload and phone navigation. Business Directory opens even
when CRM requests are blocked. This check passed against the real local APIs.

The shared root typecheck/build, nine frontend unit checks, full theme audit,
27 CRM and 12 Directory guide checks, object-management browser flows and
relationship/action browser flows passed. Both guides are included in `dist/`.
Their Webpack caches are separated to avoid stale CRM theme data in the Directory
guide. Full built-guide browser verification covers all 12 Directory pages.

Local CRM startup required applying its existing pending migrations 0013–0015
to the same verified SQLite source. No CRM extraction, model redesign or hosted
migration was performed. Backend test totals above remain the recorded step-1
evidence; this correction changes frontend composition and its documentation.

## Approval boundary

The previous working tree was committed as `4b2fc26` before Base work
(API baseline `0925a31`). Base implementation is separately reviewable.
The parallel session's CRM cleanup is outside these Base commits.

No platform push, release tag, hosted migration or deployment has been performed.
No active Base workflow was added. The production host handshake, delegated
release binding, Team grants, disconnection/reconnection and production-engine
behavior still require validation against an approved release. The local
direct-open browser does not prove those hosted paths.

Business Directory has module-owned views/guide and consumes its own backend provider within the shared ERP site; CRM imports
and CRM extraction are outside step 1. Current text is English with SDK fallback
messages. The frontend's number-allocation retry ID is held for the current
editor session; callers needing durable recovery across sessions must retain
their API request ID.

The module's local work is complete. Its platform deployment and final hosted
frontend integration gates remain open until the user explicitly approves the
prepared release. Do not begin another module before those gates close.

## Administration navigation

Shared configuration now lives under Administration: operating companies, number
sequences, shared defaults, countries, subdivisions, languages and currencies.
Business Directory retains people, organizations, affiliations and addresses;
My preferences remains in its Personal section. This changes presentation only:
Base still owns the API, records and migrations, and existing permissions apply.

The shared TypeScript/production build, both guide builds and guide validation
passed. The read-only application browser check passed on desktop and phone,
including Administration's direct URLs, submenu-only clicks, the separation of
configuration from directory pages, and history/reload. Existing resource URLs
are preserved. No platform deployment was performed.

## People and Business entities

The live local ERP uses two directory views over the shared Party collection.
The shell browser check passed on desktop and mobile, including independent
Base readiness, the two directory destinations and Back/Forward navigation.
The shared app and help site built successfully. The relationship map browser
check opened the updated Business entities guide on desktop and mobile.
The relationship browser suite used verified local SQLite to create both
identity types, check filtered searches and bookmark redirects, and select an
operating company's business entity by name. It also resolved that name on
edit when the saved entity was outside the picker page. The suite archived
its write fixtures. A separate touch-browser check excluded both a person
and an unnamed business entity from the operating-company picker.

## User Preferences

Settings → User Preferences now contains the language, time zone and menu
controls. Desktop and touch-browser checks exercised the legacy URL redirect,
language choices, field help and layout against the ready local MetaTables
SQLite source `b51f7302-3572-519b-afef-d4ff6beb0726`. Browser fixtures verified
the first save, versioned updates, reload and the menu save. The local data
checks were read-only. The app build, unit tests, documentation checks and
Base theme audit passed. The full Settings browser suite timed out when it
reached Connectors. The site-wide theme audit flagged five declarations in
the connector frame stylesheet.

## Merchant alias verification · 13 December 2026

Frontend #9 on local main based on `b8826db` with the existing Finance
working tree. The alias browser fixture passed on desktop and phone using
the light and dark presets. Checked keyboard and touch, cancellation, masked
scope, lost responses, vendor preselection, revocation, conflict, read-only
access and absence on an older API. All 67 frontend tests, guide validation,
the shared build and the desktop and phone map checks passed.

API #22 verified the reported debit read-only and used isolated SQLite
fixtures for approval and later reuse. No live booking was changed.
BankingConnectors#7 covers provider scheduling. No hosted run.
