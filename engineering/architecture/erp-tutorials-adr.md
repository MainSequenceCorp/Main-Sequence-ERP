# Guided ERP tutorials and the shared user guide

23 December 2026 · Implemented and tested locally in MainSequenceCorp/Main-Sequence-ERP
on `main` at `3c69257` plus uncommitted changes, including existing Finance
and connector work. The initial candidate failed clean dependency resolution.

## Decision

Keep the [one site](../application/single-erp-site.md). Its Documentation link
opens the public guide at `/docs/`. A separate Tutorials footer link opens
`/tutorials` inside the ready ERP session. Keep both behind the normal navigation
guard, including on phones. A same-origin return link on Help opens the tutorial
picker. A public guide is useful before sign-in. A tour needs a signed-in user
and a screen that person can actually reach.

Use the published Command Center SDK 0.5.22 guide store, definitions, step list
and GuideLayer. Each section is a short, repeatable walkthrough of real pages.
Filter the available paths against the current menu. Keep the descriptive copy
and guide links in the frontend. A list of screenshots would lose access checks
and become stale when screens change. Keep the connector boundary defined in
[the host decision](connector-subapplications-adr.md).

For example, the Banking tour starts at Settings → Connectors. Explain Access
in ERP and Configure on the host side, including what to do if the entry is
absent. With Finance visible, show Transactions to review and Saved movements.
Next only navigates to a listed page or advances an explanation. It never
switches on Banking, enters the provider frame, submits a movement or posts a
payment. The same boundary applies to Google account consent and mail import.
Outside clicks pause the guide. Continue reopens the current stop. Escape ends
the tour. Navigation and access failures must leave the page's recovery action
available. End the guide on access loss, sign-out or session replacement.

## Compatibility and acceptance

The walkthrough has no business writes, completion records or new models.
It uses the SDK's in-memory position and its per-user list display preference.
Do not simulate durable progress, show a saved checklist or call speculative
routes. The local ERP OpenAPI 0.1.0 at port 38640 advertises no tutorial route.
Persistent progress would require the [API handoff](erp-tutorial-dependencies.md).
No relationship, migration, access policy, deployment or provider change.

Verify the menu and every guide URL, the direct return to ERP, desktop and
phone with both themes, all tutorial targets, starting midway, pause, replay,
permission loss, unavailable connectors and draft protection. Test the SDK
pin against a clean dependency resolution, existing connectors, localized
messages, theme audit and integrated production build. Rollback removes the
tutorial entry, routes and anchors together with the SDK update. Keep existing
guide URLs. A platform release requires separate authorization.

## Implementation and verification

- `src/app/navigation.tsx`, `erp-settings-api.ts` and `App.tsx` expose
  `tutorialsDestination` independently of CRM. The shell uses the existing
  navigation guard. A cancelled navigation leaves the current draft open.
- `src/app/tutorials/catalog.ts` defines 15 ERP section tours and two
  connector tours with 46 stops in total. `availableTours` removes routes
  missing from the menu. `useErpTours` scopes the SDK store to the viewer,
  environment, session and visible routes. Each component declares its own
  `data-onboarding-anchor` on the page, card or connector controls.
- `TutorialsPage` offers a guide link and the SDK step list on each card.
  `TutorialLayer` waits for the selected screen before attaching a highlight.
  It advances across routes on explicit guide actions because the SDK opens
  a different route on a list jump only. The session can show a finish
  message without a saved checklist. The written guides and walkthrough text
  use English. The shared SDK controls use the existing five-language setup.
- `docs/index.md` links to tasks, all sections and the tour picker.
  `documentation/erp/navigation.json` composes the module guides including
  [Banking](../../docs/base/connectors/banking.md),
  [Google Workspace](../../docs/crm/google-workspace/index.md) and
  [Automatic posting](../../docs/finance/automatic-posting/index.md).
  A saved Google contact goes to Business Directory → People. A Gmail
  correspondent can create or link a CRM contact. The two paths are tested
  separately. Read-only source comparisons used GoogleConnector `89f4018`
  and BankingConnectors `b1c7dab` with local Banking edits. These comparisons
  establish neither the deployed versions nor successful provider consent.

The local ERP runtime reported ready SQLite with the expected DataSource.
With Node 24.22.3 and the installed SDK 0.5.22, `npm test` passed 84 tests,
`npm run docs:check` validated 90 pages, `npm run build` produced `dist/`
and `dist/docs/`, and the SDK theme audit passed for 19 CSS files.
The browser runs used loopback services and disposable fixtures.

| Check | Local evidence |
| --- | --- |
| `tests/application/documentation.browser.mjs` | All 90 built pages on desktop and phone, both themes, shared navigation, keyboard, new tab, return links and draft protection on both footer links. The separate built HTML link check found no missing guide or fragment. |
| `tests/application/tutorials.browser.mjs` | All 46 stops and direct starts at the last stop of each of the 17 tours passed on desktop and phone. Verified Jump to connectors, pause, Continue, Escape, reduced menu, missing Banking entry and no business writes. The phone run caught an overlap with the floating menu on the last card. Extra bottom space fixed it. |
| Connector catalog, controls fixture and production host session | Simulated manager and operator access, launch and denial, closure, focus return and responsive controls passed. No live Google or bank operations. |
| `tests/erp/crm/browser/localization.browser.mjs` | Five languages, fallback, draft and session preservation, six SDK viewport sizes in both themes. |

## Clean installation on 28 December 2026

The Production build for `117473c` failed at npm dependency resolution before
publishing any files. Connector Base 0.1.4 declares the exact SDK peer 0.5.19.
The host uses SDK 0.5.23 for the tutorial exports introduced in 0.5.22 and
the updated embed client. Its existing working directory concealed this
failure because the dependencies were already present.

The ERP root manifest maps only Connector Base's 0.5.19 SDK peer to 0.5.23.
The archive and lockfile retain the publisher's metadata. The host takes
responsibility for this combination. The SDK changes through 0.5.23 retain
the public controls, viewport hook and iframe protocol the connector uses.
The override leaves other npm peer checks in place. Remove it when adopting
a [compatible upstream archive](erp-tutorial-dependencies.md). Recheck the
window, embedded site and tours before changing either pin.

Verified with a clean copy of the Git archive on Node 24.22.3 and npm 11.21.3.
`npm ci` passed and `npm ls @dev-mainsequence/command-center-sdk` showed one
shared SDK. The Production build used the configured Command Center origin
and ERP API release. The connector catalog fixture covered activation,
operator access and vendor settlement on desktop and phone.

An independent clean installation with npm 11.16.0, the version in the
failed hosted build, also resolved a single SDK. The archive passed 98
unit checks and lacked the Git metadata used by the checkout diagnostic.
All 99 passed in the actual checkout. The accounting fixture passed both
themes on desktop and phone. Tutorial checks used the isolated local API
and simulated Banking and Google Workspace catalog entries.
