# Finance frontend — step 5

Companion frontend for the independent Finance API. The backend repository owns
`engineering/finance/openerp-coverage.md`, its API ADR, verification evidence,
`docs/finance` contracts and its own migration provider at revision 0013.
This repository owns the Finance screens, help guides and browser verification.
No new Agents or MCP are included. Platform release remains unapproved.

## Behavior and ownership

The [general accounting ADR](general-accounting-adr.md) covers the optional
accounting workspace, its diagrams and local verification. The [contract checklist](accounting-dependencies.md)
records the verified local API boundary. Follow the
[localization guideline](future-accounting-localization.md) for a future
jurisdiction-specific request.

The [imported bill and reconciliation ADR](imported-bill-reconciliation-adr.md)
shows the independent document and payment paths, current operator decisions,
and proposed automatic processing. See its [standalone workflow](reconciliation-workflow.svg).
The [automatic reconciliation rules ADR](automatic-reconciliation-rules-adr.md)
defines the six checks for supplier identity, posting and payment evidence.
The [€57.25 example](automatic-reconciliation-rules-adr.md#manual-confirmation-of-the-5725-match)
shows why an approved supplier alias is reusable and each manual payment
requires its own confirmation.

Finance appears in the single ERP rail with Invoices and bills and Payments.
Finance uses its own readiness checks on the shared ERP transport.
`VITE_FINANCE_ENABLED=false` omits the module from the site.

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

## Gmail employee expense drafts

Finance → Employee expenses opens a paginated, searchable list backed by Finance
resource discovery. The detail shows the supplier's printed buyer separately
from the operating company and the linked Person or Employee. A Finance editor
can correct the Person link through the versioned command. The detail downloads
the original document from Finance.

The [Employee expenses guide](../../docs/finance/employee-expenses/index.md)
and ERP relationship map cover the draft, its original invoice, and its Person,
Employee, supplier and operating company links. The combined build, docs
validation, theme audit, unit tests and desktop and phone map checks passed.

To check a populated local site, run
`node tests/erp/finance/browser/employee-expenses.browser.mjs` with
`ERP_TEST_ORIGIN` set to its origin. Set `ERP_TEST_EXPENSE_UID` to check a
specific expense on the first list page. The check opens the detail on desktop
and phone and compares the downloaded document SHA-256 with the stored digest.
It passed against the real, locally imported expense. Both layouts showed the
operating company and the pending Person link, downloaded the verified original,
and opened the guide. The browser check also exercised the Person picker's help
and its email subtitle without changing the saved record.


## Saved debit review · 13 December 2026

Local main based on `8e995ac` including the existing uncommitted Finance
work. The [manual match decision](imported-bill-reconciliation-adr.md)
uses the local ERP 0.1.0 contract from MainSequenceCorp/MainSequenceERPAPI#23.
The live November debit returned one matching draft, no fingerprint,
no allocation and no authority to confirm a payment. The other bill had
a different balance. No posting, manual payment, automatic payment or
reversal was attempted by this frontend verification. A positive payment
case and lost-response recovery still need a separately authorized run.

Use Node 24, the local ERP origin in `FINANCE_BROWSER_ORIGIN` and an
authorized saved debit with a confirmed alias in `FINANCE_MOVEMENT_UID`.
Run `node tests/erp/finance/browser/saved-debit.live.mjs` to check the
current decision, target bill, refresh and controls in both themes and
on phone and desktop. The test rejects non-read API requests.

The live draft check passed for all four viewport and theme combinations,
including keyboard refresh, one posting review link to the matching bill
and no payment confirmation action. The relationship map unit test and
built desktop and phone browser checks passed, including traversal of
the payment, allocation and merchant alias edges in both directions.
Guide validation, the integrated build and the Base and Finance theme
audits passed. Verification was local only.

## Shared status fields and posting settings · 14 December 2026

The [presentation decision](imported-bill-reconciliation-adr.md) separates
the current bill from rules for new imports. The saved debit now has a
posted, unpaid candidate and a proposal requiring confirmation. The other
imported bill remains a draft. The local company rule is off. These checks
blocked API writes and left the proposed match open.

Use Node 24, the authorized local site in `FINANCE_BROWSER_ORIGIN` and
the expected local SQLite DataSource. Keep record identifiers out of logs.

- Run `node --test tests/application/finance-invoice-status.test.ts` for
  unknown, partial, fully allocated, reversed, inconsistent and void cases.
  Set `FINANCE_INVOICE_UID` to an imported draft with automatic posting off.
  Run `node tests/erp/finance/browser/invoice-status.live.mjs` to compare
  list and detail, repeat a versioned preview, cancel manual posting and
  verify the unchanged draft, decision history and company policy.
  For a strictly read-only check, set `FINANCE_EXPECT_COLLECTION_METHOD` to
  `unknown` or the expected code, for example `automatic_charge`. Use a bill
  on the first list page with a supporting document. This mode skips every
  posting action and blocks all API writes. Run the same script before and
  after an authorized replay with the same invoice UID. On the second run set
  `FINANCE_EXPECT_DIGEST` to the first run's digest and require the expected
  method. The digest covers the invoice, company, supplier, document hashes,
  terms, postings and allocations while allowing a metadata version change.
  See the [collection method dependencies](collection-method-dependencies.md)
  for the required Finance and mail interfaces.
- Set `FINANCE_INVOICE_UID` to an imported draft, then a posted bill, each
  with an original. Run `node tests/erp/finance/browser/invoice-readability.live.mjs`
  for each. Check the saved status, field labels, help, button contrast,
  editable terms on the draft and read-only lines on the posted bill. The
  supplier name must open the Directory record identified by the bill's
  saved party. The test checks cancellation with unsaved edits and discards
  only its own local changes. Check that the bin removes only its line,
  amounts follow their lines, import details start collapsed and each
  supporting document appears once. Compare the document ID and the
  downloaded bytes with the saved digest.
- For a draft in the only active company with the rule off and permission
  to configure it, run `node tests/erp/finance/browser/automatic-posting-settings.live.mjs`.
  This opens the rule review, cancels and reads back the unchanged version.
- Set `FINANCE_MOVEMENT_UID` to the saved debit. Run
  `node tests/erp/finance/browser/saved-debit.live.mjs` to inspect the proposed
  match, its supplier alias and the explanation of the missing invoice
  reference. Leave it unmatched and reopen it.

Both themes passed at six SDK viewports for bill and debit details and at
phone and desktop widths for settings. Saving a live rule, exercising a
different permission level and settling a debit are outside these checks.
See the [shared connector release checks](../architecture/connector-form-controls.md)
for the separate host and embedded configuration work.
