# Catalog frontend — step 3

17 November 2026. Implemented and verified against the actual local Catalog API.
The paired backend is local commit `4795272`. Platform release and hosted integration await user approval. This is the bounded
Catalog foundation; Sales and later steps have not started.

## Contract and ownership

The companion API repository owns `engineering/catalog/adr/0001-catalog-api.md`,
`engineering/catalog/openerp-coverage.md`, `docs/catalog/` and the independent
Catalog model/migration provider at schema 0002. Its review of the supplied
OpenERP product/uom sources informed the contract. Backend owns records,
permissions, validation, references, conversion and audit. This repository owns
`src/erp/catalog`, its resource interactions, navigation, forms and user guide.
No new Agent or MCP functionality is included.

Catalog appears in the same ERP left navigation as CRM and Business Directory.
Clicking Catalog expands its submenu without changing the page. Products and
services, Product categories, Units of measure and Unit groups open their own
resource pages inside the same shell. No module switcher or separate static site.
Reference/configuration operations require the Catalog configuration capability;
ordinary item editing requires write capability. API metadata controls the
available UI actions; backend authorization remains authoritative.

The root composes Catalog's independent transport/readiness. Local Vite on 5175
proxies `/api/catalog` to 38661. Catalog needs no CRM/Base API call to initialize.
Hosted inclusion requires the exact same-Environment
`VITE_CATALOG_FASTAPI_RELEASE_UID`; `VITE_CATALOG_ENABLED=false` hides it. There is
no invented release binding or hosted fallback. Identity failure clears all
module sessions. First startup is gated; subsequent module loading stays inside
the established shell. The existing ERP static-site identity remains unchanged.

The editor uses SDK resource detail/summary, field controls, pickers and action
confirmation dialogs. Unit definitions and item kind/units become immutable after
creation. Dirty navigation requires discard. A stale/uncertain write blocks
replay until reload/review; create uncertainty sends the user to check the unique
code. Archive/restore uses API versions and dependency rules. Unit conversion is
read-only. Production transport disables automatic mutation retries.

## User documentation and build

[Catalog user guide](../../docs/catalog/index.md) has five pages. The module owns
`documentation/catalog/navigation.json` and its generated sidebar/SUMMARY,
and `scripts/erp/catalog/docs` tooling. The shared configuration in
`documentation/erp` composes every module into one help site. Engineering
material stays here rather than in user help. One root build produces the ERP
application and `/docs/`, with the same General/Modules sidebar throughout.
Catalog remains at `/docs/catalog/`; its existing feature links are preserved.

Using Node 24 from the root:

```bash
npm test
npm run docs:check
npm run build
npx command-center-sdk theme audit --path src
```

At Catalog's initial verification, all passed: nine existing unit test files,
44 guide pages validated, TypeScript, Vite and the then-separate Docusaurus
builds, plus the theme audit. The subsequent shared documentation composition
adds the ERP help landing and builds 45 pages in one Docusaurus build; see the
[shared-site record](../application/single-erp-site.md). No dependency update
was required. The combined artifact includes Catalog code and help even
though an unbound hosted build omits Catalog navigation until an approved binding.

## Browser verification

Run with local MetaTables verified as ready SQLite, exact source
`75b7fd29-3b1f-565d-be8d-a3a27d643de2`, Catalog API 38661, existing Base/CRM APIs,
Vite 5175, combined-artifact preview 4175 and the built-guide server 3015.
Tests use installed Playwright and `/opt/google/chrome/chrome`; expose its package
through NODE_PATH if it is supplied by the workspace runtime.

```bash
node tests/erp/catalog/browser/catalog.browser.mjs
node tests/erp/catalog/browser/startup.browser.mjs
node tests/erp/catalog/browser/docs.browser.mjs
node tests/application/modules.browser.mjs
```

All passed. Actual Catalog browser operations cover creation, reference pickers,
conversion, dirty navigation, a real concurrent edit/409 and reload, archive and
restore. Fixtures remain archived in local Catalog storage. CRM/Base requests
are deliberately blocked during Catalog startup and no such calls occur.
SDK shell/layout checks cover six desktop/mobile sizes and both themes. Held and
failed readiness responses prove the startup gate and explicit Retry recovery
against the real API. All five built guide pages pass desktop/mobile light/dark
checks, Help return navigation and production direct-open gating. Existing CRM,
Directory and Settings navigation/history/reload/mobile behavior passes.

Backend evidence: 477 full ERP tests passed, followed by the final 26-test Catalog
suite after test-only boundary/isolation refinements. The companion
`engineering/catalog/verification.md` distinguishes actual local checks from mock
failure stimuli and unverified hosted behavior.

## Limits and next release gate

Variants, pricing, supplier terms, inventory operations, company scope and
translated descriptions remain deferred and are listed in the source mapping.
SQLite does not prove production-engine concurrency. Hosted identity/Teams,
workload grants, exact API binding, tag selection and final host integration need
separate verification. No push, tag, active Catalog workflow or platform deployment
was performed. The backend candidate stays outside workflow discovery until
validated and approved; the frontend continues to use one ERP release.
