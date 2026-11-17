# Sales frontend — step 4

17 November 2026. The bounded Sales release is implemented and locally verified
inside the shared ERP application. Platform release and hosted integration still
require explicit user approval. This is commercial quotation/order functionality,
not full OpenERP Sales parity.

## Stage documentation and ownership

The paired API repository owns `engineering/sales/openerp-coverage.md`,
`engineering/sales/adr/0001-sales-api.md`, `engineering/sales/verification.md`,
`docs/sales/` and its independent migration provider at revision 0001. Its source
review precedes the API ADR and implementation. Backend owns reference validation,
exact amounts, state transitions, authorization and atomic audit/version guards.
This repository owns `src/erp/sales`, user interactions and its end-user help.
No new Agent/MCP capability is part of this module.

Sales has its own submenu in the existing ERP left navigation. Quotations and
orders share one resource destination, with search/status filtering and a
commercial editor. The root uses separate Sales readiness/transport, local proxy
`/api/sales` → 38671, and approved hosted binding
`VITE_SALES_FASTAPI_RELEASE_UID`. An unbound hosted build omits Sales navigation;
`VITE_SALES_ENABLED=false` hides it. Hosted access uses the existing trusted-host
iframe transport with mutation retries disabled. There is one ERP artifact.

The editor uses Command Center resource list/detail/summary, field controls,
reference pickers and confirmation dialogs. Dirty navigation asks for discard.
Stale writes block editing until reload. Uncertain creation is reconciled using
the original request UUID; it never automatically retries or invents success.
Confirmed terms are read-only. Net amounts explicitly exclude tax and are
calculated by the backend. CRM lookup occurs only after an optional link is opened.

## Required user documentation

[Sales](../../docs/sales/index.md) and
[Quotations and orders](../../docs/sales/orders/index.md) describe observed local
screens and outcomes. The module owns `documentation/sales/navigation.json` and
its generated sidebar/SUMMARY. The shared `documentation/erp` composition now
orders **General → Overview**, then **Modules → CRM, Business Directory, Catalog,
Sales, Settings** on every page. Existing feature URLs remain valid. One build
ships the application and all 47 guides at `/docs/`.

## Executed checks

Node 24, Chrome `/opt/google/chrome/chrome`, actual MetaTables local SQLite source
`75b7fd29-3b1f-565d-be8d-a3a27d643de2`, Sales 38671, Vite 5175, built-artifact
preview 4175 and docs server 3015. SDK-authenticated APIs run locally; no hosted
business writes or deployment actions occurred.

```bash
npm test
npm run docs:check
npm run build
npx command-center-sdk theme audit --path src
node tests/erp/sales/browser/startup.browser.mjs
node tests/application/documentation.browser.mjs
node tests/application/modules.browser.mjs
```

All passed: nine unit test files, TypeScript, Vite, combined Docusaurus build,
47-page documentation validation, theme audit, held/failed readiness and explicit
Retry, General/Modules sidebar across all built guides, desktop/mobile and both
themes, keyboard/footer/dirty-form behavior, and existing module navigation.

Run the business browser suite from the API repository with its installed Python,
Node 24/Playwright on PATH/NODE_PATH and the explicit local source variable:

```bash
.venv/bin/python -m tests.erp.sales.run_browser --frontend <this-repository>
```

It passed actual quotation creation, reference pickers, exact discounted amount,
stale concurrent edit and reload, dirty guard, quoted/reopen/confirm/cancel,
immutable confirmed terms, six SDK viewports and both themes. It also commits a
real creation then deliberately drops its response: **Check saved quotation**
finds the same UID, and exactly two intentional creations occur with no replay.
The runner deletes only its owned local fixtures even after failure. Failure
stimuli are described explicitly; real persistence/HTTP calls remain in use.
The companion backend full ERP regression passes **491 tests**, including
the Sales suite. It additionally verifies optional CRM links and customer
identity matching using the actual CRM read API over owned local fixtures.

## Limits and remaining release gate

Tax, invoicing, stock operations, pricelists, portal/signatures and email delivery
are deferred to their owners/future releases in the source mapping. CRM's older
board and deal-write paths still contain PostgreSQL-specific SQL; optional Sales
read-link evidence does not establish their SQLite portability. Production-engine
behavior, Teams/access grants, trusted hosted transport and exact release binding
remain unverified. An inactive backend release example stays outside deployment
discovery. No push, tag, active workflow or platform release was performed.
