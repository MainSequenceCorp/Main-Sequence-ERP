# Finance frontend — step 5

Companion frontend for the independent Finance API. The backend repository owns
`engineering/finance/openerp-coverage.md`, its API ADR, verification evidence,
`docs/finance` contracts and its own migration provider at revision 0001.
This repository owns the Finance screens, help guides and browser verification.
No new Agents or MCP are included. Platform release remains unapproved.

## Behavior and ownership

Finance appears in the single ERP rail with Invoices and bills and Payments.
The shared app uses independent Finance readiness and transport, local API 38681,
`VITE_FINANCE_FASTAPI_RELEASE_UID` for an approved hosted binding and
`VITE_FINANCE_ENABLED=false` for omission. An unbound hosted build omits the module.
The root produces one application/help artifact; this is not a separate site.

Backend owns exact amounts, reference validation, immutable posted terms,
allocation/reversal, balanced postings, permission checks and guarded writes.
Frontend owns resource lists, pickers, draft forms, confirmation/recovery flows,
allocation history navigation and source links, using public Command Center APIs.
Dirty forms protect navigation; version conflicts require reload. Uncertain
creation uses the original request UUID for a read before retrying. Mutations
never retry automatically. Payments record observed money movement only.

## Help and verification

[Finance](../../docs/finance/index.md), [Invoices and bills](../../docs/finance/invoices/index.md)
and [Payments](../../docs/finance/payments/index.md) document browser-observed tasks.
All guides share **General → Overview**, then **Modules → CRM, Business Directory,
Catalog, Sales, Finance, Settings**. Feature Help and the bottom Documentation link
remain in the single application. All 50 guides are in the combined artifact.

Executed checks: nine frontend unit files, TypeScript, combined Vite/Docusaurus
build, theme audit, docs validation, all 50 built guides on desktop/mobile and both
themes, existing module navigation/history, and Finance held/failed readiness with
explicit Retry. Backend MkDocs strict build passes. Chunk-size and update-check
notices are build warnings, not build failures.

```bash
npm test
npm run docs:check
npm run build
npx command-center-sdk theme audit --path src
node tests/erp/finance/browser/startup.browser.mjs
node tests/application/documentation.browser.mjs
node tests/application/modules.browser.mjs
```

Business browser verification runs from the paired API repository with its venv,
Node 24/Playwright and the exact FINANCE_LOCAL_SOURCE_UID and SALES_LOCAL_SOURCE_UID:

```bash
python -m tests.erp.finance.run_browser --frontend <this-repository>
```

It uses real local owned fixtures: invoice/payment creation, exact tax totals,
stale writes/reload, posting, partial/full allocation and reversal, voiding,
Sales invoice trace, independent frontend transport and six SDK viewports in both
themes. Extended recovery/history checks passed: an older active allocation can be reached
on page two and reversed; a committed payment whose response is dropped is recovered
by its original UUID with exactly one mutation. The full backend suite passed
**504 tests**, including all Finance/Sales scenarios. The backend verification page remains authoritative for accounting
boundaries and hosted gates. No platform deployment has occurred.
