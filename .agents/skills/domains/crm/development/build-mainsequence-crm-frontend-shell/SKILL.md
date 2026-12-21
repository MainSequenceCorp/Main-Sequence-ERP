---
name: build-mainsequence-crm-frontend-shell
description: "Build the Vite React shared ERP root and CRM module using Command Center embedded navigation, delegated API access and the three-stage startup/reconnection gate. Use for application root, transport, routing or startup changes; never add standalone production authentication or duplicate global navigation."
---

# CRM in the shared ERP frontend shell

## Repository scope

Follow [the frontend boundary](../../../erp/development/develop-erp-frontend/SKILL.md). Verify the assigned root and origin. Read-only inspection of other repositories is allowed. Keep changes and execution in Main-Sequence-ERP. Use released packages, published contracts and authorized APIs for integration. Request external changes through linked GitHub issues. Keep dependent work blocked until verified here and close only local issues.

## Local references

Read `engineering/crm/README.md`, `README.md`, `src/app/App.tsx`, `src/erp/crm/api.ts`,
  `src/erp/crm/navigation.tsx`, `src/erp/crm/routes.ts`, `engineering/application/single-erp-site.md`,
  `tests/application/modules.browser.mjs` and `tests/erp/crm/unit/routes.test.ts`.

Use the installed SDK guidance below. Leave SDK-owned files unchanged.

- `.agents/skills/command-center/general/build-command-center-application/SKILL.md`
- `.agents/skills/command-center/navigation/compose-command-center-application-shell/SKILL.md`
- `.agents/skills/command-center/embed/integrate-static-site-iframe/SKILL.md`
- `.agents/skills/command-center/feedback/build-application-loading-flow/SKILL.md`

Installed package versions, public contracts and version-matched skills govern
SDK behavior. Missing installed guidance is an installation/compatibility
issue; do not substitute obsolete source snapshots or guessed APIs.

## Workflow

1. Inspect installed public exports and declarations, then lock package/source compatibility. Do not import repository internals or copy Atomic's React Admin root.
2. Implement one production embedded root: first-frame viewport status → validated host context/theme → usable delegated transport → selected module readiness/bootstrap → navigation and route content. Keep shell/router absent from the DOM until initial readiness succeeds. Once the ERP session is ready, destination loading stays inside the shared shell; identity/transport loss returns to the full gate.
3. Use one ERP static site, root build and ApplicationNavigationShell with depth-two navigation when multiple modules are enabled. CRM and Business Directory are primary menu entries. Clicking an entry only opens its submenu; it must not navigate to a default page or restart the application. A submenu destination changes the route. CRM work areas are contextual sections within CRM, retaining their URLs. Use ApplicationNavigationPanelShell when only one module is enabled. Preserve native link behavior. No host-level top bar, app switcher, one-item rail or disabled future destinations.
4. Use the SDK iframe client and fetchFastApi with a trusted release UID and exact parent-origin policy. Do not manually attach bearer/release headers or persist tokens. Forward cancellation and dispose listeners.
5. On session/context replacement or transport loss, abort stale work, clear principal and all module data caches, unmount routes and restart the same gate. Never display records from the prior actor during reconnection. The bootstrap contract has no application workspace UID.
6. Separate app readiness polling from SDK transport retries. Respect terminal permission/origin/missing-route errors; do not wrap every request in another retry loop or replay unsafe requests without tested idempotency.
7. Connect only to the configured API. Business Directory must work with CRM unavailable. Keep module views and guides independently owned inside one frontend artifact.
8. Add a named local/test host harness only, never a silent production bypass. Run the public shell verifier for startup and ready phases, slow readiness, retry, reconnect and phone navigation.

## Required output

Vite entry/root, typed delegated client, route definitions, safe startup state machine, explicit local test harness and shell/transport browser tests.

List actual files changed and tests run. Clearly distinguish implementation, local checks, mocked behavior and verified platform behavior. Preserve existing repository instructions and scaffold markers.
