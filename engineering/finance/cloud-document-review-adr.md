# ADR · Review cloud and email documents in Finance

**Local integration decision · 29 December 2026 · Main-Sequence-ERP**

Tracked in [ERP #17](https://github.com/MainSequenceCorp/Main-Sequence-ERP/issues/17).
The supported browser contract comes from [Finance #31](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/31).
The Google pilot also depends on [Google #16](https://github.com/MainSequenceCorp/GoogleConnector/issues/16)
and [DocumentIntelligence #1](https://github.com/MainSequenceCorp/DocumentIntelligence-backend/issues/1).
The local frontend implements the review contract behind capability discovery.
Hosted activation requires independent verification of the released services.

Extends the [delivery review decision](statement-and-drive-intake-adr.md)
and the [embedded connector boundary](../architecture/connector-subapplications-adr.md).
This decision governs the ERP site. The service administration site and
Google's import controls have their own release and authorization boundaries.

## Decision

Keep one **Review imports** queue and one **Source history** on each supplier
bill or employee expense. A delivery records where one copy came from.
Several deliveries can identify the same financial record. A purchase receipt
can also await review without a record or a printed number.

Google Drive is the first cloud source. In **Settings → Connectors → Configure**,
open the approved connector site using its existing delegated session. The
connector owns account consent, folder selection, scan progress and private
extraction review. Its worker can opt into the independent
[DocumentIntelligence service](https://github.com/MainSequenceCorp/DocumentIntelligence-backend/issues/1)
through an authenticated HTTP API. The connector owns the source revision,
submission key, batch and run references and recovery. Each document is
classified in one model execution. A visual warning requires private
verification in the connector before admission. Only a verified, complete
document may proceed. The original, extraction values and citations stay
out of coordination MetaTables, the ERP host bridge and browser storage.
Only accepted business facts belong in accounting records.
The ERP site and the ERPConnectorBase browser package need no extraction
dependency. A user who can review a bill receives no permission to browse
a colleague's files. Closing the frame has no effect on a saved delivery.
The host never invokes a model, passes files between frames or issues a
provider request.

The handoff is an authorized Finance delivery. A scan can finish with files
still held privately. Only Finance can say whether a delivery exists, what
it matches and what a reviewer can do. A duplicate changes one delivery.
It cannot affect any connection, mapping, schedule or subsequent import.

If a connector lacks an optional extraction feature, its own configuration
screen explains the limitation. Finance continues to show prior deliveries
and decisions using the advertised Finance contract. The site never reads a
package version, model confidence or extraction result to enable a review.

## Why the current screen needs to change

On local `main` at `4b1c0e5`, [intake.ts](../../src/erp/finance/intake.ts)
accepts `inbox` and `drive`. In [IntakeReviews.tsx](../../src/erp/finance/IntakeReviews.tsx),
`Summary` names those channels Gmail and Google Drive. `Decision` requires
a distinct reference for every separate document. A second storage provider
would be mislabeled and a ticket without a number would require invented data.
Adding a provider switch to the browser would repeat this problem for each
new connector. Use a Finance-supplied label and a document-specific decision.

```mermaid
flowchart TD
    Old[Current v1 channel] --> Guess[Browser chooses a Google label]
    Config[Owner opens connector] --> Scan[Connector scans selected folders]
    Scan -->|Unreadable or ambiguous| Private[Owner reviews in connector]
    Scan -->|Authorized submission| Check{Finance compares evidence}
    Check -->|New draft or verified match| History[Source history on one record]
    Check -->|Unresolved| Queue[Finance reviewer compares copies]
    Queue -->|Link or keep separate| Save{Versioned decision}
    Queue -->|Defer| Open[Keep in review]
    Save -->|Confirmed and read back| History
    Save -->|Stale| Reload[Reload before a new choice]
    Save -->|Reply lost| Recover[Check the original operation]
```

## Select one contract per Finance session

The receiver contract is specified by MainSequenceCorp/MainSequenceERPAPI,
`engineering/finance/adr/0015-document-admission-v2.md`. Its publication and
verification in the site are prerequisites for enabling this view. The Google
workflow in MainSequenceCorp/GoogleConnector, `docs/adr/0011-drive-document-import.md`,
requires separate authorization. An enabled connector alone says nothing
about Finance availability.

[App.tsx](../../src/app/App.tsx) already reads `GET /api/finance/v1/ready/`
into [FinanceApi.contracts](../../src/erp/finance/api.ts) from its `contracts`
array. The connector's admission discovery is separate. Use the same
selection in [FinanceWorkspace](../../src/erp/finance/Workspace.tsx),
`IntakeReviews`, `contractFor`, `pathFor` and `operationPath`.

| Advertised contract | Browser behavior |
| --- | --- |
| `finance.document-admission@v2`, alone or alongside v1 | Use the v2 projection for all authorized deliveries, including historical v1 rows. Never merge two lists. |
| Only `finance.document-admission@v1` | Preserve v1 routes, source interpretation and separate-reference validation. |
| Neither | Mark document review unavailable. Keep ordinary bill and expense access. |

Pin the chosen contract to each request and pending decision. A denied,
malformed or timed-out v2 response cannot trigger a v1 retry. Keep statement
and bank export contracts independent.

## What the reviewer sees

Use the `/api/finance/v2/document-deliveries/` routes below through
the current authenticated ERP transport. The server requires a directly
authenticated person with `finance.read`, `base.read` and company and target
authorization. Originals and decisions additionally require `finance.write`.
The site checks editing access and the specific download or action permission
on the receipt. Each download and decision is authorized again by Finance.

| Screen or action | Request relative to the collection |
| --- | --- |
| **Invoices and bills → Review imports** at `/finance/document-reviews` | `GET ?review=true&page_index=0`, with `operating_company_uid` when scoped |
| [Supplier bill](../../src/erp/finance/Editor.tsx) or [employee expense](../../src/erp/finance/EmployeeExpenses.tsx) | `GET ?target_kind=invoice&target_uid=…&operating_company_uid=…&page_index=0` or the same query with `expense` |
| Revalidate a choice | `GET {receipt_uid}/` before the first submission or explicit retry |
| Compare the submitted original | On reviewer request only, `GET {receipt_uid}/original/?expected_version=N` |
| Confirm or check a decision | `POST {receipt_uid}/decision/` and `GET operations/{request_uid}/` |

Validate `contract`, zero-based `page_index`, boolean `has_next`, at most 25
items and distinct receipt IDs. Extend `belongsTo` and `validatePage` to reject a
different company, target, request scope or contract. An empty authorized
page means no visible matches. It cannot certify full folder coverage.

The following projections live in memory only. Finance owns their durable
identity and lifecycle. UUIDs are opaque strings.

| Projection | Fields and display rules |
| --- | --- |
| Delivery | Required `receipt_uid`, positive `version`, `operating_company_uid`, company display name, `status`, positive `segment`, boolean `original_confirmed` and nullable timestamp `occurred_at`. Each receipt belongs to one company. |
| Source | `source_channel` is `email` or `cloud_storage`. Render the sanitized `source_display_name` as text. Use **Email** or **Cloud storage** if the label is withheld. Never infer a provider from the channel. |
| Document | `document_kind` is `supplier_invoice` or `purchase_receipt`, with null legacy kinds labeled **Document**. A nullable `reference` is the printed number. Show **Reference unavailable** when absent. In `summary`, display the nullable strings `supplier_display_name`, `issue_date`, `gross_total` and `currency`. Preserve decimal precision. Missing values stay unknown. |
| Destination | Zero or one `target_kind` (`invoice` or `expense`), `target_uid` and positive `target_version` together. Many deliveries may link to one target. Show the permitted `differences`, `candidates` and `actions` returned for this version only. |

For example, show **Purchase receipt · Café Verde · EUR 25.00** with
**Reference unavailable** and **Google Drive · Needs review**. If the
supplier's bill later appears, refresh the delivery to get any new matching
candidate. A confirmed original means Finance retained the file. It says
nothing about whether the bill has been paid.

Use the authenticated download pattern in `FinanceApi.downloadDocument`.
Keep the submitted copy separate from the target's current original.
Offer a download only when the current receipt has the boolean
`can_download_original` set to true. Treat the response as an attachment.
Dispose of temporary URLs, abort in-flight reads and clear files and selections
on scope change. Absence of access is never evidence that originals match.
Do not expose paths, mailbox addresses, connection IDs, hashes, raw model
output, private citations or hidden counts.

## Decisions and recovery

`Decision` offers only the actions Finance permits. Show supplier, company,
date, amount, document type and the differences alongside distinct candidate
labels. Never preselect a match by amount. Require an explicit confirmation
and a trimmed reason of 1–500 characters. Cancel sends nothing.

- **Link to existing** sends a listed candidate's `target_kind`, `target_uid`
  and `expected_target_version`. Suppress ambiguous or inaccessible choices.
  On selection, `useFinanceTarget` fetches the authorized invoice or expense
  and checks its company, ID and exact version before enabling confirmation
  or showing a comparison link. After success it checks the saved version
  or a newer version of the same target before offering navigation.
- **Keep separate** asks Finance for a distinct draft using its validated
  evidence. Send no `distinct_reference` in v2. The pilot offers a separate
  supplier draft only for eligible independent terms. For a ticket without
  a number, show an eligible bill to link or leave the item open. The browser
  can display older expense targets. The pilot cannot infer employee payment
  or create an expense from a ticket.
- **Defer** keeps the delivery open. A ticket with insufficient buyer evidence
  may have this as its only action.

Send `action`, `reason`, `expected_version` and a fresh UUID `request_uid` once
per confirmed intent. Retain the pending request in the acting session, scoped
to its contract, company, receipt and version. Block a second decision on
that row while its outcome is unknown. A timeout requires an operation
lookup. A missing operation is inconclusive. Retry only the identical request
with the same UUID after rechecking authority and the current receipt.
After a full reload, fetch authoritative state before accepting any new
intent. Never replay a command on mount.

On denial clear restricted data. On a version conflict discard the choice,
refresh and ask the reviewer to compare again. On success `confirmed` checks
identity, version and the expected outcome (`linked`, `separate` or
`deferred`). `SavedDecision` verifies the target kind, ID, company and version
before offering a link. A linked invoice can advance one version when it
receives its first file. An expense link must retain its selected version.
Refresh the queue and load history on opening the record. No review action
posts a bill, records a payment or replaces an earlier original.

## Acceptance and adoption

1. With automatic Inbox posting off, two inboxes concurrently deliver
   supplier invoice A-104 for EUR 120 to one company. The same PDF then
   arrives through Drive. Verify three visible deliveries
   for an authorized reader and one bill. A different photograph waits for
   review while A-105 imports. Link it, reload and confirm four deliveries,
   one unchanged original on the bill and no extra posting or payment.
2. Show two genuine EUR 25 tickets without numbers. Require independent
   evidence and decisions. Check that the v2 form never demands a fabricated
   reference. A private unreadable scan cannot appear as a Finance draft.
3. Use a second provider label on the same cloud channel, a withheld label
   and mixed historical rows. Disable the optional extractor in the connector.
   Verify that existing deliveries remain visible, with one list, correct
   labels, v1-only compatibility and no v2 downgrade after an error.
4. Exercise denied originals, stale targets, two reviewers, a lost reply,
   pagination, company changes during a download and revoked access. Verify
   through the site on phone and desktop in both themes. Extend the
   [intake checks](../../tests/application/finance-intake.test.ts) and
   [browser fixture](../../tests/erp/finance/browser/intake.browser.mjs).
   Verify real connector handoff separately from fixture results.

## Local implementation and release order

1. Establish the independent service contract and the
   [connector boundary](https://github.com/MainSequenceCorp/ERPConnectorBase/issues/3).
   No extraction code or credentials enter the ERP site or the connector framework.
2. Verify Finance admission and its direct review projection independently.
   Preserve the earlier v1 routes and leave v2 unadvertised outside verified environments.
3. Configure and verify the Google connector against the service. Start with
   one manually approved folder tree, preview and human review. Enable
   submission only after the receiving Finance installation also advertises v2.
4. Verify the shared ERP site with those releases. Direct programmatic
   registration of ERP uploads is a [separate follow-up](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/32).

Local changes on `Main-Sequence-ERP` over `4b1c0e5` include
`selectDocumentContract`, `validatePage`, `currentDecision`, `confirmed`,
`FinanceApi.downloadDeliveryOriginal`, `IntakeReviews`, the workspace and
both target detail screens. [Local checkout defaults](../../config/erp/local-checkouts.json)
offer `finance.drive-import` on first Google registration. Existing sites
and bindings keep their selections. This seeds no service policy, Google
consent, folder scope, schedule or delivery.

The [invoice guide](../../docs/finance/invoices/index.md),
[expense guide](../../docs/finance/employee-expenses/index.md) and
[Finance relationship map](../../documentation/finance/relationships.mjs)
describe **Document delivery** under the stable `invoice-delivery` ID.
No browser database or frontend migration is required.

There are two browser checks. The intake suite exercises controlled failures
and permission changes with intercepted responses. A second check consumes
the Finance owner's temporary read-only HTTP snapshot of authenticated
SQLite responses. It uses the real site review route and a focused history
view with a synthetic bootstrap. No Google or model credentials are needed.

### Local verification on 29 December 2026

| Check | Result |
| --- | --- |
| Node 24.22.3, `npm test` | All 104 passed with the normal developer session restored. Includes mocked first registration, preservation of existing bindings, mixed history, scope validation and unchanged bank intake. |
| `node tests/erp/finance/browser/intake.browser.mjs` | Passed in Chrome at 1280 and 390 pixels, light and dark. Checked unadvertised, v1, v2 and dual contracts, a numberless receipt, identity and version changes, denial, interrupted downloads across pages, no downgrade, and same-UUID retries after an inconclusive lookup. |
| [Finance response check](../../tests/erp/finance/browser/document-reviews.live.mjs) | Passed desktop light and phone dark. Read Finance readiness, displayed a numberless receipt, verified the explicitly downloaded original byte for byte, and reloaded two Gmail deliveries and one Google Drive delivery for the same company and bill. No write request was permitted. |
| `npm run docs:check` and `npm run build` | Passed for the application and 90 guide pages. |
| [Map browser checks](../../tests/application/erp-relationship-map.browser.mjs) | Passed desktop light and phone dark. Followed all six document delivery relationships in both directions. |
| [Connector catalog fixture](../../tests/application/connector-catalog.browser.mjs) | Desktop and phone checks passed for activation, operator access and the independent settlement flow. This uses a synthetic child site. |

To repeat the response check, obtain the port and synthetic IDs from the
Finance owner while their disposable fixture is active. Set
`FINANCE_FIXTURE_PORT`, `FINANCE_FIXTURE_COMPANY_UID` and
`FINANCE_FIXTURE_BILL_UID` for `node tests/erp/finance/browser/document-reviews.live.mjs`.
The fixture must serve readiness, the open queue, versioned original and
target history over loopback. The browser test never starts a sibling service.

The [service owner](https://github.com/MainSequenceCorp/DocumentIntelligence-backend/issues/1#issuecomment-8198067580)
verified the service through `0c1335e`. The client compatibility check used
an installation grant, a synthetic document and simulated provider.
The [framework owner](https://github.com/MainSequenceCorp/ERPConnectorBase/issues/3#issuecomment-8198066435)
verified the transport boundary at `f9d5071`. The Google owner tested private
preview and receipt recovery with synthetic HTTP responses. The Finance owner
tested concurrent equivalent submissions from two inboxes and Drive.
Three deliveries produced one draft and two matches. The previously stalled
combined Finance and Google suites passed on isolated SQLite after the
developer session was restored. These checks cover separate handoffs.
Production Drive authorization, workload delegation and delivery through
the hosted ERP site remain separate release checks.

### Drive handoff verified on 30 December 2026

The Google owner verified `6d745a3` against the HTTP v1 response models,
including recovery after a lost upload acknowledgement and checks on page
and image evidence. A synthetic numberless PDF went through the Google
adapter and the Finance owner's local v2 routes. Replay and two receipt
lookups identified the same review. The handoff used synthetic identities
and simulated upstream services. The ERP browser then consumed the Finance
owner's read-only SQLite snapshot. On both desktop and phone it found the
exact receipt once, downloaded the original on request and matched the
source SHA-256. For this variant of the response check, pass
`FINANCE_FIXTURE_RECEIPT_UID` and `FINANCE_FIXTURE_SHA256` in place of
the shared bill UID. Use only a synthetic test original.

[ERP #19](https://github.com/MainSequenceCorp/Main-Sequence-ERP/issues/19)
adds [direct document intake](../base/direct-document-intake-adr.md) on the
same page. This independent control can be absent while the Drive and email
queue remains usable. A direct upload never submits a Finance decision.

### Activation and reversal

Roll out after the API publishes the agreed projection. For rollback, stop
new v2 decisions and preserve recovery for outstanding operations. Show v1
only where it remains supported and label its limited coverage. Never
translate pending v2 commands into v1 or remove accepted history.
