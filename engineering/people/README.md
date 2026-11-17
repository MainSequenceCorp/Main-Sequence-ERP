# People frontend — step 7

Companion UI for independently owned workforce records. The paired API owns the
OpenERP review, API ADR, models/provider, business rules and operations under its
`engineering/people`, `docs/people` and `src/erp/people`. Base is required; Projects
staffing is optional. No new Agent or MCP.

## Application and guides

People appears in the shared ERP rail with Employees, Departments and Absence requests.
Independent transport/readiness uses local port 38701, future hosted binding
`VITE_PEOPLE_FASTAPI_RELEASE_UID`, and `VITE_PEOPLE_ENABLED=false` for omission.
An unbound hosted build omits People. One application and help artifact remains.

SDK list/detail/summary/fields/pickers/dialogs compose workforce forms, lifecycle,
absence submission/decisions and staffing. Backend owns every business rule and
version fence. Unsaved forms protect navigation; stale results require reload;
uncertain creation checks the original UUID without automatic mutation replay.
Staffing selects the task on the employee page and confirms the reviewed assignment.
The resulting Projects task opens only on deliberate cross-module navigation.

[People](../../docs/people/index.md), [Employees](../../docs/people/employees/index.md),
[Departments](../../docs/people/departments/index.md) and
[Absence requests](../../docs/people/absences/index.md) describe observed workflows.
All 57 guides share General → Overview, Modules → CRM, Business Directory, Catalog,
Sales, Finance, Projects and services, People, Settings. Existing Help URLs remain.

## Executed evidence

Passed: nine frontend unit files, TypeScript, combined Vite/Docusaurus build,
docs validation and theme audit. Actual browser workflows cover department/employee
creation, stale edits/reload, dirty protection, absence submission, creator exclusion,
actual authenticated approval of another policy-fixture actor's request, preserved
decision after cancellation, Projects staffing/read-back, archive/restore and recovery
of a committed creation after its response was dropped (exactly one POST).
Independent transport, keyboard selection, six SDK viewports in both themes and
held/failed readiness with Retry pass. All 57 built guides pass desktop/mobile,
light/dark, General/Modules order and cross-module links. Existing shared navigation/history/mobile checks and all three People feature
Help round-trips also pass. The local stage is complete; Collaboration is next.

Backend regression: 518 tests pass, plus a strengthened standalone API/disablement/
restart check. The API evidence index records runtime identity and remaining limits.

```bash
npm test
npm run docs:check
npm run build
npx command-center-sdk theme audit --path src
node tests/erp/people/browser/startup.browser.mjs
node tests/application/documentation.browser.mjs
node tests/application/modules.browser.mjs
```

Run owned business fixtures from the paired API:
`python -m tests.erp.people.run_browser --frontend <this-root>` with Node 24,
Playwright and exact source variables from its `docs/people/delivery.md`.
Hosted transport, policies, workload grants, production-engine behavior and resource
activation remain unverified and unapproved. No push, tag or platform deployment.
