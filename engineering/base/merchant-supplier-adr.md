# ADR · Show merchant assignments separately from legal identity

13 December 2026 · Accepted presentation decision for Business Directory
· [ERP frontend #6](https://github.com/MainSequenceCorp/Main-Sequence-ERP/issues/6)

## Context

The November replay exposed two active organizations. One was a short
merchant name associated with a bank booking. The other was the supplier
named on the invoice and had a tax identifier. Both had empty alternate-name
lists. The observations establish a mismatch. They do not prove a duplicate.

Today a user can search for both businesses and explicitly consolidate a
confirmed duplicate. See [the current operator decision](../../docs/base/business-entities/merchant-or-supplier.svg).
The assignment view shows the supplier decision and routes a correction
to the owner of the source mapping.

## Decision

An authorized Business Directory detail view can load the source assignments
for the selected organization. Each correction is limited to the displayed
company, source and account. Use the observed party and assignment version
for the command. Require a selected legal entity, supporting evidence and
explicit confirmation. Revocation is a separate action. A stale version or an
uncertain response requires a fresh read. Keep general entity edits and
duplicate consolidation independent of the mapping form.

An organization has a stable Directory identity. Supplier is a role that
organization can play. A merchant descriptor is source evidence. A bank
counterparty alias associates that evidence with a party in a defined scope.
Multiple observations can identify one supplier. The same brand may also
identify different legal entities in different accounts or jurisdictions.

An unassigned placeholder may be shared by unrelated bank movements.
Even when it has a Directory ID, treat the server's `unassigned_merchant`
decision as a request to check the individual movement. Suppress supplier
assignment controls for this case. A missing merchant name alone does
not identify a placeholder.

Show the printed issuer, merchant observation, effective business entity,
scope and reason side by side when permitted. A provisional result can
preserve the booking without presenting an unverified match as final.
Display only authorized fields. Keep source names on historical documents.

## Confirm a merchant alias once

**Local implementation · 13 December 2026.** [ERP frontend #9](https://github.com/MainSequenceCorp/Main-Sequence-ERP/issues/9)
depends on [Directory #22](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/22)
and [Banking #7](https://github.com/MainSequenceCorp/BankingConnectors/issues/7).
The diagram shows when a text-only alias can be reused. A link from
Banking opens the same saved debit review as Finance. Returning to the
debit reloads the current assignment. The link can neither assign the
merchant nor approve the payment.

The [November check](../architecture/connector-compatibility.md#six-rule-replay-on-13-december-2026)
found one debit on `GOOGLE` and two bills on `Google Cloud EMEA Limited`.
The booking has remittance text but no counterparty name or fingerprint.
The short name already identifies a provisional record. Searching for that
record again cannot establish which legal supplier it represents.

After verifying the relationship, an authorized operator can confirm
**GOOGLE → Google Cloud EMEA Limited** once for the displayed operating
company and bank account. Show the observed label, supplier, masked
account, evidence reference and effect on later bookings before saving.
Return to the debit and show the saved decision. Keep both original
records, the invoice issuer decision and all historical names intact.

| Operator intent | Effect |
| --- | --- |
| Correct one movement | Change only the selected booking's assignment. |
| Confirm a reusable alias | Resolve the existing debit and later exact observations in scope until revoked or contradicted. |
| Merge proven duplicate entities | Redirect references across the Directory and preserve alternate names. This is a separate operator decision. |

Directory owns one active decision per Environment, company, banking source,
account and exact normalized merchant key. Several keys can resolve to one
legal supplier. Prefer a supported stable provider identifier. For a text-only
observation, bind the confirmed descriptor to its source and normalization
version. Never search arbitrary remittance text for a brand substring.
If a repeatable key cannot be established, offer only a movement correction.
A shared placeholder cannot become an alias.

Record the actor, evidence reference, decision version and audit history.
Use expected versions and a stable request identity. Reuse an active exact
mapping ahead of a provisional name. Preserve explicit corrections. Conflicting
trusted evidence, a changed scope or a revoked decision requires fresh review.
Reconsider affected open bookings in either arrival order without another
provider pull. Invalidate stale proposals and preserve settled history.

```mermaid
flowchart TD
    M[Saved or later bank debit] --> B{Current exact alias in this scope?}
    B -->|Yes| R[Reuse the verified supplier]
    B -->|No| C{What does the evidence establish?}
    B -->|Conflict or revoked| W[Keep open for review]
    B -->|Ambiguous and authorized| P[AI ranks permitted candidates]
    P -->|Advice only| C
    S[Independently checked legal supplier] --> C
    C -->|Repeatable merchant| A[Operator confirms the alias once]
    C -->|One debit only| O[Correct only this movement]
    C -->|Proven duplicate entities| D[Review a separate Directory merge]
    C -->|Unclear| W
    A --> T[Save the scoped decision and version]
    T --> R
    R --> V[Refresh affected open debits]
    O --> V
    D -->|If separately approved| V
    V --> J[Finance checks posted bills]
    classDef ai fill:#FF9500
    class P ai
```

The [Finance decision](../finance/automatic-reconciliation-rules-adr.md#manual-confirmation-of-the-5725-match)
separates confirmation of the supplier from approval of a payment. Every
future debit still needs its own settlement decision.

The orange step is optional merchant interpretation. A source may rank
an authorized list of suppliers when an exact lookup fails. A proposal
does not establish legal identity. Check the candidate and supporting
facts through the Directory decision. If no evidence qualifies, keep the
observation separate and allow later evidence to resolve it.

Changing the merchant assignment affects the applicable mapping. A merge
changes how references to a duplicate organization resolve. Do not offer
merging as the default response to a failed payment match. An automatic
global merge on a brand string risks joining unrelated issuers. A
frontend-only alias table would diverge from the identity used by Finance.

## Published boundary and dependencies

- **Current.** Directory exposes `GET /api/base/v1/parties/` and
  `GET /api/base/v1/parties/{uid}/`. The existing versioned duplicate
  action uses `POST /api/base/v1/parties/{uid}/merge/`.
  [ERP API #8](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/8)
  covers explicit consolidation and alternate names.
- **Local Base 0006.** `GET /api/base/v1/parties/{uid}/supplier-resolutions/`
  returns the observed and canonical parties, decision, basis, source,
  company, account, permission and version. Amount-only suggestions remain
  unselected. Use `PUT /api/base/v1/supplier-resolutions/` with the observed
  party, current scope, expected version, request identity, evidence reference
  and either a scoped mapping or a revocation. Read the updated projection
  after saving. MainSequenceCorp/MainSequenceERPAPI#16 owns this contract.
  MainSequenceCorp/BankingConnectors#3 owns how subsequent checks consume it.

- **Local extension.** The merchant alias projection records whether a correction covers a new
  observation without a fingerprint, its scope, version and revocation
  state. The saved movement's `supplier-assignment/` and
  `counterparty-alias/` operations have different purposes. Neither a
  successful one-off change nor a searchable alternate name demonstrates
  reusable approval. On older services preserve the existing actions only.

## Acceptance and rollback

Test debit first and invoice first, two legal issuers sharing a brand,
conflicting identifiers, permission denial, stale decisions and a corrected
assignment. Reload the selected entity and the relevant payment evidence.
Check the surviving identity and historical names after an authorized
merge. Uncertain changes require authoritative readback before retry.
For the reusable alias, verify an exact repeat with a different booking
ID, a substring, another account, a revoked alias and an intervening human
correction. Check that the alias alone creates no vendor, posting or payment.
Rollback disables new alias reuse while preserving decision history.

The relationship map distinguishes a business entity, a supplier role,
a bank counterparty alias and the scoped assignment. On an older
service retain the current search and merge help. Removing the presentation
must never undo a confirmed mapping or merge.

## Readback and payment review

MainSequenceCorp/MainSequenceERPAPI#22 owns scope, normalization, authority
and storage. Use the versioned movement merchant-alias operation, reread on
uncertain delivery, and leave the original merchant visible. A stale version
requires fresh review. Never cache alias authority in the browser. Hide this
action when the projection is missing. Removing the form leaves all history
intact. MainSequenceCorp/BankingConnectors#7 owns later provider scheduling.

A separate vendor payment review reads the alias again. Preselect only
the confirmed supplier for this debit. Send the alias identity and version
with that suggestion so Finance can reject a concurrent change. The user
still chooses allocations and confirms the payment separately.
