# General accounting execution plan

26 December 2026 · MainSequenceCorp/Main-Sequence-ERP · local main 4d10e8b with pre-existing edits.

## Outcome

One company-currency journal feeds the general ledger, trial balance, financial statements and aging. Invoices, payments, allocations, bank evidence, expenses and stock keep their business lifecycle. Finance owns the only accounting write. No provider, country rules or additional service is required.

## Execution order and evidence

The five delivery groups are company setup (1–4), document assignments (5–6), journal cutover (7–10), ledger verification (11–12) and financial reporting with final integration checks (13–15). The local integration uses the contract verified on the companion working copy. A hosted rollout requires release approval and compatibility checks on the target connection.

| Step | Owner | Deliverable and exit check |
|---|---|---|
| 1 | MainSequenceERPAPI | Finance ADR, scoped API contracts and cutover from fixed postings. Verify the published version before integration. |
| 2 | MainSequenceERPAPI | Company accounts and settings, account hierarchy, posting and archival rules, Finance migration. Test fresh and upgrade paths. |
| 3 | MainSequenceERPAPI | Versioned account operations and settings reads/writes. Reject cycles, duplicates, cross-company references and stale commands. |
| 4 | Main-Sequence-ERP | Frontend ADR, accounts, editor, parent picker, company mappings and lock date. Exercise access, scope and conflict recovery. |
| 5 | MainSequenceERPAPI | Stable line identity, reviewed assignments and tax amounts, payment funding and bank mapping. Verify edits and missing mappings. |
| 6 | Main-Sequence-ERP | Review assignments on invoices, expenses and payments. Show readiness and prevent ambiguous submissions. |
| 7 | MainSequenceERPAPI | Exact journal, manual entry, preview, locks, authorization, command receipts and full reversal. Reject partial and duplicate effects. |
| 8 | MainSequenceERPAPI | Switch all manual, imported, automatic and settlement writes to one journal. Preserve source evidence and upgrade history. |
| 9 | MainSequenceERPAPI | Clear inventory and purchase receipts with variance, distinguish payment funding, allocations, transfers and matching. |
| 10 | Main-Sequence-ERP | Journals, preview, source links, manual entry, reversal and operational displays, including Inventory. |
| 11 | MainSequenceERPAPI | Opening balances, consistent ledger, trial balance and integrity queries. Verify period cutoffs and exceptions. |
| 12 | Main-Sequence-ERP | Ledger, trial balance, issue investigation and drill-down. |
| 13 | MainSequenceERPAPI | Generic balance sheet, income statement, comparisons and aging at a consistent snapshot. |
| 14 | Main-Sequence-ERP | Financial statements and source navigation, user guides, diagrams and relationship map. |
| 15 | Both owners separately | Local SQLite verification, contract, regression, browser, accessibility, theme, guide, map and build evidence. Record gaps separately. |

## Execution rules

1. Check repository bindings, API publication, available local runtime and open/closed owner issues. Respect the frontend assignment and preserve unrelated edits. Write the frontend ADR before implementation.
2. Coordinate unavailable API operations through owner issues or keep redacted drafts. Continue independent frontend work with isolated synthetic fixtures. A fixture is never a production data source or evidence of provider availability.
3. Use a confirmed local MetaTables SQLite runtime and expected DataSource before mutations. Inspect real records read-only. Keep raw records, financial data, credentials and private identifiers out of reports.
4. Verify the shared site and Finance paths on desktop and phone, both themes, including denial, conflict, failed reads, duplicate submission, recovery and links. Preserve existing behavior without a compatible API.
5. No deployments, pushes, workflow triggers or external releases. Platform approval comes after local verification.

## Future localization guideline

Only a specific jurisdiction requirement justifies a new independently installed connector. Its owner supplies national charts, effective-dated legal interpretations, tax and depreciation calculations, statutory reports, credentials and submissions. Finance owns the accepted accounts, amounts, permissions, dates, source trace, approvals and journal. Require a reviewed proposal with evidence and rule version before an authorized Finance operation. Disabling a connector stops future work and preserves existing books. No jurisdiction registry, connector implementation or speculative provider API belongs in this delivery.

## Execution log

- Plan saved before implementation. The frontend advanced from `4d10e8b` to `6b61753` through an unrelated Banking commit. Pre-existing changes in both working copies were preserved.
- Verified the frontend root and GitHub binding. Reviewed local MainSequenceERPAPI main at `922f588` plus existing changes and GitHub source at `fc2b2de8`. Fixed-role postings are still present. No published general accounting operations were established.
- Wrote the [frontend ADR and diagrams](../engineering/finance/general-accounting-adr.md) before implementation. Saved the [localization sequence](../engineering/finance/future-accounting-localization.md) and [owner issue drafts](../engineering/finance/accounting-dependencies.md). No issue was sent externally.
- Implemented the independent frontend portions of 4, 6, 10, 12 and 14 in [Finance](../src/erp/finance/accounting/). Added gated Finance and Inventory navigation, source review, chart and settings, journal and reversal review, seven report views, a conditional [user guide](../docs/finance/index.md#accounting-workspace) and verified company and currency links in the shared relationship map.
- Completed the frontend checks in 15. All 99 tests, the production build, guide checks, theme audit, the desktop and phone map, and five isolated Finance browser suites passed. See the [verification record](../engineering/finance/general-accounting-adr.md#verification-on-26-december-2026).
- The initial shared readiness check returned 503. The subsequent explicit cross-repository authorization enabled API work and integration. The following steps ran in isolated local SQLite stores with the authenticated SDK user. Existing shared services were left in place.
- **1–3** — Verified MainSequenceERPAPI main `922f588` plus its local edits. Wrote `engineering/finance/adr/0014-general-accounting.md` before implementation. Added the Finance company chart, settings, protected dates, migration 0013 and `finance.accounting@v1` routes. Upgraded 0012 with a posted and voided invoice, preserving six signed lines. Independently installed on a new SQLite source.
- **4–6** — Connected the typed client to authorized Finance readiness. Bound reviewed invoice, expense and payment assignments. Tested unchanged line identities, invalidation of changed terms, funding scope and a partial vendor tax allocation.
- **7–10** — Switched operational, manual, opening, imported, expense and stock posting to the Finance journal. Verified duplicate protection, period locks, full reversals, reconciliation without repeated payment and purchase receipt variance in both event orders. Updated the Inventory movement link.
- **11–14** — Added the journal-backed ledger, trial balance, financial statements, comparison periods, aging and integrity checks. Connected drill-down, navigation, guides and the shared relationship map. Verified direct adjustments appear in open-item reconciliation.
- **15** — Ran all 138 distinct selected local API cases across Finance, Inventory, Manufacturing and Purchasing, 99 frontend tests, production build, guides, theme and relationship checks. Verified the full ERP shell with the shared API in Chrome on desktop and phone, then checked committed entries in storage. See MainSequenceERPAPI `engineering/finance/verification.md` and [the frontend checks](../engineering/finance/general-accounting-adr.md#verification-on-26-december-2026).
- No connector repository required changes. No country logic, hosted deployment, external banking pilot, live debit operation, GitHub publication or release workflow was run.

## Production release

On 28 December 2026 the owner authorized committing and deploying the integrated changes to both main branches. The following steps extend the completed local work above.

1. Recheck the merged repositories, local SQLite migrations, browser, documentation and both Production workflow definitions. These checks passed for the shared accounting flow with API base `2a71ef5` and site base `02e579e`.
2. Push MainSequenceERPAPI main. Confirm the image, migration Job, active API revision, accounting contract and assistant rollout. Hold the site if the API is incompatible.
3. Publish the compatible Main-Sequence-ERP main and identify its single ERP site release. Compare the active site revision with the published commit and verify Finance access through Command Center.
4. Keep hosted smoke tests read-only. Check account selection, journal and reports without creating accounting entries. Record the serving revisions and any remaining access constraints separately from local test evidence.
