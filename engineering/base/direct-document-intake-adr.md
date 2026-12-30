# Direct document intake and revision history

**30 December 2026 · Implemented and verified locally**
[ERP #19](https://github.com/MainSequenceCorp/Main-Sequence-ERP/issues/19) depends on the
[Base v1 consumer contract](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/32#issuecomment-8235581374).

## Context and boundary

A person can hold a supplier PDF before a bill exists. A corrected scan can arrive
before the first extraction finishes. Attaching either to a new bill just to track
progress would make an accounting decision prematurely. Add an independent Base
panel at Finance → Invoices and bills → Review imports. The existing
[Finance review](../finance/cloud-document-review-adr.md) keeps its own queue,
original permissions and decisions. No Drive file, delivery or decision feeds
the upload form. The browser never retrieves provider settings, document
intelligence results, evidence or Artifact addresses. It uses the authenticated
ERP transport, including when displaying revisions submitted through the API.

## Contract and view state

In `src/erp/finance/Workspace.tsx`, use the Finance readiness contracts to
discover `base.document-intake@v1` independently of document admission v1 and v2.
Mount `DirectDocuments` from `src/erp/base/DirectDocuments.tsx` only with that
hint. The hint confers no authority. Resolve `GET capabilities/` relative to
`/api/base/v1/documents/`. Disabled, absent or unsupported intake cannot
submit. An error in this panel must leave connector review usable.

The types in `src/erp/base/documents.ts` are transient projections. They
introduce no client persistence, schema migration or standalone site.

* **Capabilities** has a literal contract string, booleans enabled and
  can_upload, companies (an array of unique UUID and display_name string
  pairs), media_types (a list of supported MIME strings) and positive integer
  max_bytes. Use only named, uniquely selectable companies. Limit to PDF,
  PNG and JPEG, at most 2,000,000 bytes. Scope every request to the selected
  company. Unmount scoped work and cancel reads on a company or session switch.
* **Document** is identified within company by document_uid (UUID), with a
  stable display_name string. A document has one current revision. A
  **Revision** has the exact contract, operating_company_uid (UUID), that
  identity, positive revision number and mutable positive version for status
  checks, is_head boolean, source (upload or artifact), media_type string,
  byte_length integer and created_at timestamp. Status is queued, processing,
  retry, succeeded, review, duplicate or failed. can_sync and can_replace
  are booleans. retry_after is a nullable nonnegative delay in seconds.
  Other fields are required and non-null. A status belongs to one revision.
  A historical result can never select the current revision. Read heads
  through the collection GET. Supply document_uid for descending history.
  Match page_index and page_size integers, total and every returned identity.
* **Upload attempt** retains one random request_uid, selected company,
  media_type, original bytes encoded as base64 and expected_head_revision
  only in memory. document_uid is absent on creation. A replacement includes
  it and the displayed current revision. Never send a filename, person,
  service address or provider choice. Drop the attempt on confirmation,
  definitive rejection, dismissal or unmount. An ambiguous response permits
  an explicit retry of that exact request. Never silently retry with a new ID.

## Example and checks

An authorized operator chooses Alder Ltd and uploads a PDF with expected
revision zero. Base saves Document 17 revision 1. The response is lost.
Retrying the same POST must return revision 1. Re-read authoritative history.
An authorized replacement sends Document 17 and expected revision 1. Show
revision 2 as current even if revision 1 subsequently finishes. An identical
copy may appear as Duplicate. It must not be sent to a second extraction by
the browser. Do not equate any terminal status with a new invoice.

Require can_upload and the appropriate row flag on the head for replacement
or processing. A sync POST sends only company and expected_version to that
revision's sync route. For a delayed retry, wait and refresh the projection
before offering another action. A conflict requires reload and reselection.
An identical replacement while the same original is still queued also
returns a conflict. Show the current version and let the user resume
processing it. Never imply that a later version was saved on a conflict.
Discard stale data on denial. Do not echo backend details. An unconfirmed
sync requires a fresh read before another command.

Verify the above with isolated fixtures, read-only and unadvertised access,
wrong-company and malformed pages, out-of-order results, duplicate recognition,
pagination and phone and desktop browser tests. Update the Base relationship
map and the guide at the point of use. Removing the discovery hint withdraws
the panel without removing documents or changing Finance history.

## Local verification and release boundary

The frontend change follows `45653bc`. The [implementation issue](https://github.com/MainSequenceCorp/Main-Sequence-ERP/issues/19)
records the commit. The tests used the public Base projection and an
authenticated, synthetic API fixture. The ERP shell's bootstrap identity was
simulated. The API owner verified local mode, a ready SQLite runtime and
DataSource `998b7669-0507-53ae-8cb6-9b6924da5706` with Base migration 0007.

* [Direct browser readback](../../tests/erp/base/browser/direct-documents.live.mjs)
  checked the local runtime and DataSource again before each write. Supply
  `BASE_FIXTURE_PORT`, `BASE_FIXTURE_DATASOURCE` and `BASE_FIXTURE_COMPANY_UID`
  only for a dedicated API owner fixture. On each of two viewports the real
  review route created a unique synthetic PNG, dropped a successful response
  and retried. The same document and version came back. A sync returned
  Extracted using the substitute service response. Adding identical bytes
  showed Duplicate on version 2. Reloading confirmed exactly one new
  document, one current version and a read-only extracted version 1.
* [Controlled browser cases](../../tests/erp/base/browser/direct-documents.browser.mjs)
  passed at 320, 375, 768, 812, 1024 and 1280 pixels. Both SDK themes passed
  layout checks. Cases included disabled and read-only access, invalid
  input, same-request recovery, stale replacement, a delayed sync, company
  change, keyboard and touch help and a lost grant. No connector write was
  permitted.
* Node 24 passed all 109 tests, including the [projection cases](../../tests/application/base-documents.test.ts).
  An isolated source export needed the actual ERP Git revision for one
  launcher metadata assertion. Supplying the read-only checkout identity
  let the whole suite run. Production compilation, 90 guide pages,
  `npm run docs:check`, the mobile and desktop map including all three
  new connections in both directions, and Finance intake in both themes
  passed with only the scoped changes.

The MainSequence release metadata observed on 30 December placed
DocumentIntelligence at `c2fa302` (di-v0.1.5). Its
[OpenAPI definition](https://github.com/MainSequenceCorp/DocumentIntelligence-backend/blob/c2fa302/docs/contracts/openapi-v1.json)
preserved all 20 paths and 40 schemas from `7c6c713`. The added batch evidence
operation is outside this browser's contract. The active ERP API was
`0999a92` and GoogleConnector was `9d90f27`. A supported service version
alone does not enable these local consumers. Hosted grants, retention,
original storage, actual inference and deployment remain independent checks.
