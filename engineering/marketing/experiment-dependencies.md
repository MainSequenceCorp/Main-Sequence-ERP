# Marketing experiment integration · issue drafts

15 December 2026 · Not filed. No matching issue was found in the GitHub CLI
search of open and closed issues in Main-Sequence-ERP (12), MainSequenceERPAPI
(24) and GoogleConnector (12). The GitHub search connector returned 422.
Main Sequence branch resolution returned 401, preventing registered issue
verification. Link verified owner issues before enabling live integration.

## Main-Sequence-ERP · Review a connected experiment in Marketing

**Evidence and reproduction.** Frontend main at `8e995ac` plus local work.
With Marketing access on the local SQLite stack, open Marketing. Only
Mailings and Subscribers are registered. The [ADR](campaigns-and-experiments-adr.md)
requires linking an identifiable test and reviewing its evidence.

**Scope.** Verify the screens independently with isolated browser fixtures.
Live routes, the user guide and relationship map depend on the published
contract below. On adoption expose the destination only to authorized users.

- [ ] Follow campaign → experiment → review and the reverse links.
- [ ] Verify missing data, changed evidence, denial and retry on desktop and phone.
- [ ] Verify server readback and history through an authorized local source.

## MainSequenceERPAPI · Support scoped experiment links and immutable reviews

**Evidence and reproduction.** Local ERP OpenAPI 0.1.0, 15 December 2026.
With Marketing read/write/manage access, GET `/api/marketing/v1/ready/`
returned 200. GET `experiments/`, `experiment-sources/` and `campaigns/` under
that prefix returned 422. OpenAPI lists no dedicated review/report routes.

**Requested contract.** Publish readiness and access flags, scoped selectable
source and campaign display names, pagination, links, reports and reviews
per [operations](campaigns-and-experiments-adr.md#4-operations-and-failure-behavior).
The API owns validation, persistence and migrations. Isolate by company and
installation. Copy the authorized report revision on review, including the
period, metric definitions, referenced variants and quality notes.

- [ ] Reject cross-company reads and writes without disclosing evidence.
- [ ] Reject stale evidence and conflicting replay. An identical retry creates one review.
- [ ] Read back the original review after correction and disconnection.

## GoogleConnector · Report identifiable GA4 tests with read-only access

**Evidence and reproduction.** Design scenario only. No live GA4 run.
The [example](ga4-connector-analysis.md) identifies the event tags and
measurement scope required to distinguish three variants. Confirm ownership
of the GA4 integration before filing. Depends on the API admission contract.

**Requested contract.** Map property, run and variant references to authorized
aggregate reports. Supply stable revisions, dates, time zone, coverage,
freshness, sampling and threshold warnings. No visitor IDs or provider
credentials enter Marketing.

- [ ] A property with no test identifiers offers no linkable experiment.
- [ ] Reordered rows retain their revision. A changed count advances it.
- [ ] Missing combinations stay unavailable. Event counts stay counts.
