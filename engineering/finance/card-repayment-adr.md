# Match a bank debit with a card repayment

26 December 2026 · Implemented and verified locally. Designed on ERP
`1add621` and integrated with the responsive list on `c145a12`.
[ERP #16](https://github.com/MainSequenceCorp/Main-Sequence-ERP/issues/16)
extends [export review](transaction-export-adr.md). The working tree also
contains separate changes to saved movement details and vendor reconciliation.

## Decision

An outgoing transfer has two existing bookings on different accounts.
Same-account duplicate review would lose one observation. Creating a
supplier payment would count an already recorded purchase again. Add
a dedicated **Card repayment** review to the selected saved movement
in `src/erp/finance/BankReconciliation.tsx`. Keep both source histories
and let the user check the pair from either account.

Use the [Finance #29 contract](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/29).
Finance owns eligibility, authorization, atomically claiming both movement
versions, preventing incompatible postings and preserving the audit trail.
[Banking #11](https://github.com/MainSequenceCorp/BankingConnectors/issues/11)
owns the distinction between repayments, refunds and other credits before
submission. Neither the browser nor an AI can decide from an amount alone.

```mermaid
flowchart LR
  B[Booked bank debit] --> R{Finance eligibility}
  C[Booked card repayment] --> R
  R -->|No safe counterpart| W[Leave for review]
  R -->|Candidates| P[Compare two source bookings]
  P -->|Choose and give reason| T[One confirmed internal transfer]
  T --> D[Both accounts show the link]
  D -->|Undo with reason| U[Both bookings released for review]
  U --> R
```

## Projection and ownership

The browser stores only transient views in `card-repayment.ts` and
`CardRepayment.tsx`. There is no new browser storage or ERP frontend
migration. Finance owns the persisted relationship. UUIDs are opaque
strings used for requests. Only authorized human-readable labels appear.

| Projection | Fields and invariants |
| --- | --- |
| Booking | Required movement_uid, bank_account_uid, positive integer version, display_name and source_label strings, ISO booking_date, signed_amount decimal string, currency_code and state. Nullable account_kind and entry_kind describe ineligible rows. An eligible pair has one bank debit and one credit_card repayment. |
| Review | Required contract, movement, candidates (up to 25 bookings), zero-based integer page_index, has_next boolean, actions array, nullable reason and transfer. An absent counterpart leaves the movement available for later review. Candidates belong to different accounts of the same authorized company, within seven calendar days, with equal opposite amounts in the same currency. |
| Transfer | Required contract, transfer_uid, version, status, reason and two bookings named debit and repayment. Each booking participates in at most one active link. A confirmed transfer has version 1 and both states internal_transfer. Undo retains the transfer as undone at version 2 and restores both prior states. Each change advances both movement versions. |

## Operations and failure paths

1. Require `finance.card-repayment@v1` from Finance readiness and Finance
   read access. GET `/api/finance/v1/bank-movements/{uid}/card-repayment/`
   with page_index. Verify the selected account, booking, version, facts,
   pagination and pair before offering actions. Old APIs retain their
   ordinary reconciliation workflow.
2. A bank debit of EUR −50 on 1 December may have two EUR +50 repayments.
   Compare the account, dates and source citations. Require an explicit
   choice even for a single candidate. Leave indistinguishable options
   unresolved. Only a Finance writer with the returned action can confirm.
   Send debit_uid, repayment_uid, expected_debit_version,
   expected_repayment_version, a nonblank reason of at most 500 characters
   and a new request_uid to POST `/api/finance/v1/card-repayments/`.
3. Both original bookings remain in their accounts. Display the link
   and reason on either side. Suppress conflicting settlement and receipt
   actions. Undo uses POST `card-repayments/{transfer_uid}/undo/` with
   expected_version, both expected movement versions, request_uid and
   a separate reason. Neither action moves money or changes balances.
4. Recover an uncertain reply through GET
   `card-repayments/operations/{request_uid}/` under the same API root.
   Check the returned relationship and reload both movements before
   reporting success. An absent operation proves nothing. Preserve the
   request ID for recovery. Offer an explicit retry of the identical
   request only after the operation lookup returns 404. A stale selection, denied access or inconsistent
   read requires a fresh review. Never infer success from one leg.

## Acceptance and rollout

Exercise both entry points, ambiguity, no candidates, permission loss, a
stale write, dropped replies, undo and matching again on isolated SQLite.
Check that movement, payment, posting and expense counts stay unchanged.
Cover desktop and touch in both themes. Link the new transfer concept
to its transactions in the Finance guide and relationship map. Publish
the API before enabling the UI. Withdrawing the capability hides actions
and preserves existing transfer records. Do not deploy from local checks.

## Local results

`renderMovement` in BankReconciliation mounts `CardRepayment` around
ordinary reconciliation actions. For a saved `movement_uid` link, `locate`
uses the contract's movement projection to find the authorized account.
The vendor eligibility endpoint rejects linked legs. Older APIs retain
the previous lookup. Both linked URLs are covered by the browser suite.
`ReviewPanel` uses the caller's Finance
client for all requests. A pending attempt is keyed by both movement IDs
in a WeakMap scoped to that client. Leaving and reopening the movement
retains recovery in the same session. A full reload discards transient
form state and reads the current saved movements. The API remains the
authority for competing operations. The card repayment match in
`documentation/finance/relationships.mjs` links to the bank transaction
concept and the guide in `docs/finance/bank-reconciliation/index.md`.

The scoped ERP snapshot over `c145a12` passed 68 tests, guide validation,
the root production build, desktop and touch browser checks in both themes
and built map navigation. The tests cover the original contract fallback,
ambiguous choices, reader permissions, withheld actions, stale versions,
lost replies, readback and undo. The working tree includes separate
vendor review changes that are outside this decision.

The [owner's synthetic API](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/29#issuecomment-8096794611)
used verified isolated local SQLite, two same-day EUR −50 bank feed
debits and one EUR +50 card repayment from an export. The actual ERP page
showed both options. The reviewer selected one debit on desktop. Both
account views and the operation lookup returned the same transfer. The
other debit stayed separate. A phone-width review on the bank side undid
the link, restoring both options. After three browser rounds the API
owner verified six decisions, three original movements, three source
observations and unchanged mappings. Invoices, expenses, payments,
allocations and postings stayed at zero. This passed with the working
application and the scoped build inputs. No user account was modified. Hosted rollout
and matching an actual customer repayment remain unverified.
