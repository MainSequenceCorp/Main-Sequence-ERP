# ERP and connector development gap analysis

**13 December 2026 · Local development baseline**

The invoice incident revealed two different questions. Can the connector represent what the supplier printed? Can Finance accept those facts and retain the original? A second class of failures arises when the code being inspected differs from the service actually running. Assigning the visible symptom to the UI would miss both causes.

This review covers the five active repositories, the local code and API observations from 12 December, and the issue and development guidance reviewed on 13 December. It introduces development guidance only. The proposals below require their own decisions. No new posting, reimbursement, automatic matching or deployment policy was approved.

## Development process

| Area | Evidence before this review | Change supplied locally | Remaining check |
| --- | --- | --- | --- |
| Discoverability | The two ERP roots had project instructions. The three connector projects had authoring skills but lacked a root development entrypoint. | Each root routes to a unique project-owned skill under `.agents/skills/domains/`. | Check discovery after checkout and after a managed skill refresh. |
| Issue quality | ERP had a broker skill covering identity and issue operations. None had a common GitHub engineering issue template. | One Markdown template per repo and a matching protocol for broker-created issues. | The template guides authors. It cannot enforce evidence or redaction automatically. Review the rendered issue before considering intake complete. |
| Architecture | ERP had module decisions and Google and Banking had numbered ADRs. ConnectorBase described a lifecycle separately as proposed. Decision triggers and handoffs were inconsistent. | Each skill specifies an ADR location, architectural triggers, the owning decision and a shared decision outline. | Amend stale examples and verify proposed capabilities against the receiving version. |
| Ontology | The frontend relationship-map skill already specified graph maintenance. A change could start elsewhere without identifying the affected entity, role or edge. | Skills name the canonical writer, identity, scope, lifecycle and downstream graph review. | Check changed relationships in both directions and link the companion frontend work from the owner issue. |
| Release evidence | Local changes included files outside the tracked branch and a separate API verification checkout. A healthy API omitted newer Banking routes. | Require branch, revision, working changes, observed service, package and schema context. Separate fixture, real-provider and hosted evidence. | Prove reproducibility and runtime compatibility through the host issues below. |

### Applying the guidance

**ERP frontend scope.** The [root instructions](../../AGENTS.md) allow read-only inspection and comparison of other repositories. Keep changes and execution in the assigned checkout. Follow the [ERP frontend skill](../../.agents/skills/domains/erp/development/develop-erp-frontend/SKILL.md), [issue and ADR protocol](../../.agents/skills/domains/erp/development/develop-erp-frontend/references/development-protocol.md) and [engineering issue template](../../.github/ISSUE_TEMPLATE/engineering-change.md).

| Repository | Project skill | Architecture decision location |
| --- | --- | --- |
| Main-Sequence-ERP | `develop-erp-frontend` | `engineering/architecture/` or the owning UI module under `engineering/` |
| MainSequenceERPAPI | `develop-erp-api` | `engineering/<module>/adr/` or `engineering/architecture/adr/` |
| ERPConnectorBase | `develop-erp-connector-base` | `docs/adr/` for new framework decisions, with links to existing proposals |
| GoogleConnector | `develop-google-connector` | `docs/adr/` |
| BankingConnectors | `develop-banking-connectors` | `docs/adr/` |

Each repository maintains its own protocol and template. Use linked GitHub issues for work owned elsewhere, including updates to another project's guidance. Do not synchronize sibling checkouts. The framework's distributed `build-erp-connectors` skill and SDK-managed namespaces remain separate. The new files become available to collaborators and the GitHub template picker after they reach the relevant default branch.

## Ontology and boundaries

Follow the [ERP relationship map](../../docs/relationship-map/index.md) and the [host decision](connector-subapplications-adr.md). The map describes business relationships. A deployment record, an external account and an ERP business object serve different purposes.

| Boundary | Authoritative facts and identities | What to avoid |
| --- | --- | --- |
| Main Sequence and ERP Settings | The platform establishes caller, workload, branch and Environment. ERP owns installation identity, module activation, permission and admission. Connector deployment metadata can change while the installation persists. | Treating a visible menu, installation switch or manifest as an account grant or posting authority. |
| ERPConnectorBase and provider apps | Libraries provide registration, transport, embedding and migration checks. Provider apps own accounts, consent, source reads, evidence and retry state. | Putting provider-specific operations in the shared packages or storing accounting records in a connector. |
| Directory and People | A Party represents a Person or organization. Supplier and customer are roles. A Person can have several emails. One normalized address belongs to one Person per Environment. Workspace customer and user IDs identify a source link. People owns employment for a Person and operating company. | Equating a Google account with employment, overwriting an ERP identity on resync or inferring an employment end date from inactivity. |
| Operating company and buyer | An operating company references a business entity. A roster uses the selected or default company. Finance Inbox retains its saved company for expense attribution. A unique eligible company match on the printed buyer takes the vendor-bill route. | Creating a subsidiary for a personal buyer, assuming the default company was printed on a document, or treating an employee link as evidence of who paid. |
| Google and Finance | Google selects and verifies the original, cites extracted facts and owns pending questions. ERP owns the shared schema. Finance confirms and retains the original with a bill or expense. Purchasing owns order and receipt checks. | Converting an amount into a purported printed price, marking a draft paid from a notice or completing before Finance confirms. |
| Banking and Finance | A bank observation can repeat. A stable booking identifies a movement. A payment records an accounting event. An allocation applies an amount to a bill. Finance owns those records and postings. | Treating registration, allocation and settlement as equivalent, or allowing AI to authorize a posting. |

Architecture changes to these identities, relationships or transitions require a new or amended ADR before implementation. Existing behavior can be restored by citing the current decision. A change to a supplier-bill line's meaning affects the shared projection, Finance calculation, UI display and [Finance relationships](../../documentation/finance/relationships.mjs). A documentation typo does not need a new ADR.

## Issues and dependencies

The links below point to issues verified open under the corresponding `main` branch on 13 December. The issue service checked registered issues per branch. Repository-wide GitHub search returned HTTP 422, so coverage of issues created outside that service is incomplete.

| Work | Evidence and proposed sequence | Tracking |
| --- | --- | --- |
| Preserve printed bill amounts | A real four-line invoice still required four unit prices after the due-date fix. Finance should first define how observed amounts and tax basis reconcile. Google can then adopt the contract and prove the exact original survives. | [MainSequenceERPAPI #12](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/12) → [GoogleConnector #6](https://github.com/MainSequenceCorp/GoogleConnector/issues/6) |
| Posting eligibility | Gmail creates drafts. Banking matches posted bills. Decide eligibility, authority, exception handling and reversal in Finance before automating anything. | [MainSequenceERPAPI #13](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/13) |
| Late bills | The local Banking workflow treats unallocated as terminal. Define a bounded way to revisit an authorized debit when a bill becomes eligible, preserving prior manual decisions. | [BankingConnectors #1](https://github.com/MainSequenceCorp/BankingConnectors/issues/1) |
| Employee expense settlement | A real expense retained its original and the Person was linked later. Define payer evidence, company liability and reimbursement separately from registration. | [MainSequenceERPAPI #14](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/14) |
| Saved review freshness | Four reviews represented two invoice numbers. Two deliveries of one invoice showed different outstanding questions after a recheck. Revalidate safely without resetting mailbox progress. | [GoogleConnector #7](https://github.com/MainSequenceCorp/GoogleConnector/issues/7) |
| Runtime alignment | A separate local API checkout lacked vendor-directory, vendor-assignment, vendor-candidates and vendor-settlement operations. Verify the running API before declaring affected workflows available. | [Main-Sequence-ERP #3](https://github.com/MainSequenceCorp/Main-Sequence-ERP/issues/3) |
| Documentation and compatibility | Google ADRs 0002, 0004 and 0005 retain old due-date examples. Banking instructions describe revision 0007 while the local vendor work introduces 0008. Track reproducible versions across the stack. | [GoogleConnector #8](https://github.com/MainSequenceCorp/GoogleConnector/issues/8), [BankingConnectors #2](https://github.com/MainSequenceCorp/BankingConnectors/issues/2), [Main-Sequence-ERP #4](https://github.com/MainSequenceCorp/Main-Sequence-ERP/issues/4) |
| Connector lifecycle | ERP ADR 0009 and the Base proposal distinguish today's switch from proposed activation generations, API version reporting and job admission. Establish the ERP contract before introducing shared client support. | [MainSequenceERPAPI #15](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/15) → [ERPConnectorBase #1](https://github.com/MainSequenceCorp/ERPConnectorBase/issues/1) |

## Automatic reconciliation follow-up

13 December 2026 · The [local integration record](connector-compatibility.md#results-on-the-live-local-services)
supersedes the earlier uncertainty about the original documents and printed
amounts. The replay confirmed two distinct bills, their duplicate deliveries
and a restored expense original. It did not establish a successful settlement.

The [Finance ADR](../finance/imported-bill-reconciliation-adr.md) and
[Business Directory ADR](../base/merchant-supplier-adr.md) cover the local
presentation. The [standalone workflow](../finance/reconciliation-workflow.svg)
uses business responsibilities so each source can change independently.
The owner issues carry the requested decisions and diagrams for their own
guides. Each owner publishes its contract before dependent work resumes.

| Priority | Independently verifiable result | Owner issue |
| --- | --- | --- |
| P0 | A verified bill posts once under an authorized company policy, or remains a draft with a reason. | [ERP API #13](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/13) |
| P0 | Legal supplier evidence resolves without conflating a brand with a legal entity. | [ERP API #16](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/16) |
| P0 | An authorized change to a scoped merchant mapping preserves the original movement and history. | [Banking #3](https://github.com/MainSequenceCorp/BankingConnectors/issues/3) |
| P0 | Posting or changed evidence triggers a bounded recheck of affected open debits in either arrival order. | [Banking #1](https://github.com/MainSequenceCorp/BankingConnectors/issues/1) |
| P1 | Finance evaluates independently corroborated recurring charges without a trusted invoice reference. | [ERP API #17](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/17) |
| P1 | The supplier facts, original and citations survive first delivery, duplicate and system recheck. | [Google #9](https://github.com/MainSequenceCorp/GoogleConnector/issues/9) |
| P1 | Bounded AI assistance can suggest a payment match or abstain without authorizing settlement. | [Banking #4](https://github.com/MainSequenceCorp/BankingConnectors/issues/4) |
| P1 | Finance displays effective posting policy and reasons. | [ERP frontend #5](https://github.com/MainSequenceCorp/Main-Sequence-ERP/issues/5) |
| P1 | Users can distinguish a mapping correction from consolidating duplicate organizations. | [ERP frontend #6](https://github.com/MainSequenceCorp/Main-Sequence-ERP/issues/6) |
| P1 | Operators see why a debit is open and can confirm a payment and allocation after settlement. | [ERP frontend #7](https://github.com/MainSequenceCorp/Main-Sequence-ERP/issues/7) |

Keep the observed case as a negative control. A debit with an equal amount
but conflicting identity and missing proof stays unmatched. A positive test
needs a verified supplier, an eligible posted bill and independent payment
evidence. The absence of an equal debit for another bill must never create
a payment. No shared framework change is required by these decisions.

## Six rules for automatic reconciliation

The [six-rule ADR](../finance/automatic-reconciliation-rules-adr.md) keeps
financial decisions independent of the software that supplies the evidence.
These P0 issues cover the responsibilities that remain after the earlier
posting, source and bank checks. The user-facing controls are documented in
[Bank reconciliation](../../docs/finance/bank-reconciliation/index.md#set-up-recurring-matching).

| Rule | Responsibility | Owner |
| --- | --- | --- |
| C | Check an issuer against an independent legal authority or an active authorized assignment. | [ERP API #18](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/18) |
| D, G, I | Resolve scoped observations to one supplier. Preserve the original observation and reject a weak descriptor. | [ERP API #19](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/19) |
| E | Continue posting when proof arrives late only under the original valid authorization. | [ERP API #21](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/21) |
| G, I | Resolve a merchant before registration and reconsider the retained movement after a correction. | [Banking #5](https://github.com/MainSequenceCorp/BankingConnectors/issues/5) |
| K | Match independently authenticated payment identifiers and respect holds, scope and revocation. | [ERP API #20](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/20) |
| K | Supply only explicitly supported facts cited from the invoice original. | [Google #10](https://github.com/MainSequenceCorp/GoogleConnector/issues/10) |
| K | Supply supported bank evidence, report missing provider capabilities and recheck saved debits. | [Banking #6](https://github.com/MainSequenceCorp/BankingConnectors/issues/6) |
| C–K | Show posting, assignment and evidence decisions. Manage scoped rules and verify actual payment and balances. | [ERP frontend #8](https://github.com/MainSequenceCorp/Main-Sequence-ERP/issues/8) |

## Confirm the supplier once and review each payment

13 December 2026 · Proposed. The [Directory alias decision](../base/merchant-supplier-adr.md#confirm-a-merchant-alias-once)
and [Finance confirmation path](../finance/automatic-reconciliation-rules-adr.md#manual-confirmation-of-the-5725-match)
extend the six rules. The [existing workflow](../finance/reconciliation-workflow.svg)
shows where the two decisions occur.

**Observed.** The short merchant had one saved booking. The legal issuer
had two bills. The €57.25 booking had remittance text but no fingerprint,
counterparty name or trusted reference. The current decision can show the
related draft. The manual editor still requires the operator to assemble
the allocation. The [November verification](connector-compatibility.md#six-rule-replay-on-13-december-2026)
did not change either supplier or post a payment.

| P0 owner issue | Independently verifiable result |
| --- | --- |
| [ERP API #22](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/22) | Confirm an exact merchant alias once in the chosen account and company. Reuse it for a later observation without a fingerprint. Revocation stops reuse. |
| [Banking #7](https://github.com/MainSequenceCorp/BankingConnectors/issues/7) | Resolve later bookings and refresh affected saved debits without another bank pull or an automatic payment request for a manual proposal. |
| [ERP frontend #9](https://github.com/MainSequenceCorp/Main-Sequence-ERP/issues/9) | Make the scope visible at confirmation. Return to the debit and show the saved supplier. Preserve the separate merge and movement correction actions. |
| [ERP API #23](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/23) | Propose the only qualifying full allocation and revalidate the operator's confirmation atomically. Preserve the independent automatic evidence test. |
| [ERP frontend #10](https://github.com/MainSequenceCorp/Main-Sequence-ERP/issues/10) | Show posting requirements first. After posting, propose €57.25, support cancellation and verify one payment, one full allocation and zero remaining after confirmation. |

The assignment and proposal use the existing Directory and Finance
boundaries. Mail extraction and the shared connector framework require
no new responsibility. The API and Banking issues request amendments to
their owners' ADRs, diagrams and published contracts before implementation.

## How to verify the next change

1. Confirm the assigned checkout, installed package and published service contract. Check the target operation through an authorized API.
2. Reproduce with sanitized inputs. Reuse or request the owning issue, link it by full name and block only dependent work. Each owner implements and closes its own issue. Verify the published result from the local checkout before resuming.
3. For an architecture change, record alternatives, scope and excluded work, before/after ontology, API availability, compatibility, failure handling and rollback. Use orange only for model calls in workflow diagrams. Keep deterministic validation, authorization and commits explicit.
4. Verify a positive case, denial or conflict, retry and the authoritative result. On a permitted real run, compare the stored document privately. Publish a pass/fail comparison without source material.
5. Update decision status, guides and map together. Record what was actually tested, the implementing revision and any remaining release gates. Local verification, merging and hosted deployment are different milestones.
