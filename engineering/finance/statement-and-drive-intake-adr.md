# ADR · Review a duplicate delivery without interrupting imports

21 December 2026 · Implemented locally and checked with fixtures. Combined
integration pending. This applies the
[connector host boundary](../architecture/connector-subapplications-adr.md).
The [intake plan](statement-and-drive-intake-plan.md) records the source scenarios.

## Decision

**A repeated invoice can change the outcome of that delivery only.** An exact
repeat can point to the existing Finance record. Uncertain evidence opens an
item for review. In both cases the next item can import. No duplicate action
may disconnect an account, revoke consent, change a mapping, disable a
connector, pause a schedule or reset a checkpoint.

An account without a live bank feed is a separate use case. An operator can
provide a statement as another source of booking evidence. The UI never
offers disconnection as a step in uploading a statement or resolving a match.

Use the decision returned by Finance. A browser cache or a mailbox-local
index misses competing users. A digest alone misses a rescan and a shared
amount can describe two real purchases. Keep provider originals and extraction
in the embedded workflow. ERP reads only authorized Finance evidence and
submits an explicit review decision.

## Issue register and implementation order

| Workflow | Authoritative contract | Source integration | Frontend acceptance |
| --- | --- | --- | --- |
| Supplier invoice | [Finance API #26](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/26) | [Two inboxes #14](https://github.com/MainSequenceCorp/GoogleConnector/issues/14) and [Drive #15](https://github.com/MainSequenceCorp/GoogleConnector/issues/15) | [ERP #13](https://github.com/MainSequenceCorp/Main-Sequence-ERP/issues/13) |
| Statement | [Finance API #27](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/27) | [Banking #9](https://github.com/MainSequenceCorp/BankingConnectors/issues/9) | [ERP #14](https://github.com/MainSequenceCorp/Main-Sequence-ERP/issues/14) |

The rows can proceed independently. Each API issue requests published
operations, versions, permissions, fixtures and migration decisions. Each
source owner can verify private extraction and access independently, then
test submission against its published contract. Each owner records its own
ADR before implementation. Verify the contract here before enabling its UI.
Track real source acceptance separately from frontend fixture results.

## Invoice review

In [Editor](../../src/erp/finance/Editor.tsx), keep source history independent
of any Inbox posting decision. Drive admission confers no authority to post.
An authorized reader should be able to check source history on a draft,
a posted bill or [ExpenseDetail](../../src/erp/finance/EmployeeExpenses.tsx).

```mermaid
flowchart TD
    A[Today · Inbox posting decision] --> B[Inbox label on bill]
    C[Proposed · Finance reader opens a record] --> D[Load permitted delivery history]
    D --> E[Show existing target and original status]
    F[Reviewer opens unresolved delivery] --> G{Permitted choice?}
    G -->|Link or keep separate| H[Confirm target or separate identity and reason]
    G -->|Defer| I[Keep item in review]
    G -->|Denied| J[Hide restricted details]
    H --> K{Versioned decision}
    K -->|Saved| E
    K -->|Stale| L[Reload without applying choice]
    K -->|Uncertain| M[Read original operation before retry]
    M -->|Confirmed| E
    M -->|Unknown| N[Keep decision pending]
```

In [FinanceWorkspace](../../src/erp/finance/Workspace.tsx) provide an
authorized review list so an item with no saved target is reachable.
History can contain several deliveries for one bill or expense. Supporting
documents continue to identify the actual files. Never show private mailbox
names, paths, raw evidence, hidden source counts or inaccessible targets
based on another user's receipt.

**Example.** Two inboxes concurrently deliver supplier S invoice A-104 for
EUR 120 to one company. Finance returns two receipts for one bill. A different
scan from Drive awaits review while A-105 continues. A reviewer compares the
permitted references, date, supplier, amount, tax and original status. Linking
the scan adds a third delivery to A-104. Reload the decision, history, target
and original. The original, financial terms, postings and payments remain
unchanged. Keeping a genuinely distinct document requires a reason and a
valid separate identity. Deferral leaves the item unresolved. Cancellation
sends no command. A new Drive-only bill starts as a draft.

## Statement review

Today [BankReconciliation.startReview and commit](../../src/erp/finance/BankReconciliation.tsx)
use submitted evidence and saved movements. Extend the existing review
surface with masked account, origin, permitted evidence reference and
decision reason. Preserve the standard manual settlement path.

```mermaid
flowchart TD
    A[Today · Live booking] --> B[Finance movement review]
    C[Proposed · Reviewed statement row] --> B
    B --> D{Finance outcome}
    D -->|Known movement| E[Show saved movement]
    D -->|Ambiguous| F[Reviewer links or confirms separate occurrence]
    D -->|New| G[Confirm evidence only]
    D -->|Denied or stale| H[Leave records unchanged]
    F --> I[Check result by request ID]
    G --> I
    I -->|Confirmed| E
    I -->|Unknown| J[Keep row pending and retry lookup]
    E --> K[Separate authorized settlement review]
```

**Example.** A card with EUR 100 owing has two EUR 30 purchases, a EUR 10
refund and a EUR 40 repayment. Confirm EUR 110 owing in the source review.
Keep both purchases. If a later bank sync supplies one overlapping booking,
show the candidate and supporting evidence. Confirming the same occurrence
links evidence to the selected movement. Keeping a second occurrence requires
a reason. Reopen the account and check the saved movement IDs. Preserve
payments and allocations. A repayment cannot become a second purchase.

## Contract and recovery

The following existing Finance v1 paths are client observations under
`/api/finance/v1/`. The new operations are documented below in the
[contract handoff](#21-december-2026--contract-preview-for-isolated-frontend-checks).
Do not synthesize routes or reuse a posting permission as
authority to inspect a private delivery.

| Actor and operation | Frontend rule |
| --- | --- |
| Bill reader · existing `GET invoices/{uid}/posting-decision/` | Validate bill, company, supplier, source and version. Keep the existing Inbox fallback for older services. |
| Finance reader · requested history and unresolved reviews in API #26 | Require a scoped, paginated projection with opaque delivery ID, permitted source label, status, optional target kind and ID, evidence status and allowed actions. Discard responses after a company or record change. |
| Finance reviewer · requested resolution and operation lookup in API #26 | Send chosen action, review ID and version, target and version when applicable, required separate reason and request ID. Recheck server authority. Withhold another command while outcome is unknown. |
| Bank reviewer · existing `POST intake/resolve/` or `POST bank-movements/{uid}/reconciliation/reviews/` | Confirm #27 supports this source and account. Require a returned review and permitted candidates. Do not fabricate a grant or mapping. |
| Bank editor · existing `POST intake/commit/` or `POST bank-movements/{uid}/reconciliation/` | Use `link_duplicate` with the selected movement or `record_evidence` with the separate reason when required. Send the expected mapping or movement version. Recover by `GET intake/operations/{request_uid}/` where supported. |

On denial clear stale details. On version conflict reload and require a new
choice. For a lost response look up the original operation and reload the
target before allowing retry. Never create a new request ID for an uncertain
write. Reopening a pending item must recover from server state. No background
write on opening a screen. No direct model calls in either ERP flow.

## Verification and release

- Race the two inboxes and replay in both source orders. Check one bill, three
  permitted deliveries after review and a single confirmed original. Test
  cross-company isolation, different invoices with equal amounts, ambiguous
  buyers, restricted readers and an employee expense.
- Compare connected account IDs, grant and mapping state and enabled schedules
  before and after each duplicate. Verify subsequent items import and normal
  checkpoints advance. Repeat with the conflict still open.
- Replay a partial statement and later feed. Test two distinct equal charges,
  wrong account, cancellation, stale mapping, double click and a lost response.
  Verify movement, payment and allocation IDs after reload.
- Check both flows on phone and desktop in both themes. Verify the Finance
  guides and [relationship map](../../documentation/finance/relationships.mjs)
  in both directions once the business contract is published. Preserve
  existing statement-to-movement and original-to-document links.
- This ADR introduces no model, persisted frontend data or migration. Disable
  each new view independently if its capability is unavailable. Preserve
  existing review paths and all accepted records. Follow the [local verification
  and deployment gates](../architecture/erp-expansion-plan.md#local-first-verification-and-platform-approval).

**Record on 21 December 2026.** Inspected frontend `main` at `8e995ac`
with local Finance and guide changes. Verified seven open issues, their
main-branch bindings, bodies and observed heads.

### 21 December 2026 · Independent recovery work for ERP #14

The configured ERP OpenAPI 0.1.0 at port 38640 advertised the existing
commit commands, duplicate target, separate reason and operation lookup
with optional binding. Its success response schemas were unspecified.
The host reported active, ready local SQLite and the expected DataSource.

`BankReconciliation.commit` now retains the request ID, optional binding and
expected duplicate target in memory for each uncertain row. A submitted
row uses binding and reference, a saved row uses movement ID. `checkReview`
reads the same operation. `finishReview` rejects a different duplicate
target and refreshes the list on success. A pending row exposes only a
result check and close action within the review. Other rows remain usable.
No new storage or relationship is introduced. Recovery after a full page
reload or a changed source reference still needs authoritative server state.

[Browser fixture](../../tests/erp/finance/browser/bank-review-recovery.browser.mjs)
passed on desktop and phone in both themes. A lost write reply, unavailable
lookup, wrong movement and eventual success produced one write and three
lookups. The second equal purchase stayed reviewable. The TypeScript check,
Finance invoice status tests, documentation validation and root build passed.
This exercise used synthetic responses. The next sections cover the new
contracts and the remaining integration checks.

### 21 December 2026 · Contract preview for isolated frontend checks

The [document preview](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/26#issuecomment-7909578770)
and [statement preview](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/27#issuecomment-7909581176)
allow synthetic checks before the services are available. These previews
supersede the routing assumptions above for the two new lists. Continue
using the existing operations for legacy bank reviews.

Under Finance v1, a reader requests `GET document-deliveries/` by target
kind and ID for history or by `review=true` for the queue. A bank reader
uses `GET intake/statements/` scoped to the selected account. Both results
provide a contract name, page and permitted rows. Match scope, receipt and
version before rendering. Always prefer server-provided record labels.
Withhold ambiguous choices. Keep account and target changes from displaying
old data. A display of past deliveries never grants posting authority.

Use the corresponding collection's `POST {receipt_uid}/decision/` only on
an explicit writer action. Require the reason, expected receipt version
and, for links, the target version. A separate document needs a distinct
reference. Check lost replies using `GET document-deliveries/operations/{request_uid}/`
or `GET intake/operations/{request_uid}/` respectively. Validate the returned
receipt and reload the scoped list. Recheck the movement list after a
statement decision. No provider call, account change, payment command,
new frontend persistence or schema migration belongs in this flow.

### 21 December 2026 · Frontend implementation and evidence

Local working tree on `main` based on `8e995ac`. These paths implement
the [document discovery](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/26#issuecomment-7909607452)
and [statement discovery](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/27#issuecomment-7909610405)
contracts. The [API document tests](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/26#issuecomment-7909719183)
and [statement tests](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/27#issuecomment-7909815795)
are owner evidence. No live integration is inferred from them.

- [App](../../src/app/App.tsx) passes the Finance readiness response's
  optional `contracts` array to `FinanceApi`. Only the exact strings
  `finance.document-admission@v1` and `finance.statement-intake@v1` enable
  their respective views. Neither enables the other. The existing loopback
  Finance service returned HTTP 200 without either contract. No connector
  installation, live account, posting policy or launch configuration changed.
- [FinanceWorkspace](../../src/erp/finance/Workspace.tsx) exposes the invoice
  queue at `/finance/document-reviews` from Invoices and bills. `Editor` and
  `ExpenseDetail` show read-only history scoped to the saved company and target.
  `BankReconciliation` requests statement entries for the selected account,
  optionally limited to a focused movement.
- [IntakeReviews](../../src/erp/finance/IntakeReviews.tsx) and
  [intake.ts](../../src/erp/finance/intake.ts) consume the linked receipt
  projections. A list has zero or more versioned receipts. A receipt can
  await review without a target. Several may refer to one bill, expense or
  movement. No new persisted model. In-memory recovery keys are scoped to
  the Finance client and receipt ID. Retain the request ID, receipt version,
  action and selected target while the outcome is uncertain. After a reload
  the server's receipt state is authoritative. Reopening an unresolved
  operation by ID across a browser restart remains unverified.
- Compare a [document decision](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/26#issuecomment-7909868328)
  to the requested target and next receipt version. Read back the saved
  invoice or expense and check the company, ID and target version before
  exposing its link. For a [statement decision](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/27#issuecomment-7909870747),
  check the page, occurrence, date, exact amount, currency, movement ID
  and version before refreshing the account. A mismatch keeps recovery open.
- The [map](../../documentation/finance/relationships.mjs) adds invoice
  delivery and statement entry, including their optional links and the
  company or account scope. Existing file and payment relationships remain.
  Guides cover review and recovery only when those controls are available.

**Verified locally.** All 80 frontend unit tests passed under Node 24,
including [decision and scope checks](../../tests/application/finance-intake.test.ts).
Documentation validation, the root production build and the built relationship
map browser test passed. The connector catalog regression verified independent
settlement on desktop and phone. The [intake fixture](../../tests/erp/finance/browser/intake.browser.mjs)
and earlier recovery fixture passed in Chrome on desktop and phone with
both themes. They exercise a legacy service, reader restrictions, cancellation,
lost replies, two identical charges, stale decisions, wrong company and
request recovery. Browser checks use synthetic HTTP responses. The complete
connector-to-Finance path, authorized provider checks and release are pending.

### Combined acceptance on a compatible local stack

1. Verify the serving API and both connector manifests before using synthetic
   inputs. Confirm the two contract strings on Finance readiness. The host's
   [local registration](../../scripts/erp/crm/local-connectors.mjs) seeds
   workflows only for a new installation. A restart cannot upgrade an
   existing installation. Preserve existing settings, bindings and grants.
2. Verify the separately approved [Drive binding](https://github.com/MainSequenceCorp/GoogleConnector/issues/15#issuecomment-7909915993)
   and [mail admission setting](https://github.com/MainSequenceCorp/GoogleConnector/issues/14#issuecomment-7909907570).
   A Gmail installation alone cannot authorize Drive. Verify that a Drive-only
   user can choose an authorized [operating company](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/26#issuecomment-7910051660)
   without mailbox access. Compare both arrival
   orders of A-104, verify the next A-105 and confirm exactly one A-104 target.
   Check receipt count and original digest through authorized reads.
3. Use a Finance-approved test card without bank credentials. Recheck the
   [approved mapping](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/27#issuecomment-7910015579)
   by its original upload source, including a card beyond the first page of
   options. Confirm the
   four-row example and a repeated statement. Check the subsequent booking
   feed in both orders. Verify the scoped statement history and movement
   IDs against the [API owner example](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/27#issuecomment-7909815795).
   Keep the existing live account, posted balance and allocation history intact.
4. Record the serving revisions and readback results on [ERP #13](https://github.com/MainSequenceCorp/Main-Sequence-ERP/issues/13#issuecomment-7909820208)
   and [ERP #14](https://github.com/MainSequenceCorp/Main-Sequence-ERP/issues/14#issuecomment-7909823175).
   Keep simulated and live evidence separate. A fixture result cannot close
   an outstanding provider check.

### Local main verification · 21 December 2026

The ERP frontend implementation is `9325dea` on top of `4fe9729`. Its Git
tree matches the isolated build (`380469bba2083630de374cdad6da73bb65385d09`).
The broader 80-test run above included other pending work. For this commit
alone, all 61 tests passed under Node 24, as did `npm run docs:check`,
`npm run build` and the built relationship map test on desktop and phone.
Both intake and bank recovery fixtures passed at both sizes in both themes.
The scoped history checks accepted the API owners’ serialized invoice link
and statement purchase examples. The recovered document link matched the
expected target and version.

Read-only integration against the API owner's temporary local SQLite
service at `f527291` passed. Chrome loaded the committed Finance client
and review components on desktop and phone. The client verified both
readiness contracts, then rendered the [one changed Drive scan and two
receipts for a single bill](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/26#issuecomment-7910742637).
The Inbox and Drive histories withheld private digests. The same check showed
[five statement entries including a held overlap](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/27#issuecomment-7910745749).
The read-only view offered no link action. The first harness run moved on
before the responses finished. Waiting for all receipt headings resolved
that test timing error. No writes or provider calls were made in this check.

The owners reported the following local results for the linked issues.

| Owner and local revision | Verification | Outstanding |
| --- | --- | --- |
| [Finance API #26](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/26) and [#27](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/27), `f527291` | Fresh SQLite passed 47 cases and five printed amount checks. Ten typed operations, Ruff and strict docs passed. The earlier SQLite timeout did not recur. | Verify writes from the paired connectors and read back originals, decisions and accounting effects. |
| [Google #14](https://github.com/MainSequenceCorp/GoogleConnector/issues/14) and [#15](https://github.com/MainSequenceCorp/GoogleConnector/issues/15), `89f4018` | The isolated tree passed 108 tests on revision 0007, the production build and 12 browser checks. Both mailbox scenarios passed. The broader working tree passed 148 tests on revision 0009 after the lock was resolved. | Verify provider consent, OCR and the approved extraction model on authorized inputs. |
| [Banking #9](https://github.com/MainSequenceCorp/BankingConnectors/issues/9#issuecomment-7910080807), `b1c7dab` | The isolated tree passed 64 tests, the Node 24 build and two browser suites. This includes new-card approval, encrypted evidence, correction and receipt recovery. | The mixed working tree retained 16 failures and 7 errors in unrelated vendor and late-bill cases reproduced without the statement migrations. Verify the paired service and approved model. |

Keep all seven issues open for their owners pending combined acceptance.
No production installation, provider authorization or rollout was performed.
