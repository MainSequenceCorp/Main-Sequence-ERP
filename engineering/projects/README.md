# Projects and services frontend — step 6

Companion UI for the independently owned Projects API. The backend owns source
mapping, API ADR, models/provider, service contracts and operational evidence under
its `engineering/projects`, `docs/projects` and `src/erp/projects` paths. Base is the
required foundation; Sales/Finance integrations are optional. No new Agent or MCP.

## Application behavior

The shared ERP rail contains Projects and services → Projects / Delivery tasks.
Own readiness/transport uses local port 38691, hosted binding
`VITE_PROJECTS_FASTAPI_RELEASE_UID`, and `VITE_PROJECTS_ENABLED=false` for omission.
An unbound hosted build omits Projects. One root application/help artifact remains.

SDK list/detail/summary/field/picker/dialog components compose project/task forms,
source-order creation, state transitions, effort history/reversal and billing.
Backend owns all reference/state/version/financial rules. Child mutations carry both
task and project versions. Dirty project/task/effort drafts protect navigation.
Uncertain creation reconciles with its original UUID; mutations do not auto-retry.
Projects opens a draft Finance invoice after successful atomic billing.

## User guides and executed checks

[Projects and services](../../docs/projects/index.md), [Projects](../../docs/projects/projects/index.md)
and [Delivery tasks](../../docs/projects/tasks/index.md) describe browser-observed
work. The module manifest joins the shared General → Overview, Modules → CRM,
Business Directory, Catalog, Sales, Finance, Projects and services, Settings tree.
All 53 guides share it, retaining Help and bottom Documentation navigation.

Passed: nine frontend unit files, TypeScript, combined Vite/Docusaurus build,
documentation validation, theme audit, all 53 built guides on desktop/mobile and
both themes, existing module navigation/history, and held/failed Projects readiness
with explicit Retry. Real local browser checks pass project/task creation,
assignment, stale edits/reload, effort/void, dirty protection, delivery freeze,
service order→delivery→Finance invoice and opening the invoice. Six SDK viewports
in both themes pass. A committed project with its response deliberately dropped
is recovered by GET of the original UUID, with no mutation replay.

```bash
npm test
npm run docs:check
npm run build
npx command-center-sdk theme audit --path src
node tests/erp/projects/browser/startup.browser.mjs
node tests/application/documentation.browser.mjs
node tests/application/modules.browser.mjs
```

Run the business browser suite from the paired API repository with Node 24,
Playwright and exact PROJECTS/FINANCE/SALES_LOCAL_SOURCE_UID variables:

```bash
python -m tests.erp.projects.run_browser --frontend <this-repository>
```

The API evidence page records final backend regression and a discovered pre-existing
CRM collection timestamp inconsistency with its deterministic repair. The final backend suite passed **512 tests** with 41 existing deprecation warnings. Hosted transport, workload grants, production
engine and release activation remain unverified and unapproved. No push or deployment.
