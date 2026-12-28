# ERP and connector compatibility record

## 21 December 2026 · Connector screen checks

These results cover local working copies and simulated browser sessions.
They do not establish a release or deployment.

| Dependency | Local artifact | SHA-256 |
| --- | --- | --- |
| Browser, ERP and both sites | [Base 0.1.4](../../vendor/dev-mainsequence-erp-connector-base-0.1.4.tgz), Command Center SDK 0.5.19 peer | `9e80253266d55c30745207b4c7bc85e128c530e4516367f3f42e8c61ab6e782e` |
| Provider guidance | Base 0.1.9 Python wheel with `build-connector-ui`, 16 patterns and six example compositions | `63aadc1f1b61d9611bf3d320e7aa00b8219ff760e9350eda6418066ba79d2c84` |

ERP on `8e995ac` plus local edits passed 77 unit tests on Node 24 with
`CHOKIDAR_USEPOLLING=1`, the SDK theme audit, documentation checks and the
integrated production build. An isolated copy of the connector changes
without concurrent feature work passed its 58 unit tests, documentation
checks, production build and the browser cases below. The staged application
and field CSS passed the SDK audit. Auditing all staged CSS also flagged
the existing `currentColor` border in `src/erp/finance/bank-reconciliation.css`
at line 28, outside this change. With a frontend-only Vite origin in
`ERP_SETTINGS_TEST_ORIGIN`, run these Playwright scripts from the ERP root.

- `tests/application/connector-controls.live.mjs --fixture` checked both
  themes at 320, 375, 768 and 1280 px. With two navigation rails, the
  768 px viewport left about 282 px for the list. The original table
  clipped Configure. The stacked layout keeps the action in the list.
- `tests/application/connector-catalog.browser.mjs` covered manager and
  operator access, missing sites, search with no results, activation,
  closure on revocation and focus return. `erp-settings.browser.mjs`
  covered settings and the embedded configuration route on phone and desktop.
- `tests/application/erp-host-session.browser.mjs` takes the production
  output directory and documents the required build variables. It exercised
  a simulated trusted host and an independently bundled [Base test site](../../tests/application/fixtures/connector.tsx).
  Denial and invalid launch origins prevented navigation. A failed
  attachment released its launch. Retry created a fresh one. An unsubmitted
  value survived the switch from Quartz Light to Space and English to
  Austrian German. The SDK locale and document language changed, help
  dismissed inside the dialog and loss of the user hid the draft.

The repositories’ owners verified their own working copies separately.
Browser checks used synthetic data. Widths here refer to each child
viewport and exclude the ERP dialog.

| Checkout and baseline | Local result |
| --- | --- |
| Base `155f665` | At 320 px the plain example retained 290 px for its table and 262 px for its input. The layout check rejected the intentionally nested tab and card. |
| Google `b7229fc` | Workspace users retained 256 px for the settings field at 320 px. The SDK verifier reported no warnings at six sizes in both themes. |
| Banking `c7c1c89` | Account navigation, inline date selection and the reconciliation list passed the six-size, two-theme fixture. Statement preview and simulated hosted startup passed separately. |

The [screen review](connector-screen-patterns.md) records the original
nesting. For release verification, record the published checksums and
each deployed site revision. Repeat the host and provider checks against
an authorized installation, including `connector-embed.browser.mjs`.
Do not treat simulated credentials as evidence of live provider access.

## Earlier integration record

**13 December 2026 · [ERP #4](https://github.com/MainSequenceCorp/Main-Sequence-ERP/issues/4) remains open.**
The frontend package and catalog checks below pass. A compatible set of five
released revisions has yet to be verified. The [host decision](connector-subapplications-adr.md)
allows each connector to ship independently. Check the interfaces each caller
uses, including its own package pins.

The [shared connector field and action checks](connector-form-controls.md)
track the host separately from the Connector Base release and the two
embedded configuration sites.

On 14 December 2026 the local working copy on `main` at `8e995ac`
passed the catalog checks at 320, 375, 768 and 1280 pixels in both themes
with Connector Base 0.1.3. Desktop dismissal returned focus to each
Configure action. The checks exercised search, switch help and contrast
without changing connector settings. The [Finance checks](../finance/README.md#shared-status-fields-and-posting-settings--14-december-2026)
also used saved local records with writes blocked. Verification inside the
two embedded forms is pending the shared package and site releases.

## Local integration with the released mail contract

On 13 December 2026, the ERP API owner published the private
[mail contract 0.1.6](https://github.com/MainSequenceCorp/MainSequenceERPAPI/releases/tag/erp-mail-contracts-v0.1.6)
for [API #12](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/12).
The SHA-256 of the downloaded wheel matched the release's `SHA256SUMS`
(`b3e978e314cbac3c3eb5b7aa044c34c85fcbfb59cdc662493d40362d152c5959`).
The package version changed while the wire version stayed at `1`.
[GoogleConnector #6](https://github.com/MainSequenceCorp/GoogleConnector/issues/6)
used this published wheel locally. The package release did not deploy the
ERP API or either connector.

The local run used the existing main-branch sign-in, a ready SQLite runtime
and the configured ERP DataSource. The serving API reported all four Banking
operations. The owners verified Finance `0011`, Settings `0009`, Google OAuth
`0009` and Banking `0008`. The real Inbox enrollment had PDF access, an
operating company and the approved Sol 6.2 model through Codex OAuth.
The existing live bank connection had read coverage for the full calendar month.

The vendor bill editor follows the published Finance `InvoiceUpdate` contract.
It preserves the printed line amount, its net or gross basis, and any missing
quantity or unit price when loading a saved draft. The Finance relationship
map clarifies the two pricing methods. Both still describe a line on a bill
or invoice, so the existing relationships and ownership stay the same.

### Verify the November handoff

1. Compare the active DataSource to the saved local configuration. Record the
   Inbox checkpoint, selected company, grant and model, and the starting bills,
   expenses, payments and movements. Keep identifiers and digests private.
2. With the operator's authorization, call the enrolled GoogleConnector's
   `POST /api/connector/v1/mail-import/finance-inbox/replay/` with
   `{"month":"2026-11","timezone":"Europe/Vienna"}`. Use a single caller.
   Continue sequentially while `more` is true. Reconcile uncertain outcomes
   before retrying. Check `deferred`, open issues and each event receipt.
   The window selects the time Gmail received the message. Keep the date
   printed on the invoice even if it falls in a different month.
3. Compare each receipt with the correct Finance collection and detail.
   Compare the hash of the downloaded document to both its Finance metadata
   and Gmail source. A document link alone does not establish that the bytes
   are available. Confirm that duplicate deliveries do not create extra
   records and the ordinary Inbox checkpoint stays unchanged.
4. Check only November bookings using the existing Banking enrollment.
   Compare eligibility with Finance movement, payment and allocation state.
   Record a skipped, unallocated or review result separately from settlement.
   Never change posting policy or assert employee funding for a test.

### Results on the live local services

| Check | Result on 13 December |
| --- | --- |
| Inbox and inference | The full Inbox window completed without a deferred item. The first pass left previously saved price questions open. After the connector fix, the versioned review operation rechecked the same events against their original PDFs with Sol 6.2 through Codex OAuth, with no supplied accounting answers. The review queue cleared and the normal checkpoint and schedule were unchanged. |
| Finance | The first delivery of each distinct invoice produced a draft. Each duplicate returned `already_exists` with the original bill ID. Net line amounts and tax matched the originals, with blank due dates and no inferred unit prices. |
| Original documents | An existing expense initially had metadata but returned HTTP 404 on download. Receipt-guarded replay restored its original without changing the expense version or employee. Gmail and Finance hashes matched for every delivery. Browser downloads matched the same hashes. |
| Banking | Existing live connection history covered November. Checked the saved movements against Finance and requested candidates for each identified debit. No posted candidate or eligible automatic match was present. A positive payment, allocation and settlement remain unverified. No new bank sync or policy change took place. |
| Frontend | The two configuration dialogs opened in ERP. Chrome showed the saved records and printed amounts at desktop and phone widths. The production build and the guide and relationship-map checks passed. No operator edited or submitted the drafts for this check. |

These are local results with working-tree changes and the released wheel.
Clean-build reproducibility for all five repositories, a fresh bank pull and
hosted rollout remain outside this run.

### Follow-up on Base 0006 and Finance 0012

The [ten owner issues](erp-connector-development-gaps.md#automatic-reconciliation-follow-up)
add a separate policy decision, scoped supplier assignments and reconsideration of
saved debits. On the local services, check readiness and the exact operation
schemas before calling them. The original November Inbox enrollment replayed
423 messages in 36 pages, with five distinct events and no deferred items.
Four vendor deliveries resolved to two existing drafts dated 31 October.
The fifth event retained its employee link and original expense document.
All three downloads matched the source digests through the API and browser.
No new review, duplicate, checkpoint change or scheduling change occurred.

For the two legacy drafts, the source check first returned a buyer conflict.
Both billing blocks printed a contact above an organization. After selecting
the exact organization line, the existing Directory lookup identified the
saved operating company on both documents. Each primary event returned
`ready` and then `already_exists` with a confirmed proof. Finance reported
`system_recheck`, complete evidence and proof version 1. Both bills kept
version 2 and the same original, accounting terms and unpaid balance.
The posting previews still reported manual policy version 0. Directory
verification of the supplier remains separate from the source check.

The existing live account ran `reconsider/` in `reconcile` mode for
1–30 November. The account's automatic enrollment stayed on. The connector
verified all 14 registrations against Finance. Eleven debits had provisional
suppliers, two had an unassigned merchant and one item was a credit.
All 13 debit explanations and the refresh action were checked in the UI.
The two unassigned debits offered no shared supplier correction. One debit
equalled a draft balance but had a different merchant and no trusted
reference. No equal debit existed for the other bill. No payment, allocation,
movement version or bank evidence changed. There was no new provider pull
and no Banking model call. No posted candidate qualified for settlement.

These observations verify the unresolved case. An authorized posting,
supplier correction, independently corroborated match, retry after a lost
response and reversal still need qualifying real cases. No test transactions,
policy changes or merchant approvals were introduced.

The read-only browser check in
[`import-reconciliation.live.mjs`](../../tests/erp/finance/browser/import-reconciliation.live.mjs)
uses a loopback `FINANCE_BROWSER_ORIGIN`, a real `FINANCE_DRAFT_UID` and
`FINANCE_DEBIT_DATE`. Select an imported draft under manual posting with a
same-value booked debit, provisional merchant and missing trusted reference
on the first page of the selected account. The test follows the bill,
debit and Directory links on desktop and phone. It blocks Finance writes
and does not request a posting preview.

### Six-rule replay on 13 December 2026

The [eight P0 issues](erp-connector-development-gaps.md#six-rules-for-automatic-reconciliation)
were checked against local working copies and the running API with 444 paths.
This run used the real November Inbox and the live account's retained bookings.
It did not introduce new records to exercise a positive result.

- Google completed 36 pages and 423 messages in the Vienna calendar month.
  Five receipts identified two bills and one employee expense. Each of the
  three originals downloaded from Finance matched the source digest. Both
  repeated bill deliveries were recognized. No deferred page, pending
  review, enrollment change or regular checkpoint change was observed.
- Both primary bill receipts returned `no_qualified_identifier` for recurring
  payment evidence. The invoice originals and accounting terms were verified
  independently of that result. Both bills remained at version 2 with source
  proof version 1. Finance returned `automatic_at_receipt=false`,
  `explicit_recheck_required` and manual policy version 0. No posting was
  executed from a preview.
- The €57.25 bill dated 31 October had one equal debit on 2 November.
  The merchant descriptor came from remittance text. The issuer and merchant
  remained distinct, provisional records. Directory reported
  `independent_evidence_missing` and no configured issuer authority.
  The sole suggested link was based on amount. Finance reported
  `supplier_unverified` for the debit and `supplier_mismatch` for the draft.
- Banking ran `reconsider/` in `reconcile` mode with the existing automatic
  enrollment and no model calls or new bank pull. All 14 registration and
  Finance checks passed. Eleven debits had provisional suppliers. Two other
  rows returned `stale_review` in Banking and `unassigned_merchant` in
  Finance. The last row was a credit. All original movement versions and
  evidence were unchanged. No item was eligible for a payment.
- The €57.25 debit had no trusted reference. Its adapter reported
  `bank_proof_unsupported`. The recurring rule and source opt-in were off.
  No payment or allocation was recorded. The bill remained a draft with
  €57.25 outstanding. The €553.35 draft had no equal debit.

The desktop and phone showed the manual posting decision, the masked rule
scope, missing evidence and zero linked allocations. Cancelling an exclusion
left the debit unchanged. The local [rule controls](../../docs/finance/bank-reconciliation/index.md#set-up-recurring-matching)
do not confer permission to activate them on a live account.

**Open verification.** The bank adapter lacks authenticated recurring proof
for this booking. At the time of this run, bank-side proof submission
was incomplete. The [Banking #6](https://github.com/MainSequenceCorp/BankingConnectors/issues/6)
owner later reported local implementation and contract checks. That path
was neither restarted nor exercised against Finance. This booking still
lacks supported proof. The [manual confirmation proposal](../finance/automatic-reconciliation-rules-adr.md#manual-confirmation-of-the-5725-match)
addresses a separate workflow.
No qualifying authorized live example was available to verify a rule change,
automatic posting, allocation, reversal or recovery from a lost response.
The [acceptance cases](../finance/automatic-reconciliation-rules-adr.md#recovery-rollout-and-acceptance)
remain the release criteria.

## Earlier isolated frontend checks

The host check used local files on `main`, Node 24.24.0, in-memory responses
and isolated loopback HTTP fixtures.
It used no live Environment, DataSource, provider or hosted release. External
observations come from [ERP #4](https://github.com/MainSequenceCorp/Main-Sequence-ERP/issues/4)
and the [12 December investigation](erp-connector-development-gaps.md#issues-and-dependencies).

| Component | Source and package evidence | Limits |
| --- | --- | --- |
| Main-Sequence-ERP | `b8826db46d478b159e5f960630c05a6770f135f5`, package `0.1.8`. The inputs to the catalog check match this commit. | The working tree also contains local Workspace enrollment, Finance expense and settlement changes and launcher changes. These features cannot be attributed to this commit. |
| MainSequenceERPAPI | Source revision, serving build, mail schema and applied module heads unknown. | The observed local API lacked four vendor operations. A fresh runtime check is required. |
| ERPConnectorBase | Source revision unknown. Frontend archive `0.1.3` matches the locked SHA-512 and its Command Center SDK peer `0.5.19`. | This verifies the JavaScript dependency only. The Python consumer pins below may differ. |
| GoogleConnector | Revision unknown. Three commits ahead of the tracked branch at inspection. Local mail contract `0.1.5`, Base Python `0.1.8`. | Reproducibility of the mail dependency, applied schema, inference and serving API/site revisions unknown. |
| BankingConnectors | Revision unknown. One commit ahead at inspection. Base Python `0.1.7`. | Instructions referenced migration `0007` while local vendor work introduced `0008`. Applied head and serving API/site revisions unknown. |

The inspection also reported uncommitted changes across the projects. The
connector IDs in [local settings](../../config/erp/local-checkouts.json) are
development values. Use actual deployment evidence for the target Environment.

## Reproduce the frontend checks

From the assigned frontend root with Node 24, record `git rev-parse HEAD` and
`git status --short`. Run the following against the recorded revision. The diff
must be empty for the named inputs. The fixture mocks registration and makes
no network calls.

```sh
git diff --exit-code HEAD -- package.json package-lock.json vendor/ \
  src/app/connector-embed.ts src/app/erp-settings-api.ts \
  scripts/erp/crm/local-connectors.mjs tests/application/erp-settings.test.ts
node tests/application/erp-settings.test.ts
node --input-type=module <<'JS'
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
const read = path => JSON.parse(readFileSync(path, "utf8"));
const key = "@dev-mainsequence/erp-connector-base";
const lock = read("package-lock.json").packages;
const entry = lock["node_modules/" + key];
assert.equal(read("package.json").dependencies[key], entry.resolved);
assert.equal(entry.resolved, "file:vendor/dev-mainsequence-erp-connector-base-" + entry.version + ".tgz");
const bytes = readFileSync(entry.resolved.slice(5));
assert.equal("sha512-" + createHash("sha512").update(bytes).digest("base64"), entry.integrity);
const sdk = "@dev-mainsequence/command-center-sdk";
assert.equal(lock["node_modules/" + sdk].version, entry.peerDependencies[sdk]);
console.log(key, entry.version, "integrity OK,", sdk, entry.peerDependencies[sdk]);
JS
```

All 13 [settings tests](../../tests/application/erp-settings.test.ts)
passed, including versioned activation, restricted discovery, disabled surfaces
and Banking registration with Finance required. Archive integrity and SDK peer
checks passed. This establishes a repeatable frontend fixture baseline. A clean
build of all five components and deployment verification are still outstanding.

### Detect an incompatible Banking API

Use the [ERP #3](https://github.com/MainSequenceCorp/Main-Sequence-ERP/issues/3)
checks in the working tree. Run the fixture first. Use the second command only
with an authorized, already running local ERP API on its actual port.

```sh
node --test tests/application/erp-banking-readiness.test.ts
node scripts/erp/crm/check-banking.mjs 38641
```

For active, accessible Finance, check the following POST operations under
`/api/finance/v1/bank-movements/{movement_uid}/reconciliation/`.

| Scenario | Required operations | Expected result |
| --- | --- | --- |
| Finance with Banking off | `vendor-candidates/`, `vendor-settlement/` | Check both for users with `finance.post`. Skip for viewers without posting access. |
| Finance with Banking on | Both above plus `vendor-directory/`, `vendor-assignment/` | All four methods and routes must be present. |
| Deliberately incompatible fixture | Banking on, all four absent despite successful health and bootstrap | List all four operations and withhold the full readiness message. Leave unrelated modules available. |

**Local fixture results, 13 December 2026.** Both the compatible and older
contracts passed their expected checks, including the CLI exit status and the
launcher's readiness summary. Standalone Vite started and served the ERP
page on both contracts, reporting all four missing operations on the older
fixture. A GET-only operation failed the POST check.
Denied, malformed, redirected and timed-out responses produced unverified
status. The [browser fixture](../../tests/application/connector-catalog.browser.mjs)
passed connector activation, operator access and independent Finance vendor
settlement on desktop and phone. The configured local ERP API on port
`38640` refused connections. The read-only check exited with 1 and reported
unverified. Neither a live settlement nor a multi-service launch was performed.

Route presence alone leaves permissions, accepted payloads, database schema
and transaction behavior unverified. Distinguish missing operations from an
unreadable contract or disabled module. Never use a settlement write as a probe.

## Verify a candidate set

For each run, copy the five rows above and replace observations with each
owner's evidence. Record the date, Environment, local or hosted mode, source
SHA, clean build status, release and serving revision for each site and API,
package versions and digests, published schema versions, and expected versus
applied migration heads. Link owner evidence through GitHub issues. Leave any
unknowns explicit. Use a clean frontend build plus published dependencies and
authorized services. Do not start a launcher that accesses sibling projects.

- **Google.** Verify the [installation and grant](../../docs/crm/google-workspace/set-up-google-access.md),
  matching mail schema, and an approved credential for bounded direct model
  inference in this Environment. Record a successful connector-side inference
  check with the selected model and authentication mode. A healthy ERP assistant
  cannot establish that capability. The requested Sol 6.2/Codex OAuth path
  without an Agent is tracked in [GoogleConnector #4](https://github.com/MainSequenceCorp/GoogleConnector/issues/4).
- **Banking.** Require the owner to confirm the vendor schema head for the
  selected release, a fresh install and an upgrade from `0007` through `0008`
  for the version introducing that change. Confirm the applied head before
  running vendor workflows. See [BankingConnectors #2](https://github.com/MainSequenceCorp/BankingConnectors/issues/2).
- **ERP.** Verify the enabled modules, installation, operator access, matching
  company scope and published operations. Before any authorized local test
  writes, confirm ready, active MetaTables local SQLite with the expected
  isolated DataSource. Stop on mismatch. Use synthetic data for retries.

Record pass, fail or blocked for each row **separately** for fixtures, local
real-provider runs and hosted checks. The following are acceptance checks,
pending for a clean five-component set.

| Boundary | Positive case and read-back | Failure or repeat check |
| --- | --- | --- |
| [Configuration](../../docs/base/connectors/index.md) | Open each enabled approved site, verify its origin and delegated session, then close and check focus. | Denied access or an unexpected origin must prevent launch. Switching off closes the frame and preserves ERP records. |
| [Mail to Finance](../finance/README.md#gmail-employee-expense-drafts) | Reload the correct company’s [vendor bill](../../docs/finance/invoices/index.md) or [employee expense](../../docs/finance/employee-expenses/index.md). Compare the downloaded original privately against both the source bytes and the stored digest. | Replay the same delivery after an uncertain result. Verify one draft and one original. Missing required facts stay in review. A draft creates no payment. |
| [Workspace enrollment](../../docs/base/people/index.md#google-workspace-users) | Verify the enrolled company or shared default, Directory Person and [Employee](../../docs/people/employees/index.md#check-employees-imported-from-google-workspace) for active staff. | Repeat sync without duplicating employment or changing verified dates. Inactivity alone must neither create nor end employment. |
| [Bank reconciliation](../../docs/finance/bank-reconciliation/index.md#settle-a-saved-bank-debit) | Link an approved account to its operating company. Repeat a booking and verify one saved movement. Confirm settlement separately in Finance, then reload the linked payment, allocations and remaining balance. | Reject stale or unauthorized settlement without changing balances. On uncertain success, read `GET /api/finance/v1/intake/operations/{request_uid}/` before retrying the same command with the original ID. Verify a single accounting effect. |

Publish only redacted results and evidence links. Keep credentials, source
documents, mailbox contents, bank details, prompts and private logs out of the record.

## Release and rollback

The frontend checks perform no release. Follow the [ERP deployment guideline](erp-expansion-plan.md#required-module-deployment-guideline).
Obtain explicit approval after local verification before a deployment-triggering
push, tag or workflow action. ERP API owns coordinated module migrations and
API promotion. Verify API readiness before releasing the shared ERP site.
Each connector owner handles its own migration, API, site and registration.

On failure, pause affected work and reconcile uncertain writes first. Restore
the affected consumer site and connector registration to a verified compatible
revision before withdrawing any API it requires. The relevant API owner checks
schema compatibility before reverting a service or applying a forward fix.
Do not undo committed business records as a deployment rollback. Recheck
versions, operations and receiving records before resuming.
