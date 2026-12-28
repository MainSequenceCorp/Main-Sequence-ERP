# General accounting in Finance

26 December 2026 · Implemented and verified locally with Finance 0013.
28 December 2026 · The owner approved release through the two main branches. See the [release sequence](../../scratch/accounting-plan.md#production-release).

Production API `0999a92` passed workflow `6fdc7247-9b18-42a1-a72f-8b811d7e9281`.
Job `c67dca9f-a743-4e57-9ab1-82d74f0e8b82` reconciled the full module list,
including Finance 0013. API revision `58e1015d-6b51-4d2a-8dc0-b1765bfcd613`
returned the accounting contract, company list, chart, journal and trial
balance through the signed-in SDK. No entries were posted during these
checks. The [site build decision](../architecture/erp-tutorials-adr.md#clean-installation-on-28-december-2026)
records the frontend dependency correction separately.
[Contract checklist](accounting-dependencies.md) · [Localization boundary](future-accounting-localization.md)

## Decision

One Finance workspace represents the company's accounts, journals and statements. Keep invoice, allocation, bank and stock evidence in their current workflows. Finance alone accepts postings. The browser never derives a second balance from the current page of documents. A country package in the ERP would couple every company to release cycles and legal choices it might never use. All jurisdictional behavior stays outside this application.

Before this change the editors displayed fixed posting roles. The [earlier API model](https://github.com/MainSequenceCorp/MainSequenceERPAPI/blob/fc2b2de8f8c4877821eff2fd95546292f636c754/src/erp/finance/metatables/__init__.py#L251-L280) could not distinguish two lines using the same role. The new journal keeps each signed row and assigns it a header, ordinal and account. A saved line identity survives a draft edit only when its terms still match.

## Before and after

```mermaid
flowchart LR
  subgraph Previous
    D[Bill totals] --> R[Fixed expense, tax and payable roles]
    R --> T[Document posting table]
  end
  subgraph Finance
    L[Saved bill lines] --> A[Choose accounts and review supplied tax]
    A --> P[Finance previews journal]
    P --> C{Authorized and current?}
    C -->|No| Q[Review reason and reload]
    C -->|Yes| J[Commit document and journal together]
    J --> G[Ledger and trial balance]
    G --> S[Financial statements]
    S --> J
    J --> D2[Original evidence]
    J --> V[Linked reversal]
  end
```

```mermaid
erDiagram
  COMPANY ||--o{ ACCOUNT : owns
  COMPANY ||--o| SETTINGS : configures
  ACCOUNT o|--o{ ACCOUNT : groups
  COMPANY ||--o{ ENTRY : records
  ENTRY ||--|{ LINE : contains
  ACCOUNT ||--o{ LINE : receives
  ENTRY o|--o| ENTRY : reverses
  DOCUMENT_LINE o|--o{ LINE : explains
  ACCOUNT o|--o{ DOCUMENT_LINE : classifies
  ACCOUNT o|--o{ BANK_ACCOUNT : represents
  PARTY o|--o{ LINE : identifies
```

## Frontend boundary

`src/erp/finance/accounting/model.ts` defines the view contract. `FinanceWorkspace` accepts an optional accounting client. `buildFinanceApplication` exposes the destinations only with a compatible client and read access. Direct access without either fails closed. An older provider retains its document view and actions. No auto-discovery by guessing endpoints. Never import fixture data in the site or switch transport on network errors.

Keep one selected operating company per task. Reset reads and drafts when scope changes. Abort superseded reads. Show loading, denied, unavailable and empty states separately. Keep decimal strings intact, including those beyond safe JavaScript integer precision. Use the account's derived display name and the UID as the selection value. Suppress stale mutations while a change is pending. A rejected or superseded preview cannot authorize posting.

### Read models

Identifiers below are opaque strings. Dates are calendar dates, timestamps are instants and versions are nonnegative integers. All identifiers and amounts are required unless specified. The frontend stores no tables and owns no migrations.

| Projection | Identity and data | Lifecycle |
|---|---|---|
| Account | Company, UID, display name, string code and name, optional description, asset/liability/equity/revenue/expense type, optional parent UID, posting flag, nullable archived timestamp, version | Code unique in company. No cycles. Keep archived references in history. |
| Settings | One per company, version, partial role to account UID map, optional locked-through date | An unset role blocks only operations that require it. Each funding account has its own mapping. |
| Assignment | Source kind, UID and version, stable row ID, description, gross and tax decimal strings, optional account, tax account and tax share | May be incomplete on a draft. Changing terms invalidates affected decisions. No rate or eligibility inference. |
| Journal | Company and currency, UID, reference, description, accounting date, actor label and timestamp, optional source kind, UID and version, optional original and reversal links, operation UID | Preview is temporary. Posted lines are immutable. Corrections link to the original. |
| Journal line | Entry and line IDs, ordinal, account UID and saved label, signed amount, optional party and source line, description | Repeated accounts are allowed. Reverse every line, preserving original attribution. |
| Report | Company, currency, statement kind, date boundaries and snapshot, labelled rows with exact amounts and optional source targets | Query result only. Never combine intervals or recalculate a statement from a paginated subset. |

The producer owns schema evolution, the migration of any development history and the coordinated retirement of fixed postings. See the [journal cutover checks](accounting-dependencies.md#journal-cutover). Reverting the frontend removes the optional client and its navigation. No rollback may erase entries or reactivate a second writer.

## Example and failure semantics

On a saved bill for equipment 4,000 and services 1,000 plus 1,000 approved recoverable tax, a writer assigns two accounts and an authorized tax account. A poster reviews a Finance preview with three debits and a 6,000 supplier credit. Changing the source version, lock date or account availability invalidates the preview. Commit once with the approved version, actor and operation identity. A missing response requires checking the same receipt before any new command. A separate payment of 2,000 leaves 4,000 open. Matching that existing payment to observed evidence adds no expense. Undoing just the allocation restores the outstanding bill. A journal reversal is a separate, dated and reasoned posting.

- Read requires `finance.read`. Draft assignment requires `finance.write`, settings and chart changes require `finance.configure`, and posting and reversal require `finance.post`. The API authorizes every action independently.
- Verify company isolation, code preservation, unavailable references, denial, stale revisions, duplicate clicks, uncertain responses and unbalanced drafts. Follow ledger to journal to source and back. Verify identical behavior across both themes and phone and desktop.
- Retain the public `posting` identifier for saved links. Verify company, currency, account, journal, line, funding, source and reversal connections in both directions.
- Run the local site checks and document verification separately from the owner's transactional, migration and deployed checks. First deployment requires verified local SQLite and the expected source. Platform release remains unapproved.

## Local implementation and integration gate

Work started on Main-Sequence-ERP at `4d10e8b` and MainSequenceERPAPI at `922f588`, both with existing edits. The frontend reached `6b61753` during verification through a separate Banking change. The accounting changes remain local. The Finance module lazy-loads the accounting workspace. In `src/app/App.tsx`, the shared transport reads `GET /api/finance/v1/ready/`. The `FinanceApi` constructor binds [accountingClient](../../src/erp/finance/accounting/client.ts) only when the response grants `finance.read`, includes `finance.accounting@v1` and supplies an opaque session key. An Inventory deep link probes the authorized Finance connection independently. A failed optional probe leaves stock views usable.

| Frontend path and symbol | Local behavior | Handoff |
|---|---|---|
| `src/erp/finance/navigation.tsx` · `buildFinanceApplication`, `financeDestinationId` and `Workspace.tsx` · `FinanceWorkspace` | Navigation under `/finance/accounting/`, permission and availability checks | Bind only after verifying readiness on the selected connection and environment. |
| `accounting/AccountingWorkspace.tsx` · `CompanyView` and `shared.tsx` · `Read`, `ProtectDraft` | Scope, aborting stale reads, navigation warnings and receipt recovery | Session isolation, company authorization and atomic operation receipts. |
| `accounting/Chart.tsx` · `Chart`, `Settings` | Account search, create, edit, archive, restore, default and funding assignments, date protection | Complete scoped configuration, including archived labels. |
| `Editor.tsx`, `EmployeeExpenses.tsx`, `../inventory/Editor.tsx`, `accounting/Review.tsx` · `SourceReview` | Saved record to assignment, tax split, funding, readiness, journal and back. Inventory is read-only here. | Stable source and line identities. Recheck the version and accepted inputs. |
| `accounting/Journals.tsx` · `Journals`, `PostingPreview` | Manual and opening drafts, dated preview, review and linked full reversal | Finance produces and commits the exact journal, validates every source and decides whether reversal is permitted. |
| `accounting/Reports.tsx` · `Reports`, `Results` | Seven reports, dates, optional comparisons, page and account drill-down, journal and evidence links | Finance calculates, labels and authorizes rows and whole-report totals under the same snapshot. |

Paths are relative to `src/erp/finance/` unless qualified. [View types](../../src/erp/finance/accounting/model.ts) and [the transport adapter](../../src/erp/finance/accounting/client.ts) implement the contract in MainSequenceERPAPI `docs/finance/api.md`, section “General accounting”. The server checks authorization independently. The UI checks returned company, currency, record identifiers and operation identity. Previews expire after 15 minutes. A preview saves an approval proof. It makes no financial entry.

### Submission and recovery

```mermaid
sequenceDiagram
  participant U as User
  participant W as Accounting workspace
  participant F as Finance API
  U->>W: Request preview for a saved source or manual draft
  W->>F: Company and reviewed intent
  F-->>W: Exact lines and expiring token
  U->>W: Confirm once
  W->>W: Store opaque operation reference in this tab
  W->>F: Submit token with operation identity
  alt Committed
    F-->>W: Matching receipt and journal reference
    W->>F: Read saved entry
  else Definitive rejection
    F-->>W: Denial or version conflict
    W-->>U: Reload and review
  else Reply lost or unresolved
    W-->>U: Block another submission
    U->>W: Check receipt
    W->>F: Look up same operation
    F-->>W: Committed, rejected or still pending
  end
```

Only the operation reference is kept in session storage. An unresolved command prevents another submission for that company in the same tab, including after reload. A second tab, lost session or competing worker needs server-side duplicate protection. A receipt lookup cannot substitute for authorization or double-entry integrity. If the owner cannot definitively distinguish refusal from an uncertain commit, keep the receipt pending. Never automatically resubmit.

The [relationship map](../../documentation/finance/relationships.mjs) connects Ledger entry to a journal and ledger account. It also shows account groups, settings, funding, source and reversal relationships. The [Finance guide](../../docs/finance/index.md#accounting-workspace) describes the user flow.

### Verification on 26 December 2026

Node 24.22.3 and Chrome on loopback. Used dedicated SQLite runtimes with verified local source IDs. No deployment, commit or push.

| Check | Result |
|---|---|
| `npm test` | 99 passed with loopback access. Used `CHOKIDAR_USEPOLLING=1 CHOKIDAR_INTERVAL=60000` to avoid the host file watcher limit. Includes eight accounting cases and the shared graph tests. |
| `npm run docs:check`, `npm run build` | Passed. TypeScript, Vite and all 90 documentation pages built. The existing site build reports large chunks. The accounting workspace is separately loaded. |
| `command-center-sdk theme audit --path src/erp/finance` | Passed for all five Finance stylesheets. |
| `tests/erp/finance/browser/accounting.browser.mjs` | Passed with a synthetic client. Desktop and phone, Quartz light and Space dark. Includes source editor round trips, unavailable and denied access, conflict, failed reads, duplicate click, missing reply, tab reload, stale scope, preview, reversal and report snapshot checks. Additional failure and routing cases run on desktop light. |
| `tests/application/erp-relationship-map.browser.mjs` | Passed on the built site on desktop and phone, including journal, account, bank, company, currency, saved posting links and the accounting guide. |
| Finance regression fixtures | Bank review recovery, card repayment, intake and merchant alias passed on desktop and phone in both themes. The alias test now reads the existing **Alias status** field and disables unused Vite file watching. |
| Real local service | `MainSequenceERPAPI/tests/erp/finance/run_accounting_browser.py` starts the [Chrome test](../../tests/erp/finance/browser/accounting.live.mjs) against the authenticated Finance API. It verifies account creation, reload, a 120 bill split into 105 cost and 15 tax, source navigation, manual journal, full reversal, phone reports and three stored journal headers. |

The browser integration serves the real ERP entry point, shell and Finance workspace through Vite. Its API proxy targets the shared local `api.erp.local:create_app` process. It verifies the local source and contract before editing. The production build and relationship map were checked separately. For reproduction see the API repository's `engineering/finance/verification.md`. The initial shared local endpoint gave HTTP 503. Verification used private loopback services and disposable fixtures, without changing that shared deployment. Hosted availability remains unverified.
