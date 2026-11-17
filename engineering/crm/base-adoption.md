# CRM adoption of shared Directory identity

The companion API decision is `engineering/crm/adr/0001-base-identity-adoption.md`
in the API repository. Status: locally implemented and verified. The user authorized this second expansion step locally;
platform deployment and triggering pushes/tags still require explicit approval.

The one ERP app keeps CRM, Business Directory and Administration in its main left
navigation. CRM details link to the shared identity. Directory provides typed
identity fields and an explicit Add to CRM action, with permission discovery and
an expected Directory version. A linked record opens its CRM profile directly.
No module switcher, second static site, new Agent or MCP surface is introduced.

The API owns persistence, identity claims, migrations, authorization and atomic
cross-module edits. UI fields and labels are frontend-owned. Failed adoption
retains the record and requires reloading before retry; it is never retried as an
unreviewed new command after an uncertain result.

Local integration verification and remaining release gates are recorded in the
API repository’s `engineering/crm/base-adoption/verification.md`.


## Local verification — 17 November 2026

The working-tree implementation passed TypeScript/Vite, `npm test` (nine test
files), `npm run docs:check`, both guide builds and the SDK theme audit. The
backend passed 452 ERP regressions and a final 29-test real-local Base/adoption
suite. No hosted deployment or triggering push/tag was performed.

`tests/erp/crm/browser/base-adoption.browser.mjs` uses the running API and real
local SDK identity to create a Directory person, assign a work-email label,
adopt the same UUID into CRM, navigate both ways, edit through Directory and
CRM, and reject/reload a stale Directory form. Its owned profiles are archived
after verification. The SDK shell and responsive layout verifiers run in proper
touch/fine-pointer contexts; both light and dark picker foreground/background
values are checked against the applied root tokens after CSS transitions settle.
The first screenshot caught that transition in progress; no application CSS
override was needed. Browser evidence remains under `/tmp/crm-base-adoption-*.png`.

The root build includes `dist/index.html`, `dist/docs/index.html` and
`dist/docs/directory/index.html` in one static artifact. CRM and Directory user
guides now explain the shared identity boundary and explicit adoption action.

The final adoption browser run passed all six SDK viewports (320, 375, 812, 768,
1024 and 1280 pixels) in both themes. The built-guide browser check passed all
12 Directory pages, desktop/mobile, the Help round trip and the production
artifact's direct-open gate. The root build's three entry files were checked.
