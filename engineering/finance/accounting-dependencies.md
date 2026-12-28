# General accounting · contract checklist

26 December 2026 · The original handoff drafts below became local acceptance criteria once both working copies were authorized. No issue or release was published. See [the integrated ADR](general-accounting-adr.md) for evidence.

MainSequenceERPAPI at `922f588` plus local work supplies Finance 0013 and `finance.accounting@v1`. Its contract is documented in `docs/finance/api.md`. The client in Main-Sequence-ERP at `4d10e8b` plus local work reads the complete company chart in configuration, sends all writes through one command route and uses one report query route. The initial [fixed-role projection](https://github.com/MainSequenceCorp/MainSequenceERPAPI/blob/fc2b2de8f8c4877821eff2fd95546292f636c754/src/erp/finance/service.py#L358-L393) remains relevant for older connections.

## Company accounting configuration

**Problem and reproduction.** In a company with Finance active, compare the account and settings operations required by the [frontend decision](general-accounting-adr.md) with the existing Finance v1 discovery. The current model cannot select two different expense accounts. A finance manager needs a company chart and default mappings.

**Requested interface.** Publish versioned, permission-scoped account collection, detail, create, update, archive and restore operations, and settings read and replacement. Include human display names, complete historical labels, hierarchy, posting eligibility, defaults, funding accounts and date protection. Declare supported capabilities in readiness. Publish company and version guards and how to recover a command by operation ID.

**Acceptance.** Preserve leading zeroes, deny duplicate codes, cycles, archived parents, stale revisions and cross-company IDs. Test configuration with Inventory inactive. A denied or repeated request must leave one verifiable result. Frontend verifies the chart, pickers, permission states and reload.

## Document assignments

**Problem and reproduction.** Save a two-line vendor draft and edit one description. The current [draft replacement](https://github.com/MainSequenceCorp/MainSequenceERPAPI/blob/fc2b2de8f8c4877821eff2fd95546292f636c754/src/erp/finance/service.py#L325-L351) can replace line identities. Account decisions must never migrate to a different line.

**Requested interface.** Supply scoped, versioned assignment reads and guarded writes for saved invoice lines, expenses, payments and bank accounts. Return exact gross and tax facts, the approved split, selected funding account, human labels and explicit readiness reasons. Authorize the draft separately from posting. Keep current source and allocation contracts compatible.

**Acceptance.** Preserve valid assignments on unrelated edits. Invalidate changed terms and deleted lines. Verify a mixed asset and service bill, a reviewed partial tax amount and an employee outlay. No silent auto-post on unknown classification. Frontend verifies read-back and blocked reasons.

## Journal cutover

**Problem and reproduction.** Compare a mixed bill, a card repayment and a previously valued receipt with current fixed-role posting. The model cannot express arbitrary repeated roles. Current local employee reversals expect two lines.

**Requested interface.** One journal write service, authorized preview, manual entries, full linked reversal, dated lines, source links, operation receipts and paged reads. Migrate the existing Finance provider without rewriting applied history. Switch manual and imported documents, settlement, Inventory and Manufacturing handoffs together. Preserve the Inventory read contract through a published projection. Keep transfer matching separate from authorization to post.

**Acceptance.** Check company, permissions, source and configuration versions, protected dates and exact balance at commit. A failed operation commits nothing. A retry or competing request has one financial effect. Exercise unallocated and matched payments, receipts posted in either order, variance, returns, zero cost and complete expense reversal. Test both a fresh source and an upgrade. Frontend verifies preview, drill-down, recovery and reversal history.

## Reports

**Problem and reproduction.** Existing document pages expose individual postings. Aggregating one page cannot establish an opening balance, period result or historical aging.

**Requested interface.** Company and date-scoped ledger, trial balance, integrity findings, balance sheet, income statement, comparisons and both aging reports. Supply consistent snapshot identities, currency, exact signed amounts, totals over all pages and authorized links. Include opening balances, reversals and allocation dates. Distinguish incomplete and denied reports.

**Acceptance.** Follow a report to ledger to journal to source. Verify opening plus movements equals closing, trial balance nets to zero, current result enters equity once and aging agrees at the cutoff. Frontend verifies paging, empty conditions and stale or failed reads.

## Frontend acceptance

**Problem.** Users need safe access to the four outcomes above inside the single ERP site. Existing users must keep current Finance behavior until supported.

**Ownership.** Main-Sequence-ERP owns the optional accounting workspace, source panels, navigation, browser tests, guide, relationship map and [ADR](general-accounting-adr.md). Verify access denial, read-back after reload, stale writes and mobile behavior locally. For release, check contract availability on the target connection before enabling the workspace. Keep existing document actions on older providers.
