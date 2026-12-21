# From evidence to a verified change

Use the repository's [engineering issue template](../../../../../../../.github/ISSUE_TEMPLATE/engineering-change.md) for both GitHub and broker-authored issues. The broker expects the filled Markdown body without template frontmatter or prompts. Respect the requested scope. Analysis, drafting, creating an issue, implementing, publishing and closing are separate actions.

## Repository scope

Verify the assigned root and origin before any work. The [root instructions](../../../../../../../AGENTS.md) allow read-only inspection of other repositories locally or through authorized remote tools. Record the source revision and relevant local changes separately from runtime evidence. Keep changes and execution in Main-Sequence-ERP. Use the owner table to route requests for external work. Use only published contracts, released packages and authorized APIs for integration.

For each dependency, find the owner's issue or file it when authorized. Include a redacted reproduction, observed and expected results, the interface or artifact required and testable acceptance criteria. Link it as `Blocked by owner/repository#number` in the local issue. If filing is unavailable, retain a draft and identify the blocker. Keep independent work moving. The other owner is responsible for its ADR, implementation, tests, release and closure. An issue closed elsewhere is insufficient evidence of availability. Verify the published result here before unblocking and resolve only this repository's own issues.

## Route by the decision that must change

Trace the local UI event, request and observable API result. Use versions reported by the running services and record unavailable evidence explicitly. A visible symptom may belong to a different owner.

| Decision or evidence | Repository in MainSequenceCorp |
| --- | --- |
| ERP record definitions, shared mail schema, access policy, admission, validation, writes, transaction boundaries and migrations | MainSequenceERPAPI |
| ERP navigation, screens, host configuration modal, local launcher, user guides and relationship map | Main-Sequence-ERP |
| Reusable manifest, registration client, browser transport, embedding helpers, migration guards and authoring distribution | ERPConnectorBase |
| Google grants, provider reads, roster paging, model calls, extraction, original selection and private review progress | GoogleConnector |
| Bank grants and reads, booking identity, merchant interpretation, reconciliation scheduling and match proposals | BankingConnectors |

Keep one issue per independently verifiable outcome. When a producer and consumer both change, give each its own acceptance test and link the dependency with its full repository name. Keep a single authoritative decision with the owner. Never copy an ERP rule into a provider to work around an API constraint.

## Establish evidence and file the issue

1. Confirm the repository remote, current branch and local revision. Distinguish committed source, uncommitted changes, the running build and the target Environment. Include the relevant version pair for integration defects. Never imply local edits exist at a linked commit. A path and symbol explicitly identified as local are preferable to an incorrect permalink.
2. Search open and closed issues by outcome, errors and owner, including referenced dependencies. Check registered issues with the exact branch and follow pagination. That list omits externally created issues. Supplement with repository search when available and disclose limits. Reuse an existing match and propose adding material evidence if needed.
3. Capture the smallest safe reproduction, expected and actual behavior, effect on users, observable source and receiving state. For proposed work, cite the design or capability gap and label the scenario unexecuted. Separate evidence from diagnosis. Replace identifying details with synthetic values. Exclude credentials, mailbox content, originals, personal data, bank details, prompts and private logs. Inspect links and screenshots for leaks.
4. Use the installed Main Sequence GitHub Issues skill where available. For a local issue, verify this checkout with `mainsequence code-repository current --debug --json`. For an external dependency, verify the owner, branch and exact `code_repository_branch_uid` through authorized issue-service or platform metadata without changing checkout. Never reuse the local UID for another project. If the binding cannot be verified, stop filing and keep the draft. Use the verified target UID for `github_issue.list` and, when authorized, `github_issue.create`, with a stable idempotency key for the exact creation. The broker adds branch provenance. Keep the issue UID distinct from the GitHub number. Never substitute a repository UID or request credentials.
5. On uncertain submission, reconcile with the returned operation UID through `github_issue_operation.get` or inspect the registered list before any retry. Never blindly resubmit. Verify `github_issue.get` against repository URL, title, body, state, branch, observed head and visible branch context. Return the URL. If access or binding is missing, preserve the draft and report the exact limitation.

## Decide whether an ADR is required

Write a new architecture decision record or a dated amendment **before implementing an architectural change**. This includes new or changed primitives, identity resolution, ownership, cardinality, state transitions, permissions, trust or AI boundaries, persisted evidence, transaction or retry semantics, shared contracts and deployment topology. A correction that restores an accepted contract, a copy edit or an internal refactor with unchanged behavior can cite the existing decision and explain why it still applies.

Use the local ADR location in the skill. Request other owners’ decisions via their issues. Inspect the next available identifier and prior decisions. Amend a still-valid decision when refining it. For a replacement, link both directions and retain the superseded rationale. Record status honestly. A proposal is not approval, implementation or rollout.

### Decision record outline

- **Context and scope** — Link the issue, observable evidence, decision owner, intended outcome, excluded work, viable alternatives and consequences.
- **Ontology** — For each changed concept give its definition, canonical owner, stable identity, scope, cardinality, optional links and lifecycle. Distinguish source evidence, inferred facts, ERP records and accounting effects. Include a before/after relationship or workflow diagram for changed handoffs. Label direct model calls in orange and show deterministic checks and exception paths separately.
- **Contracts** — Identify caller, actor, method, path, schema, version and result. Mark each operation existing, proposed or verified against a named runtime. Document permissions, tenant and company scope, confirmation, idempotency, duplicate handling, failures and recovery where relevant.
- **Delivery** — Record migrations, compatibility, adoption order, rollback, acceptance tests, documentation and remaining unknowns. For ERP model or meaning changes, track the map in the frontend issue and update it here against the published API contract. For storage-only changes, record the map review and why relationships remain accurate.

## Verify and report

Run only frontend tests. Verify the handoff against a compatible published interface or released fixture. Obtain any missing producer-side verification through its issue. Before local data mutation, confirm a ready MetaTables SQLite runtime and the expected local DataSource. Use isolated data for mutation tests. With permission for a real run, use the normal UI, API or job and read back the receiving record. Keep fixtures and real-provider evidence separate. Never change data just to produce a passing demonstration.

Record the revision, checks run, exact result, untested paths and rollout status. Update affected ADRs, guides, contracts and examples. Link the implementing commit and verification when authorized to update or close the issue. Respect the issue's completion criteria and target branch. A local commit alone does not establish a deployed fix. Obtain explicit approval after local verification before a deployment-triggering push, tag or workflow.
