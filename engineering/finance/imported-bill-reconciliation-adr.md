# ADR · Present imported bills, posting and reconciliation separately

13 December 2026 · Accepted for the ERP presentation in issues #5 and #7.
Finance owns policy and settlement decisions. Implementing the presentation
does not opt any company or bank account into automation.

The companion [automatic reconciliation rules ADR](automatic-reconciliation-rules-adr.md)
describes the six unresolved checks in the November case and the proposed
conditions for unattended settlement.

### 14 December 2026 · Separate invoice review from automatic posting settings

Accepted for the local frontend. The previous presentation put an import
result, two verification results and controls for future imports in one card.
Operators could mistake rule setup for a required step on the current draft.

- An invoice shows its accounting status, payment confirmation and supplier as labelled
  read-only fields with contextual help.
  The manual action records this document in the accounts after confirmation.
  It does not configure future imports or record a payment.
- Finance → Settings → Automatic posting owns company and Inbox policy
  configuration. Use the existing company and party reference projections,
  the company's currency, and the authorized operator returned by Finance.
  Read the current rule before editing it. Show the complete proposed scope
  before a versioned update. Changing the rule leaves existing bills alone.
- The original design hid the preview when the current rule was off.
  The amendment below allows a preview without enabling that rule.
  Keep actionable conflicts and reasons for blocked automatic posting visible.

The existing API operations, permissions, entities and accounting transitions
are unchanged. No migration or relationship map change is needed. Verify
manual drafts, posted bills, denied access, stale policy handling and that
reviewing or cancelling a proposal cannot write a rule or post a bill.

### 14 December 2026 · Separate supporting documents from import information

The previous layout repeated the list of documents beside the import source.
That implied every document came from the email, even one added in Finance
after import. This decision supersedes that presentation.

- Email attachments belong to the message. Finance presents the invoice
  file and any other supporting documents once under **Supporting documents**.
  Show document name, format and permitted actions on bills and employee
  expenses. Keep the existing map IDs and relationships.
- Use the invoice's versioned documents collection. Each action targets a
  document UID within that invoice, even if names repeat. Suppress stale rows.
- Put the validated import source under collapsed **Import information**.
  The current projection has no message link. Keep posting conflicts, errors
  and permitted posting actions visible next to the bill summary.
- Use **Net**, **Tax** and **Total** for line amounts. Net is the amount
  before tax. Preserve a printed amount and its tax basis on imported lines.
  Unit-price lines have separate quantity, price and discount inputs.
  Keep each line's amounts with that line when another line is removed.
  Only Finance calculates amounts. Withhold outdated figures until save.

### 14 December 2026 · Separate accounting, collection and payment on all invoices

Accepted for the frontend. The former view called zero allocations
“Unpaid” and hid rechecks when automatic posting was off. A supplier can
collect a charge before Finance has the payment. These are separate facts
for both customer invoices and vendor bills.

- **Accounting status** comes from the saved state. Posting creates ledger
  entries. It never proves that money changed hands.
- **Collection method** describes how the supplier expects to collect the
  amount. Use an explicit Finance value only. Older Finance v1 builds omit
  this fact from both invoice reads. Show **Not recorded** until supplied.
  Never infer it from due dates, the supplier, a matching debit, a posting
  rule or a PDF parsed in the browser. The import owner extracts the fact
  and Finance owns the persisted value and provenance.
- **Payment confirmation** follows the amount applied by Finance. A posted
  invoice with active allocations covering a positive total is paid. A
  smaller positive allocation confirms a partial payment. Missing,
  inconsistent or zero evidence means **Payment unconfirmed**. Void records
  show **Not applicable**. Use exact decimal amounts across list and detail.
  Reversals reduce the applied amount. Keep the API's allocation and
  settlement semantics unchanged.

The invoice list uses the existing discovered status column. The detail
page shows the same three facts with field help. The relationship map
describes the collection method and payment confirmation separately.

### 15 December 2026 · Preserve a collection instruction on an existing invoice

The read-only presentation above remains in force. A saved PDF may already
contain a collection instruction even when Finance has no structured method.
The [owner issues and acceptance checks](collection-method-dependencies.md)
track the handoff for [frontend #12](https://github.com/MainSequenceCorp/Main-Sequence-ERP/issues/12).
The frontend consumes only the method on the
Finance invoice. It never submits a second invoice to recover a missing fact.

### 21 December 2026 · Compare a fresh extraction with a completed import

**Decision for the ERP presentation.** An ordinary retry returns the saved
receipt. A deliberate request to read the original again produces a comparison
against the same record. The comparison has no authority to edit a bill or
expense. The proposed action belongs in the approved embedded import results.
The [owner issue](https://github.com/MainSequenceCorp/GoogleConnector/issues/13) describes the
missing capability. The Finance review path already exists.

**Orange fill** marks a direct model call. **Red outline** marks a step
missing from the completed-import workflow. A step can have both markings.
The route from a saved bill to Finance review works independently of extraction.

```mermaid
flowchart TD
    A[New vendor bill] --> B[AI extracts invoice facts and cites collection terms]
    B --> C{Explicit and consistent instruction?}
    C -->|Yes| G[Save the new bill with its method and evidence]
    C -->|No| U[Save the new bill with no method]
    G --> H[Display saved method or Not recorded]
    U --> H

    D[Completed import] --> E{Operator action}
    E -->|Ordinary replay| F[Return existing receipt]
    E -->|Run extraction again| V[Check access and group duplicate deliveries]
    E -->|Retry same request| AA[Recover the existing run and its results]
    AA -->|Uncertain| AB[Wait for a known outcome]
    AA -->|Complete| O
    V --> W{Same company, record and verified original?}
    W -->|No| X[Report this item and continue with the rest]
    W -->|Yes| M[AI extracts fresh facts from the verified original]
    M --> N{Citations valid and record still current?}
    N -->|No or failed| X
    N -->|Yes| O[Show differences or no change on the existing bill or expense]
    O --> T[Keep the saved record and original intact]
    F --> T
    X --> T

    P[User opens a saved vendor bill] --> Q{Method missing and no earlier decision?}
    Q -->|No| H
    Q -->|Yes| R[Finance checks the saved PDF]
    R --> S{Ready and confirmed by an authorized user?}
    S -->|No| H
    S -->|Yes| Y{Same bill and method versions?}
    Y -->|No| Z[Reload and preserve the current decision]
    Y -->|Yes| L[Save only the method and its evidence]
    Z --> H
    L --> H
    classDef ai fill:#FF9500
    classDef missing stroke:#FF0000,stroke-width:4px
    class B,M ai
    class V,M,N,O,AA missing
```

**Identity and recovery.** Keep one result per destination kind, record and
confirmed original within the authorized company and mailbox. A second
delivery of the same original shares that result. Two bills in one message
remain independent. Recheck access, the original digest and record version
before comparing. Report a replaced file, stale record, denied access or
uncited answer on that item only. Do not select another attachment, reopen
the receipt, change the employee or supplier, or submit a new import.

An intentional run has a new identity. A double click, worker retry or lost
response must recover the same per-document request and result. Resolve an
uncertain outcome before dispatching again. Keep the approved model,
credential and environment fixed for the run. The operator can inspect
differences and follow the existing record link. Removing the action leaves
ordinary replay and Finance review available. This changes no ERP model,
relationship, migration or posting rule.

**Finance contract.** [CollectionReview.submit](../../src/erp/finance/CollectionReview.tsx)
uses [collectionPreview and proposedCollection](../../src/erp/finance/invoice-status.ts).
For a draft or posted vendor bill, a signed-in Finance reader with write
permission requests `PUT /api/finance/v1/invoices/{uid}/collection-method/`
with `action=backfill`, company, request ID, bill and method versions and
`execute=false`. Finance derives its proposal from the saved PDF. A separate
confirmation repeats that identity and both versions with `execute=true`.
No model value is sent. A collection instruction does not authorize posting
or prove payment. Employee expenses never enter this bill action.

**Acceptance.** For five deliveries of three originals, ordinary replay must
return the same receipts. A requested fresh run must show three independently
verified extraction responses. Check a failed item alongside two successful
ones, a concurrent retry, a later intentional run and an operator correction.
Compare record counts, original digests, financial terms, postings, allocations
and the mailbox checkpoint before and after. See the [live evidence and
remaining checks](collection-method-dependencies.md#november-originals-and-fresh-extraction).

The existing invoice list and detail reads use the caller's Finance viewing
permissions. Both must return the same optional `collection_method`. During
rollout, absent, null and unsupported values display **Not recorded**.
The same fallback applies after a rollback. A successful replay must retain
the company, invoice identity, document history, terms, posting and payment
records. A version conflict or an operator correction must never be replaced
by an older extraction. Reload the invoice to verify the authoritative result.
The relationship map already connects both document kinds to the optional
method and connects payment confirmation separately to allocations.

Under the [Finance contract](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/24#issuecomment-7731685750),
hide the review action when a saved PDF is unavailable, the receiver lacks
the operation or a prior decision exists. Cancellation leaves everything
unchanged. After an uncertain response reload the bill before another review.
The [15 December verification](collection-method-dependencies.md#live-local-verification-on-15-december-2026)
covered an existing draft. A first delivery with a method is a separate check.

### 14 December 2026 · Run posting checks on demand

This supersedes the enabled-only preview restriction in the earlier design.
The current local Finance API accepts a versioned preview with the rule off,
including policy version zero. It returned a manual decision and preserved
the draft, posting history and allocations. A permitted manual post remains
available independently of an automatic rule.

```mermaid
flowchart TD
    A[Saved draft] --> B[Post manually]
    B --> C{Confirm this document?}
    C -->|Yes| D[Finance checks permission and version and posts once]
    C -->|Cancel| E[Keep draft]
    A --> F[Recheck posting for this import]
    F --> G{Current rule enabled and preview eligible?}
    G -->|No| H[Show reason and keep manual posting available]
    G -->|Yes| I{Confirm posting under this rule?}
    I -->|Yes| J[Finance checks bill and policy versions and posts once]
    I -->|Cancel| E
    D --> K[Payment confirmation still depends on allocations]
    J --> K
```

Only a permitted draft with matching company, source, bill and rule
versions and a positive recheck capability can request the preview.
An off rule never authorizes execution. Only the operator's separate
confirmation may invoke the manual post or execute an eligible preview.
Prevent overlapping submissions. On version conflicts or uncertain writes,
require a reload. No rule change, reimport, payment or migration is involved.

### Presentation rules

On an imported vendor bill, load the decision for the saved version. Read
the current policy when a recheck is available. In settings, an authorized
operator can review and confirm a policy
for this supplier, currency, operator, date range, tax rates and maximum.
A recheck of an existing draft first requests a preview and requires a
separate explicit confirmation to post. Reject stale versions and reload
after an uncertain write. Never post as a side effect of viewing a bill.
Use Finance's `continuation_reason` to distinguish a draft requiring an
explicit recheck from an import awaiting previously authorized processing.
Only Finance can continue the latter when new evidence arrives.

### 14 December 2026 · Link the supplier saved on the bill

The Supplier field uses the saved bill's party reference. Its name opens
that record in Business Directory, including when the import source still
has a provisional assignment. Only a missing reference means no supplier
is assigned. A missing display name must never expose an identifier.

The earlier instruction to show every import assignment on the bill is
superseded. Keep source-specific verification in Business Directory.
On the bill, show a genuine conflict or explain a blocked automatic posting
when Finance returns that reason. A saved supplier link grants no authority
to post a bill, approve an invoice issuer or match a bank merchant.
This changes presentation only. The existing supplier relationship and
accounting rules are unchanged.

On a saved debit, fetch the decision on demand from Finance. Keep the
returned identity, candidate, payment and schedule in the scope of that
movement version. A missing decision service leaves the manual workflow
available. A stale response cannot enable a financial action.

### 13 December 2026 · Recurring rules and evidence

Accepted for the presentation in [ERP frontend #8](https://github.com/MainSequenceCorp/Main-Sequence-ERP/issues/8).
Account enrollment schedules checks, the posting policy controls ledger entries
and a recurring rule governs matching without a trusted payment reference.
Show the company, masked account, observed merchant, supplier, related bills
and evidence together. The [six rules](automatic-reconciliation-rules-adr.md)
define the conditions for automatic processing.

Read the rule at `GET /api/finance/v1/recurring-settlement-policy/` by account
and observed party. Cross-check company, assignment, account and versions
against the movement decision. Provisional merchants can see outstanding
requirements. A shared placeholder cannot configure a rule.

Only permitted operators may confirm a versioned `RecurringRule` PUT.
Show the supplier, evidence type, days, source and scope before opt-in.
Enabling requires a verified assignment. Offer independent source evidence
only on services supporting it. Disabling affects future checks in that
scope and preserves prior payments.

Separately, `PUT /api/finance/v1/bank-movements/{movement_uid}/settlement-evidence/`
accepts a movement-specific `EvidenceApproval` or exclusion. Require matching
references from independent sources and a posted bill within scope. Never
prefill one reference from the other or save raw values in logs or browser
storage. Model suggestions confer no authority.
An exclusion remains effective until an authorized operator explicitly
supersedes it with valid evidence for that movement and bill. An incoming
source observation or a rule change cannot lift the hold.

Use expected versions and a request identity for each confirmed change.
After a conflict or uncertain result require a fresh read before retrying.
Read back payment allocations and bill balances to verify settlement.
The relationship map adds recurring rules scoped to a bank account and
supplier assignment, and payment evidence linking the booking and bill.
No frontend migration is required. Older services retain manual settlement.
Withdraw the controls independently of stored rules.

### 13 December 2026 · A proposed payment needs its own confirmation

**Accepted for local presentation in [ERP frontend #10](https://github.com/MainSequenceCorp/Main-Sequence-ERP/issues/10).**
Use the [confirmed alias](../base/merchant-supplier-adr.md#confirm-a-merchant-alias-once)
from [ERP frontend #9](https://github.com/MainSequenceCorp/Main-Sequence-ERP/issues/9).
The [worked example](automatic-reconciliation-rules-adr.md#manual-confirmation-of-the-5725-match)
follows a 2 November debit back to a bill dated 31 October.

Today **Reconcile vendor payment** opens an editor where the operator
selects a payment and enters allocations. For an eligible debit,
**Why unmatched?** shows the next decision without asking for the same
supplier or amount again.

1. For a provisional merchant, offer an authorized alias review. Return to
   the same debit and reload its assignment and the invoice supplier. An
   approved merchant alias cannot verify the invoice issuer by itself.
2. For a related manual draft, show **Posting required** and open the
   existing bill review. Do not combine posting with alias approval or
   payment confirmation. Recheck the movement after the bill is posted.
3. For a unique manual proposal, show the company, masked account,
   observed merchant, verified supplier, dates, invoice reference, currency,
   full outstanding balance and proposed allocation together. Explain why
   automated proof is missing. **Confirm match** authorizes just this
   payment. **Leave unmatched** has no financial effect. Keep the existing
   editor for cases needing a different choice.
4. Discard a stale proposal and show the latest decision. If the result
   is uncertain, recover the original operation before retry. Read the
   movement, payment, allocation and bill balance before reporting success.

A proposal describes at most one booking and one posted bill on the
current Finance decision. It expires on any relevant change. The server
owns candidate selection across all pages. The frontend must never guess
uniqueness from the visible list. A related draft, unresolved supplier,
split, hold, competing bill or payment and conflicting reference must
never expose the proposed one-step confirmation.

**Verified on local ERP 0.1.0, 446 paths · 13 December 2026.** [ERP API #22](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/22)
publishes the reusable decision. [Banking #7](https://github.com/MainSequenceCorp/BankingConnectors/issues/7)
reconsiders affected open bookings in either arrival order.
[ERP API #23](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/23)
defines the proposal and guarded confirmation. Read
`GET /api/finance/v1/bank-movements/{movement_uid}/settlement-decision/`.
For a draft, link the bill identified by Finance and its version. Only a
`proposed` result with `can_confirm`, posting permission and current
scope can enable **Confirm match**. Bind the fingerprint, alias and version
when present, movement version, supplier, payment choice, invoice version
and full allocation to `ManualSettlement` on
`POST /api/finance/v1/bank-movements/{movement_uid}/reconciliation/vendor-settlement/`.
Use one request identity for recovery and explicit retries. A stale
result discards the proposal. The existing editor remains available on
older services. Disable the new controls on rollback and
retain prior approvals, payments and audit history.

**13 December 2026 · Returning to a saved debit.** A link to
`/finance/bank-reconciliation?movement_uid=<uuid>` opens the authorized
settlement decision and locates that booking in its account's saved pages.
The URL selects a record only. Re-read the scoped decision and current
movement on refresh and after returning from the separate bill review.
If the record is inaccessible or stale, show a reload action. Never
substitute another movement. Only a fresh server proposal can enable
the versioned manual command. An uncertain reply requires a read of
`GET /api/finance/v1/intake/operations/{request_uid}/` before retry.

The relationship map shows both directions. The
supplier assignment resolves a merchant in scope. A settlement decision
can propose an allocation. Only a confirmed active allocation reduces the
outstanding balance. No new frontend persistence is proposed.

## Why the distinction matters

The [November verification](../architecture/connector-compatibility.md#results-on-the-live-local-services)
found two draft bills from four deliveries. Originals and printed amounts
were confirmed. Both records reported manual posting. A booked debit had
the same amount as one bill, a different supplier identity and no trusted
reference. The other bill had no equal debit. Enabling reconciliation did
not post either bill.

**Current outcome.** A verified delivery can complete with a draft. An
authorized person can post that draft. A saved bank movement may still
have no linked payment. Only a confirmed allocation reduces a bill's
balance. See the [manual posting flow](../../docs/finance/invoices/imported-bill.svg)
and [debit checks](../../docs/finance/bank-reconciliation/match-a-debit.svg).

## Decision flow

![Supplier identification, separate posting review, automatic settlement or explicit payment confirmation, and rechecks after changed evidence.](reconciliation-workflow.svg)

The diagram includes the alias and confirmation paths. Orange identifies direct inference. Evidence extraction and a candidate
proposal confer no accounting authority. The paths can start independently.
A debit can wait for a later bill. A bill can be posted without a debit.
The invoice path here starts with a supplier bill for an identified operating
company. Personally addressed expenses follow the [separate expense flow](../../docs/finance/employee-expenses/index.md).

### P0 · Show the posting decision on the bill

An invoice number and original identify an import within its company and
supplier context. A second delivery may confirm the original bill. Keep
the delivery date distinct from the document date. Preserve the observed
line amounts, tax evidence and optional due date. A confirmed original is
necessary for this import and insufficient by itself for posting.

```mermaid
flowchart TD
    A[Email and attachments] --> B[AI selects the invoice and cites facts]
    B --> C{Evidence and identity verified?}
    C -->|No| D[Review only this delivery]
    C -->|Yes| E{Same bill and same original?}
    E -->|Yes| F[Return the existing receipt without posting again]
    E -->|Conflict| D
    E -->|New| G[Save draft and confirm original]
    G --> H{Posting policy, authority and checks pass?}
    H -->|No| I[Display draft and reason]
    H -->|Yes| J[Post once and show open balance]
    I -->|Authorized recheck| H
    classDef ai fill:#FF9500
    class B ai
```

Show the operating company, import source and decision reason on the bill.
Show the effective policy in settings. Keep manual posting as the default. A future opt-in
requires explicit authority for the selected company and source. Enabling
it must not silently post older drafts. Re-evaluation of existing records
is a separate action. A system retry with checked citations needs distinct
audit history from a person changing financial terms.

Finance checks current permission, supplier identity, source integrity,
duplicates, period, taxes, totals, currency and purchasing requirements.
The UI must never infer eligibility from a missing due date, a completed
review, an auto-charge notice or a bank schedule.

### P0 · Reconsider open debits when facts change

Keep the booking identity stable on retry. Show the difference between
unassigned merchant, unresolved supplier, no eligible posted bill, missing
payment evidence, manual exclusion and a planned recheck. An unknown
payment balance is different from zero. Use the actual next check only
when the service supplies it.

```mermaid
flowchart TD
    A[Saved debit] --> B{Verified supplier in scope?}
    B -->|Alias already verified| C{Current bill state}
    B -->|Repeatable but unresolved| K[Review merchant alias once]
    K -->|Confirmed| C
    K -->|Unresolved| E[Keep unallocated and show reason]
    B -->|Conflict or unknown| E
    C -->|Related draft| P[Separate posting review]
    C -->|Posted| D[Read current settlement decision]
    C -->|Missing or ambiguous| E
    P -->|Posted| D
    P -->|Pending| E
    D -->|Manual proposal| R[Present one allocation for confirmation]
    D -->|Automatic path completed| I[Read back payment and allocation]
    D -->|Blocked| E
    F[Alias, posting or evidence changed] --> G{Affected, authorized and still open?}
    G -->|Changed and no hold| B
    G -->|Unchanged or excluded| H[Leave current decision intact]
```

The scheduler owns the bounded recheck. No user opening a page should
trigger another bank pull or implicit settlement. Preserve human decisions,
reversals, corrections and existing allocations. The [Directory decision](../base/merchant-supplier-adr.md)
governs how to display an identity conflict separately from a duplicate.

### P1 · Explain why a match qualifies or remains open

Default to the verified reference path. The automatic alternative for recurring
debits requires its own opt-in and independent evidence, such as a verified
mandate or billing account. A similar name and equal amount cannot substitute
for proof. A conflicting reference blocks the alternative path. Missing proof can
support the proposed manual review below when the other criteria pass.
Optional AI advice is never required to prepare the allocation.

```mermaid
flowchart TD
    A[Unique eligible posted bill and open debit] --> B{Trusted unique reference?}
    B -->|Yes| F[Revalidate automatic authority and proof]
    B -->|Conflict| W[Keep unmatched and explain]
    B -->|Missing| C{Policy and independent recurring proof?}
    C -->|Verified| F
    C -->|Missing| P{Manual proposal allowed?}
    C -->|Conflict or hold| W
    P -->|No| W
    P -->|Yes| R[Finance proposes the full allocation]
    R --> T{Operator confirms this match?}
    T -->|Cancel| W
    T -->|Confirm| U[Revalidate manual authority and proposal]
    F -->|Denied or stale| W
    U -->|Denied or stale| W
    F -->|Eligible| G[Record or reuse payment and allocate once]
    U -->|Eligible| G
    G --> H[Verify payment, active allocation and balance]
```

Finance rechecks operating company, authorized account, canonical party,
currency, dates, unique eligible open balance, movement and bill versions,
unallocated amount and current authority at commit. A model can cite
existing evidence or abstain. It cannot grant an exception, invent a
reference, choose an out-of-scope supplier or post a payment.

## Integration boundary

| What the user can observe | Contract and ownership |
| --- | --- |
| Draft, original, posting and balance | Read `GET /api/finance/v1/invoices/{uid}/`, its `documents/` collection and `posting-decision/`. Manual posting uses `POST /api/finance/v1/invoices/{uid}/post/`. |
| Company policy | Read and update `/api/finance/v1/import-posting-policy/` with GET and PUT. Match company, source and policy version. Review the supplier, authorized operator, period, currency, tax rates and per-bill maximum before replacing a policy. |
| Existing imported drafts | Preview `POST /api/finance/v1/invoices/{uid}/posting-recheck/` with `execute=false` and expected bill and policy versions. Only an eligible result offers a separate confirmation with `execute=true`. A successful preview creates no ledger entries. |
| Saved debit and settlement | Read `GET /api/finance/v1/bank-movements/{uid}/settlement-decision/`. Match the saved movement, version and payment link. If linked, load `GET /api/finance/v1/payments/{uid}/` and show actual allocations. Show a scheduled time only when supplied. |
| Manual settlement today | Under `/api/finance/v1/bank-movements/{movement_uid}/reconciliation/`, use POST `vendor-candidates/` and POST `vendor-settlement/` with a payment choice, explicit allocations and expected versions. |
| Proposed manual match | Return the proposed bill and full amount, explanation, assignment and record versions, action permission and decision fingerprint. On confirmation, validate them atomically with the payment choice. Use the manual command only. A proposal grants no authority to call `vendor-payment/`. |
| Evidence and processing state | Each source owns access, origin evidence and progress. The host presents published ERP results. It must not bridge provider sessions, send raw email to Banking, read bank statements in mail intake or maintain a second eligibility engine. |
| Recovery | Read the authoritative operation and records after an uncertain result. Verify one payment, allocations and remaining balance before allowing another attempt. Preserve the original operation identity. A confirmed posting correction uses explicit reversal or void rules. |

Conflating a completed import with posting would bypass authority. Counting
a merchant label as a legal identity could assign the wrong supplier.
Matching on amount alone risks a false payment. A client-side retry loop
would lose progress when the browser closes.

## Delivery and verification

The [P0 and P1 issue register](../architecture/erp-connector-development-gaps.md#automatic-reconciliation-follow-up)
identifies each contract owner. The local Finance 0012 service exposes
the existing operations. Proposed fields remain subject to the owner issues.
Verify the serving contract in each deployment before
rollout. The relationship map distinguishes the company's import posting
policy from the movement's settlement decision. Only posted transactions
and confirmed allocations change the corresponding accounting balances.

Verify manual and enabled policy, conflicting identities, both arrival
orders, partial balances, two competing candidates, duplicate callbacks,
lost responses, access revocation and corrections. Check posting and
settlement separately with authoritative readback. Test the explanation,
permission and recovery states on desktop and phone. For an older service,
keep existing manual controls and omit unavailable decisions. Roll back
the display independently without rewriting any records.
