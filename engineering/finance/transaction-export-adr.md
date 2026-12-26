# Review partial bank and card exports in Finance

26 December 2026 · Implemented and tested locally on ERP `3c69257` plus
working tree changes. Hosted verification remains open.
[ERP #15](https://github.com/MainSequenceCorp/Main-Sequence-ERP/issues/15)
extends the [statement review decision](statement-and-drive-intake-adr.md).
The [implementation plan](transaction-export-plan.md) describes the user journey.

## Decision

A selection of card activity can omit both balances and any number of days.
The existing statement view requires a page and row. Assigning an artificial
page would imply evidence the user cannot inspect. Show **Transaction exports**
independently from **Statement entries** under Bank reconciliation.

Keep the file picker, private original, consent, AI interpretation, corrections
and confirmation inside [Banking #10](https://github.com/MainSequenceCorp/BankingConnectors/issues/10).
Open the verified static site from the existing connector catalog. The host
never needs to parse a file, choose the bank, receive a model prompt or
approve a submission. One workflow must work with an unseen issuer.

```mermaid
flowchart LR
  S[Complete statement] --> P[Page and row]
  U[CSV or JSON upload] --> C{Consent}
  C -->|Granted| A[AI proposes meaning from masked samples]
  C -->|Declined| H[Stop or correct]
  A --> V[Check source, signs and coverage]
  V -->|Unclear| H
  V -->|Verified| R[Human review in Banking]
  R -->|Explicit submission| E[Partial export record]
  E --> M{Finance overlap check}
  P --> M
  M -->|Uncertain| D[Review a single occurrence]
  M -->|Resolved| B[Saved movement]
  classDef model fill:#ffb454,stroke:#8a4300,color:#251800
  class A model
```

## Contract and scope

The [published Finance contract](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/28#issuecomment-8095110895)
defines a separate `finance.export-intake@v1` capability in
`GET /api/finance/v1/ready/`. In `src/erp/finance/intake.ts` extend the
bank scope with an optional export discriminator. The discriminator selects
the capability and endpoint locally. Send only `bank_account_uid`, optional
`movement_uid` and zero-based `page_index` to
`GET /api/finance/v1/intake/exports/`. Check the returned contract, page,
receipt uniqueness and each account and movement before display. The
page envelope remains `items` (up to 25 receipts), `contract` (string),
`page_index` (integer) and `has_next` (boolean). Preserve the original
statement and invoice endpoints and allow each capability independently.

The new frontend projection is transient. Finance remains authoritative.
No browser database, persisted mapping or frontend migration is needed.

| Export receipt field | Meaning and constraints |
| --- | --- |
| contract, origin, coverage | Required constants `finance.export-intake@v1`, `user_upload` and `partial`. There is no page. |
| receipt_uid, version | Opaque string identity and positive integer revision, scoped to the current authorized Finance client. |
| bank_account_uid, account_kind | One authorized company account per record, identified by string ID and bank or credit card kind. |
| row_locator | Integer from 1 to 2,147,483,647 across the original export before filtering. Never infer a private path from this number. |
| source_format, csv_record, json_pointer | CSV uses a positive logical record number including headers, with the same upper bound as the ordinal. JSON uses an absolute JSON Pointer of up to 512 characters ending in an array index or null when withheld. The inactive locator is null. |
| evidence_uid | Optional private evidence ID, nullable and never displayed. Keep private JSON paths out of labels for candidate movements. |
| booking_date, signed_amount, currency_code, entry_kind | Required ISO date, signed decimal string, currency and booking kind. Preserve negative charges and positive repayments. |
| outcome, reason, actions, candidates | Outcome string, nullable reason, allowed actions and zero or more versioned candidate movements using the existing statement projection. Each candidate has a safe label and optional page and row. |
| movement_uid, movement_version | Nullable movement ID and version until resolved. Several evidence records can describe one movement. |

## Review, recovery and rollout

For example a CSV debit at record 2 and a JSON purchase at `/entries/0`
can each describe a EUR 30 charge. Both retain a separate citation.
`IntakeReviews.tsx` uses the caller's Finance read access. Display partial
coverage and the authorized citation. If a location is private, show only
the safe ordinal. A matching amount cannot decide whether two events are
the same. Hide indistinguishable link choices.

Only a Finance writer with a returned action can submit a reason and
expected receipt version to `POST /api/finance/v1/intake/exports/{receipt_uid}/decision/`.
Linking also needs the selected movement and its version. A separate
occurrence creates a new movement. On an uncertain reply, use the same
request ID with `GET /api/finance/v1/intake/operations/{request_uid}/`.
Check the contract, scope, occurrence, values, citation, next version and
outcome before refreshing. A conflict or access loss requires a new read.
Neither action grants consent, changes an account, pays a bill or interrupts
other records. Hiding the additive capability rolls back this view and
retains all accepted evidence.

## Acceptance

- Check CSV, nested JSON, withheld paths, malformed citations, wrong account,
  stale decisions, denied writes, equal purchases and recovery across a lost
  reply. Verify legacy statements still work on their own.
- Show the export record relationship to its account and movement in the
  shared map. Follow the links in both directions and open the guide.
- Exercise both real samples through the Banking static site with consent
  on isolated local storage. Stop at preview. Report only checks and counts.
  Keep real model results separate from fixture tests and hosted deployment.

## Local verification on 26 December 2026

The change extends `contractFor`, `pathFor`, `belongsTo` and `confirmed` in
`src/erp/finance/intake.ts`. The two independent lists in `IntakeReviews`
use the existing account selection. The Finance guide and the shared map
now link an export entry to the selected account and any matched movement.

- A clean snapshot of ERP `3c69257` with the scoped changes passed 64 tests,
  the guide check and the root production build. The intake browser suite
  passed at desktop and phone sizes in light and dark themes. The built
  relationship map passed its navigation checks. Tests used local mode
  with the expected isolated SQLite DataSource.
- Against the [Finance owner's local API](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/28#issuecomment-8095418326)
  on `f527291` plus changes, the ERP screen displayed four synthetic export
  receipts, including a held overlap, alongside an ordinary statement.
  Bootstrap and account selection used fixtures. Readiness and history
  requests used real HTTP. Decision and lost-reply tests used fixtures.
- With Banking `b1c7dab` plus changes, the ERP catalog fixture launched
  the local Banking site and API. Live model previews of a synthetic CSV
  and nested JSON each retained two identical purchases and a credit.
  On a repeat preview the model left the JSON direction unresolved.
  Selecting the signed convention and applying the mapping cleared the
  warning without changing any booking or submitting the draft.

`tests/erp/finance/browser/export-preview.live.mjs` takes
`BANKING_PREVIEW_ORIGIN`, `ERP_TEST_CSV` and `ERP_TEST_JSON`. Use a disposable
loopback installation with the synthetic preview account and ERP parent
on port 39751. By default the test stops at file selection. With approved
model consent, `BANKING_PREVIEW_CONSENT=yes` permits a single preview per
format. It checks the rendered rows, review controls and citations, then
compares dates, exact signed amounts and currencies including multiplicity.
The test blocks confirmation and submission. It cannot certify account
ownership, correct classification or a production installation.

Both authorized sample files reached the consent gate without an upload.
With consent, both initial preview requests returned HTTP 422 `export_schema`.
Banking rejected the proposed field selections before creating a draft.
The [Banking change](https://github.com/MainSequenceCorp/BankingConnectors/issues/10)
requires distinct field selections, flags repeated optional descriptions
and allows one bounded model correction when role constraints conflict.

After that fix, both private samples passed in the embedded site using
OpenAI Codex · Astra 6.3 and the isolated preview account. Each source row
had its own citation. The fields rendered by the browser matched the API
drafts. Both formats produced matching dates, signed amounts and currencies
with no exclusions or validation issues. The UI still required human review,
including classification of card credits. Neither draft was confirmed or
submitted. Hosted deployment and the end-to-end handoff of a confirmed
draft to Finance remain unverified.
