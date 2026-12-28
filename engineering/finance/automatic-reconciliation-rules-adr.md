# ADR · Rules for automatic supplier bill reconciliation

**Accepted for the local Finance presentation · 13 December 2026**

Automatic settlement still needs a qualifying live case.

Companion to the [posting and reconciliation ADR](imported-bill-reconciliation-adr.md)
and [merchant assignment ADR](../base/merchant-supplier-adr.md). The decision
concerns the rules the ERP must expose and the results it must verify.
Business Directory owns supplier identity. Finance owns posting and settlement.
Each source owns its evidence and retries. The frontend displays those decisions
and submits authorized changes. The implementation grants no new authority.

## Context

The [November replay](../architecture/connector-compatibility.md#follow-up-on-base-0006-and-finance-0012)
confirmed the original and accounting terms of a €57.25 bill dated 31 October.
A 2 November debit matched its amount and currency. The invoice issuer and
merchant pointed to different provisional parties. Finance returned
`manual` for posting and `supplier_unverified` for settlement. The related
draft had `supplier_mismatch`. The debit had no trusted reference.

Banking was set to automatic. Both the import posting policy and recurring
settlement policy were disabled at version 0. No recurring evidence was
approved. A second bill for €553.35 had no equal debit. Neither bill had a
confirmed payment in Finance.

**21 December 2026 · Collection instructions and payment evidence.**
The [fresh extraction comparison](imported-bill-reconciliation-adr.md#21-december-2026--compare-a-fresh-extraction-with-a-completed-import)
found an automatic charge instruction on both originals. By 20 December,
the €57.25 bill was posted and its debit had a confirmed supplier alias.
Finance proposed a manual match. Saving the collection instruction changes
neither the evidence linking that debit to a particular bill nor the
operator’s authority. The match still needs separate confirmation.

## Manual confirmation of the €57.25 match

**Local presentation amendment · 13 December 2026.** The diagram includes the
manual path. The [five owner issues](../architecture/erp-connector-development-gaps.md#confirm-the-supplier-once-and-review-each-payment)
track delivery. No approval or payment occurred in the observed case.

| Decision | Expected outcome for the November debit |
| --- | --- |
| Identify the supplier once | An authorized user verifies the relationship and confirms [the account's merchant alias](../base/merchant-supplier-adr.md#confirm-a-merchant-alias-once) from `GOOGLE` to `Google Cloud EMEA Limited`. An exact later observation reuses it without a model call or another supplier choice. |
| Establish the liability | The 31 October invoice has its original and was received under manual posting. Confirm the issuer independently. Show **Posting required** until a permitted operator posts the bill separately. The alias cannot post it. |
| Suggest a match | Both sources must resolve to the same legal supplier. If this is the only eligible posted bill, propose allocating the 2 November debit of **€57.25** to the full **€57.25** open balance. The €553.35 bill has no corresponding debit. |
| Authorize one payment | The debit lacks a trusted reference and the two sources lack matching recurring evidence. Keep automatic eligibility false. Present **Confirm match** for this debit only. Declining or closing the proposal leaves the full balance open. |
| Verify the result | After explicit authorization, recheck all guards and record or reuse a single payment. Show **Paid** only after Finance confirms the link, one active full allocation and €0.00 outstanding. |

Returning to a saved debit reloads the movement and decision. A link from Banking grants no payment authority. The manual proposal is a read-only result of the current settlement
decision. It does not depend on enabling recurring matching. A missing
reference permits review. A contradictory reference, competing payment,
other plausible debit, ambiguous bill, split charge, partial balance,
revoked assignment, reversal or hold blocks this shortcut. Existing
exception workflows remain available where permitted.

The alias can be reused across bookings. A payment confirmation applies to
one proposal and cannot become proof for the next debit. If the bill is
paid before confirmation, refresh the decision instead of recording a
second payment.

## Decision and workflow

Once authority and evidence are in place, an eligible bill and debit should
reconcile in either arrival order without a person approving each match.
Every decision that changes identity, posts a bill or applies a payment
must be reproducible from current records, approved rules and cited evidence.

**Orange background** marks an AI call. **Red border** marks a rule whose
requirements were unmet in the November case. The two styles are independent.
A red border can indicate missing evidence, disabled policy or missing
automation. Unmarked steps carry no completion status.

```mermaid
flowchart TD
    A[Supplier invoice] --> B[AI extracts invoice and legal supplier]
    B --> C[Verify supplier identity]
    C --> D[Register or reuse canonical supplier]
    D --> E{Posting authority?}
    E -->|Manual draft| O[Separate posting review]
    O -->|Pending| X[Keep draft]
    O -->|Posted| J{One eligible posted bill?}
    E -->|Authorized, post once| J

    F[Bank debit] --> G{Approved alias in scope?}
    G -->|Exact match| I[Validate current supplier assignment]
    G -->|No match| Q[Review merchant alias once]
    G -->|Ambiguous and authorized| H[AI ranks possible suppliers]
    H -->|Advice only| Q
    Q -->|Confirmed| I
    Q -->|Unresolved| Y[Keep debit open]
    I -->|Same verified supplier| J
    I -->|Conflict| Y

    J -->|None or ambiguous| M[Leave unmatched]
    J -->|Yes| K{Payment evidence and authority}
    K -->|Automatic checks pass| L[Automatic settlement authorized]
    K -->|Proof missing, review allowed| P[Finance proposes €57.25 allocation]
    K -->|Conflict or hold| M
    P --> R{Operator confirms this match?}
    R -->|No| M
    R -->|Yes| S[Revalidate authority, versions and balance]
    L --> S
    S -->|Changed| M
    S -->|Valid| T[Record or reuse one payment and allocate once]
    T --> V{Allocation confirmed and balance zero?}
    V -->|Yes| N[Invoice paid]
    V -->|Uncertain| U[Read original operation before retry]

    classDef ai fill:#FF9500
    classDef missing stroke:#FF0000,stroke-width:4px
    class B,H ai
    class C,D,E,G,I,K missing
```

The diagram shows the ambiguous merchant path. A current alias at **G**
goes directly to **I**. Both inputs to **J** are required. **H** is optional
and did not run in November. The amount illustrates this case only.
Only approved candidates and their available evidence may be compared.
The model may abstain. Its suggestion cannot establish identity or authorize
a payment. If any earlier check fails, preserve the draft or debit, explain
the failed check and continue processing unrelated records.

## Six deterministic rules

| Step | Required decision | If the check fails |
| --- | --- | --- |
| **C · Verify the issuer** | Separate seller identifiers from buyer details. Check an active, approved assignment for this company and source, a unique independently validated legal identifier in its jurisdiction, or a verified legal alias. Conflicting evidence blocks verification. | Preserve the original and draft. Report a provisional or conflicting supplier. A printed tax number alone is insufficient. |
| **D · Register or reuse the supplier** | Business Directory reuses the unique verified organization. If no organization exists and verified evidence permits creation, register it once under the authorized scope. Repeated deliveries reuse the same identity and bill. | Keep an unresolved observation separate. Never create a second legal supplier from a brand alone or merge existing parties automatically. |
| **E · Post the bill** | Finance checks company, import source, supplier, operator authority, invoice date, open period, currency, limit, taxes, totals, original, duplicates and purchasing restrictions. Post once when the active rule permits it. A blank optional due date does not block posting. | Keep a draft with a reason. Enabling future posting leaves earlier drafts unchanged. Preview and explicitly confirm an eligible historical recheck. |
| **G · Resolve the merchant** | Use the current assignment for the Environment, company, account and observed merchant. Reuse the current exact scoped alias. Offer one authorized confirmation for a repeatable unresolved descriptor. Preserve the observed name and original booking. | Request a bounded suggestion only when authorized and useful. An unidentified merchant stays unassigned. Never map a shared placeholder to one supplier. |
| **I · Validate the proposed supplier** | Recheck the assignment version, source, account, company, canonical party and evidence. The invoice and bank observation must resolve to the same verified organization. | Reject stale, revoked, ambiguous or out-of-scope suggestions. A scoped assignment correction and a global Directory merge are separate actions. |
| **K · Verify payment evidence** | Require one eligible posted bill with the same company, canonical supplier, currency and full outstanding balance. Accept a unique trusted reference. If it is absent, require the recurring rule and independent proof below. | Missing proof can yield a manual proposal. A conflict, ambiguity, split, competing payment, hold or reversal leaves the debit unmatched. |

### Recurring charges without a trusted reference

The rule must cover the selected account, observed merchant, verified supplier,
permitted date window and proof type. Finance must confirm that the bank and
bill evidence refer to the same verified **mandate** or **billing account**.
Matching dates, brand, amount and a model score cannot substitute for that link.
A contradictory payment reference cannot fall back to the recurring rule.

The local contract supports an operator recording evidence for a movement
or an explicit opt-in to independently verified source evidence. Each source
must identify the same type and scheme. A source receipt alone authorizes
neither a payment nor a supplier assignment. Leave cases without independent
proof in review. Only an authorized operator with sufficient new evidence
can explicitly lift a hold on that debit.
Do not silently treat an earlier approval as proof for a different debit.

## Interfaces and ownership

The local ERP OpenAPI contract exposes the following
operations. Finance paths are relative to `/api/finance/v1/`. The frontend
must check the serving contract and permissions before offering an action.

| Actor and scope | Existing operations | Responsibility |
| --- | --- | --- |
| Directory operator, selected organization | `GET /api/base/v1/parties/{uid}/supplier-resolutions/`, `PUT /api/base/v1/supplier-resolutions/` (`ResolutionChange`), `GET /api/base/v1/issuer-verifications/` | Show the two independent source decisions. Automatic legal verification needs an available authority, uniqueness and revocation checks in Directory. |
| Finance operator, company and source | `GET/PUT import-posting-policy/` (`PostingRule`), `GET invoices/{uid}/posting-decision/`, `POST invoices/{uid}/posting-recheck/` (`Recheck`) | Keep future opt-in separate from existing drafts. Preview with `execute=false` and require confirmation for `execute=true`. |
| Finance operator, account and observed merchant | `GET/PUT recurring-settlement-policy/` (`RecurringRule`), `PUT bank-movements/{movement_uid}/settlement-evidence/` (`EvidenceApproval`) | [Configure the rule or review one debit](../../docs/finance/bank-reconciliation/index.md#set-up-recurring-matching). Show scope and consequence before saving. Keep privileged approval separate from model suggestions. |
| Authorized reconciliation worker, saved movement | `POST intake/reconciliation-changes/`, then `POST` to `reconciliation/eligibility/` and, when eligible, `reconciliation/vendor-payment/` under `bank-movements/{movement_uid}/` | Reconsider affected open debits after posting, correction or new proof. Skip unchanged decisions and manual holds. Never pull the bank again just to recheck a bill. |
| Finance reader, saved movement | `GET bank-movements/{movement_uid}/settlement-decision/`, `GET payments/{uid}/`, `GET invoices/{uid}/` | Report the payment link, active allocations and actual remaining balance. Show paid only after Finance confirms the balance is zero. |

The [owner issue register](../architecture/erp-connector-development-gaps.md#six-rules-for-automatic-reconciliation)
maps these rules to the eight P0 issues. Authenticated invoice evidence goes to
`/api/erp/v1/integrations/google-workspace.finance.mail-import/recurring-evidence/`.
Bank evidence goes to `bank-movements/{movement_uid}/reconciliation/recurring-evidence/`.
The frontend reads the resulting decision. It cannot submit either side's proof.
The posting decision exposes whether authorization existed at intake. A
continuation reason of `explicit_recheck_required` rules out automatic replay
of a manual draft.

## Recovery, rollout and acceptance

- Preserve source event, bill, movement and request identities. Check expected
  record and policy versions. Finance must revalidate the decision fingerprint,
  permissions, uniqueness and balances at commit. Read back an uncertain
  result before retrying the same operation. A duplicate cannot post or pay twice.
- Existing records and relationships keep their meaning. Several observations
  may refer to one supplier. Posting creates a liability. Only an active
  allocation reduces the outstanding bill. The relationship map describes
  the recurring rule and payment evidence. No frontend migration is required.
- Verify the owner contracts before enabling controls. Start with read-only
  decisions, then scoped opt-in. Preserve manual operation on older services.
  Roll back by disabling future automation and retaining evidence and history.
  Correct posted entries through authorized reversals.

| Acceptance case | Expected result |
| --- | --- |
| November evidence unchanged | The €57.25 debit stays open. Neither an equal amount nor the automatic bank schedule posts the draft. The €553.35 bill receives no allocation. |
| Verified supplier and posting enabled, payment proof absent | An eligible new bill posts once and stays unpaid. A legacy draft requires its own confirmed recheck. |
| Debit first or invoice first, valid unique reference | After both records qualify, Finance confirms one linked payment, one full allocation and zero outstanding. Repeated or interrupted processing produces the same result. |
| No reference, recurring rule enabled | A matching verified mandate or billing account within the window permits settlement. Missing, stale or conflicting proof keeps the debit open. |
| Two issuers share a brand, or the assignment changes during evaluation | No global merge, stale settlement or cross-company allocation. Re-evaluate only affected records after a verified correction. |
| Approved alias, related draft | Reuse the supplier. Keep posting separate. The proposed payment action remains unavailable. |
| Alias confirmed, unique eligible bill posted, automatic proof absent | Propose the €57.25 allocation for manual confirmation. Cancelling leaves €57.25 open. Confirmation and retry yield one payment and €0.00 outstanding. |

Only the unresolved November case was verified in the cited run. Successful
automatic settlement and recovery still require qualifying live evidence.
