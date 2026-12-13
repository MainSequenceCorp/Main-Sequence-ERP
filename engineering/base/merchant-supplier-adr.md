# ADR · Confirm a merchant alias once

**Local implementation · 13 December 2026.** [ERP frontend #9](https://github.com/MainSequenceCorp/Main-Sequence-ERP/issues/9)
depends on [Directory #22](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/22)
and [Banking #7](https://github.com/MainSequenceCorp/BankingConnectors/issues/7).
The diagram shows when a text-only alias can be reused.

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
