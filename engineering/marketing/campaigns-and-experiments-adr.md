# ADR · Reviewing website experiments in Marketing

**Frontend development · 15 December 2026 · API contract proposed**

## Decision

A marketer can link an experiment that already runs on a connected website,
write down the question, inspect the reported results and save a decision with
the evidence they saw. Start with one **Marketing → Experiments** screen.
A campaign is an optional way to group related experiments.

The website or an external tool runs the test. Its analytics service can
be a separate system that only measures the results. Marketing
owns the question, the grouping and the review. Linking, editing or archiving
a record never starts, pauses or publishes a test. Website analytics enter
only through the [connector handoff](../architecture/website-analytics-connectors-adr.md#proposed-handoff-and-failure-behavior).

**Why this boundary matters.** A demo-request rate, a count of downloads and
the 95th percentile of page load time answer different questions. Four columns
for exposed and converted visitors would lose two of those answers. A local
statistics engine would also need to reproduce the source's population,
exclusions and analysis method. We will preserve what the source reports
and what the marketer decided. We will not reconstruct the analysis.

### Local implementation boundary · 15 December 2026

The [GA4 review](ga4-connector-analysis.md) established that an event count
cannot establish a session rate. Keep values and units as supplied. Show
the configured period with its time zone. Preserve optional report-level
`quality_notes: text[]` independently of coverage, including on saved reviews.
For example a sampled report can have a complete transfer.

The local API does not expose the proposed operations. Develop the screens
against an injected, company-scoped frontend interface and synthetic reports.
Only a verified adapter may enable the live destination. Keep the fixture in
the browser tests. No production fallback data, provider calls or browser
storage. The [dependency drafts](experiment-dependencies.md) record the
missing contracts and their acceptance checks.

## 1. The first workflow

1. **Link.** An editor selects a connected property and an existing test.
   Show its title, stable identifier, variants and available metrics. If
   the source only reports site traffic, explain that it cannot identify
   an experiment. Never infer one from page URLs or traffic spikes.
2. **Describe.** Save a short question and optionally select a campaign.
   Confirm that the reported variants match the alternatives being tested.
   Choose the metrics relevant to the question. A standalone experiment
   requires neither a new campaign nor a local copy of the test configuration.
3. **Inspect.** Show the source's reporting period, last refresh, units,
   definitions and coverage next to its values. Display any supplied
   comparison or uncertainty separately from the raw metric values. Link
   to the source report for details the connector cannot represent.
4. **Review.** A manager writes a decision and rationale, optionally naming
   a variant. Save the selected evidence with the review. On a subsequent
   visit, show the current report alongside the saved review. A new report
   never rewrites an earlier decision.

```mermaid
flowchart TD
    A[Editor selects a connected test] --> B{Stable test reference?}
    B -->|No| C[Explain missing source capability]
    B -->|Yes| D[Save question and optional campaign]
    D --> E[Inspect reported metrics]
    E --> F{Usable evidence?}
    F -->|Missing or incomplete| G[Show reason and preserve previous reviews]
    G -->|Refresh| E
    F -->|Yes| H[Manager records decision and rationale]
    H --> I{Report still current?}
    I -->|Changed| J[Keep draft and reload report]
    J --> E
    I -->|Yes| K[Save review and exact evidence together]
```

## 2. What Marketing stores

There are three proposed persistent records. Variants, metrics and results
are typed parts of a report. They have no independent edit screen, creation
command or lifecycle in Marketing. Store a copy only when a manager records
a review. This avoids both a local analytics warehouse and a dependency on
the provider keeping an old report online.

```mermaid
erDiagram
    MarketingCampaign |o--o{ MarketingExperiment : groups
    MarketingExperiment ||--o{ ExperimentReview : has
    ExperimentReview ||--|| ReportSnapshot : embeds
    ReportSnapshot ||--o{ Variant : describes
    ReportSnapshot ||--|{ Metric : defines
    ReportSnapshot ||--|{ Result : contains
```

### Record conventions

Each persistent record has a server-issued `uid:uuid` primary key,
`environment_uid:uuid`, `company_uid:uuid`, `created_at:instant` and
`created_by:uuid`. The API derives the Environment and actor from the
session and authorizes the company. Check every linked record and source
against that same scope. A foreign key cannot cross that boundary.

A `?` marks a nullable field. Other fields are required. An `instant` is a
UTC timestamp. A `ref` is an opaque nonempty source identifier. A `text`
field is plain text. A `revision` starts at 1 and increments on each change
to a mutable record. It is independent of the source report revision.
Archive in place. Restoring a link reuses its UID and requires a fresh
access check. Archiving or restoring a campaign leaves its tests unchanged.

### MarketingCampaign

A reusable name and objective for a set of tests. For example, a marketer
can group a homepage headline test and a form layout test under **December
demo requests**. The campaign has an identity so a rename preserves its
membership. Create or select one inline. No scheduling or approval flow.

| Field | Type | Constraint |
| --- | --- | --- |
| `name` | text | Required display label. Never use the label as a join key. |
| `objective` | text? | Shared goal, independent of the individual tests' metrics. |
| `revision` | integer | Check on rename or edits to the objective. |
| `archived_at` | instant? | Null while available for new links. Archive preserves existing links and reviews. |

### MarketingExperiment

One local question linked to a single external test. Its detail view shows
the latest available results and its review history.

| Field | Type | Constraint |
| --- | --- | --- |
| `campaign_uid` | UUID FK? | Zero or one campaign. Removing the grouping preserves reviews. |
| `name`, `question` | text each | A readable title and the question the marketer hopes to answer. |
| `installation_uid` | UUID | Authorized connector installation selected at creation. |
| `property_ref`, `experiment_ref` | ref each | Stable source property and test identifiers. Include the run identifier in the source key if a provider recycles test IDs. |
| `metric_refs` | list of ref | Distinct source metrics to display first. An empty list shows all available metrics. |
| `revision` | integer | Guard edits, archive and competing reviews. |
| `archived_at` | instant? | Archived records retain history and accept no new reviews. |

Enforce uniqueness on the installation, property and test within the
Environment and company, including archived links. Concurrent links to the
same test resolve to the existing authorized record. The source key is
immutable. A new run with a different identity gets its own experiment.
If a preferred metric disappears, flag it by reference. Never substitute
another metric with the same label.

### ExperimentReview

An append-only record of one human decision. The experiment may have many
reviews. Each is meaningful on its own even if the question or report changes.

| Field | Type | Constraint |
| --- | --- | --- |
| `experiment_uid` | UUID FK | Exactly one authorized MarketingExperiment. Restrict deletion while reviews exist. |
| `question` | text | Server copy of the question at the reviewed revision. |
| `decision`, `rationale` | text each | Required human conclusion and explanation. “Collect more evidence” is a valid outcome. |
| `selected_variant_ref` | ref? | When supplied, must appear in this snapshot. No winner is required. |
| `evidence` | ReportSnapshot | Immutable copy of the source context and reviewed results, assembled by the API. |

The author and time come from the common fields. Show history in creation
order. A later review can explain a correction. Never update estimates or
replace the cited evidence inside an existing review.

## 3. What the connector must be able to report

A report is a small, typed set of measurements. A **metric** describes
what was measured. A **result** is a value reported for that metric.
The distinction lets the same metric have several variants, a comparison
against a baseline, or only an overall result. A test can have any number
of variants. Missing variant detail must remain missing.

| Embedded object | Required fields | Optional fields and rules |
| --- | --- | --- |
| `ReportSnapshot` | `report_ref:ref`, `revision_ref:ref`, `as_of:instant`, `coverage:complete/partial/unknown`, `variants:Variant[]`, `metrics:Metric[]`, `results:Result[]` | `period_start:instant?`, `period_end:instant?`, `time_zone:text?`, `quality_notes:text[]?`. Preserve dates, time zone and warnings independently of the refresh time. |
| `Variant` | `ref:ref`, `label:text` | `description:text?` captures what changed when provided. Unique reference within the report. Array position carries no control or treatment meaning. |
| `Metric` | `ref:ref`, `label:text`, `definition:text`, `unit:text` | `analysis_unit:text?` identifies the population or observation unit. `window:text?` describes a source-defined window. The definition records aggregation and denominator when applicable. |
| `Result` | `metric_ref:ref`, `statistic:text`, `unit:text` | `value:decimal-string?`, `variant_ref:ref?`, `baseline_ref:ref?`, `method:text?`, `detail:text?`. A missing or null value requires a reason in `detail`. A reported difference can use a different unit from the underlying metric. |

**Coverage describes the data transfer.** Complete means all requested
results are present as reported at `as_of`, even if the test is still
running. Partial indicates a known gap. Unknown means the connector cannot
confirm coverage. None of these states determines sample adequacy,
significance or when to stop an experiment.

References must resolve inside the snapshot. Metric identities are unique
within the report. If the definition changes, retain the previous wording
and treat the new definition as a separate series. Do not compare across
definitions, populations, intervals or methods unless the source explicitly
reports that comparison.

- Preserve source precision. Display a measured zero as zero. Never turn
  unavailable values into zero. Rates, means, counts and percentiles do not
  share a denominator or validation formula.
- A source may supply descriptive values only. If it also supplies inference,
  retain its statistic name, method, unit and qualifications. An interval's
  bounds can be separate labeled results with the level in the definition
  or detail. Never relabel a probability as a confidence level or calculate
  significance, relative change, uplift or a winner in Marketing.
- The API returns a stable revision for the displayed evidence. If the
  provider lacks one, the connector can derive it from a canonical report.
  Rereading identical evidence must yield the same revision. A later refresh
  time alone does not change it.
- Store only selected aggregate results, their definitions and referenced
  variants. No raw event payloads, visitor identifiers, credentials or
  arbitrary provider configuration. If a report cannot be represented
  faithfully, identify the unavailable result and offer the authorized
  source report instead of guessing.

## 4. Operations and failure behavior

Proposed paths are relative to `/api/marketing/v1/`. The current frontend
already reads `GET ready/`. All additional capabilities and operations
below need a published contract.

| Actor and action | Proposed method and path | Request and response |
| --- | --- | --- |
| Reader opens Experiments | `GET ready/`, `GET experiments/`, `GET experiments/{uid}/` | Discover support. Filter by campaign, search and archive state. Return paginated `items` and `pageInfo`, then detail with revision and authorized reviews. |
| Editor selects a source | `GET experiment-sources/` | List permitted properties and tests with stable references, labels and supported metrics. Disable linking if the source cannot identify a test. |
| Editor groups tests | `GET campaigns/`, `POST campaigns/`, `PUT campaigns/{uid}/` | Find, create, rename or archive the optional grouping. Return the saved campaign and revision. |
| Editor links or edits | `POST experiments/`, `PUT experiments/{uid}/` | Save the local fields. Resolve the source on creation and reject later attempts to change it. Return the current record and revision. |
| Reader inspects results | `GET experiments/{uid}/report/` | Return the authorized report, source status and last successful refresh. Reading does not create a review. |
| Manager records a decision | `POST experiments/{uid}/reviews/` | Supply the report and revision references, selected metric references, decision, rationale and optional selected variant. Return the saved review and updated experiment revision. |

**Save a review.** Each write includes a `request_uid`. Changes to an existing
record include `expected_revision`. The API verifies permission and scope,
checks for an identical prior request, then checks the local revision and
the version of the admitted report. A current complete report must contain
at least one usable selected result. Copy the selected evidence from that
exact revision, append the review and advance the experiment revision in
one transaction. If the selected metrics reference a baseline, include
its variant definition too. Never trust values posted by the browser.
Recording a review has no provider-side effect.

**Recover.** On timeout, retry the same intent with the same request UID.
A replay returns the original saved result. A changed payload under that
UID conflicts. If the record or report changed, return 409, keep the draft
rationale and show what changed before requesting a fresh confirmation.
A corrected report is available for a new review. Preserve the old one.

**Degraded states.** Partial or stale reports remain labeled and readable
where permitted. Block a new review against incomplete or stale evidence.
A disconnected source leaves earlier reviews accessible under Marketing
permissions. A permission denial clears restricted data. No UI action can
grant access to another company's property.

## 5. Worked example and acceptance checks

A marketer links a three-variant landing-page test to ask whether a smaller
hero image improves load time without reducing demo requests. The synthetic
report below has a percentile and a rate. The source supplies both. Marketing
can render the report without exposure counts, an assumed observation window
or a statistical test.

```json
{
  "report_ref": "home-42",
  "revision_ref": "r17",
  "as_of": "2026-12-10T09:00:00Z",
  "coverage": "complete",
  "variants": [
    {"ref": "original", "label": "Current hero"},
    {"ref": "small", "label": "Smaller image"},
    {"ref": "text", "label": "Text only"}
  ],
  "metrics": [
    {"ref": "load", "label": "Load time", "definition": "95th percentile of eligible page load durations", "unit": "ms", "analysis_unit": "page load"},
    {"ref": "demo", "label": "Demo requests", "definition": "Share of eligible sessions with a submitted demo request", "unit": "%", "analysis_unit": "session"}
  ],
  "results": [
    {"metric_ref": "load", "variant_ref": "original", "statistic": "p95", "value": "2300", "unit": "ms"},
    {"metric_ref": "load", "variant_ref": "small", "statistic": "p95", "value": "1650", "unit": "ms"},
    {"metric_ref": "load", "variant_ref": "text", "statistic": "p95", "value": "1500", "unit": "ms"},
    {"metric_ref": "demo", "variant_ref": "original", "statistic": "rate", "value": "3.1", "unit": "%"},
    {"metric_ref": "demo", "variant_ref": "small", "statistic": "rate", "value": "3.2", "unit": "%"},
    {"metric_ref": "demo", "variant_ref": "text", "statistic": "rate", "value": "2.6", "unit": "%"}
  ]
}
```

The manager submits the following body to `POST experiments/{uid}/reviews/`
for the linked experiment. The fastest page
also has the lowest reported demo rate. These observations alone cannot
establish that a layout caused the difference.

```json
{
  "request_uid": "96762c51-5c0c-43cc-93ba-58933be9708d",
  "expected_revision": 1,
  "report_ref": "home-42",
  "revision_ref": "r17",
  "metric_refs": ["load", "demo"],
  "decision": "Continue evaluating the smaller image",
  "rationale": "It loaded faster than the original. Check the demo rate over a longer period before publishing.",
  "selected_variant_ref": "small"
}
```

| Case | Expected outcome |
| --- | --- |
| Save the example, lose the response and retry | One review cites all six results at r17. The experiment advances from revision 1 to 2 exactly once. No external test changes. |
| Correct the smaller image's demo rate to 2.9% in r18 | The current report shows 2.9%. Opening the r17 review still shows 3.2%. A new submission based on r17 conflicts and preserves the draft. |
| Supply a count with no denominator or an overall estimate with no variant | Render the supplied value and unit. No invented control, missing-arm error or conversion formula. |
| Supply a zero, an unavailable value and a provider comparison | Display zero, the reason for the missing value, and the source's comparison label and method separately. |
| Reorder variants or remove a metric | Keep selections by reference. Never silently remap by position or name. |
| Race two reviews, disconnect the source or deny access | One concurrent write wins. A disconnected report cannot support a new review. A denied reader receives no restricted evidence. |

## 6. Implementation record

**15 December 2026 · Stage 2, local frontend changes on top of `8e995ac`.**
The UI is implemented against a test adapter. Live integration remains
blocked by [the API and analytics contracts](experiment-dependencies.md).
The following paths refer to the uncommitted checkout.

| Location | Delivered behavior and remaining work |
| --- | --- |
| [MarketingWorkspace](../../src/erp/marketing/Workspace.tsx) | Handles experiment URLs without falling through to a mailing. Requires an injected adapter and read access. Without them the page shows an unavailable state. |
| [Experiments interface](../../src/erp/marketing/experiments/model.ts) | Defines the typed frontend inputs for one authorized company. The adapter must supply scoped records, human-readable projections and independent access checks. No proposed endpoint is called in production. |
| [ExperimentsPage](../../src/erp/marketing/experiments/ExperimentsPage.tsx) and [ExperimentEditor](../../src/erp/marketing/experiments/ExperimentEditor.tsx) | Search, filter, link, edit, archive and restore. Create, rename or archive the selected campaign inline. Keep the source fixed after linking. |
| [Report](../../src/erp/marketing/experiments/Report.tsx) and [ReviewForm](../../src/erp/marketing/experiments/ReviewForm.tsx) | Present values, comparison references, methods, period and quality notes. Save selected references and human rationale. A conflict preserves the draft and opens a comparison with previous evidence. |
| [Write recovery](../../src/erp/marketing/experiments/controls.tsx) | Keep the exact request for retry after an uncertain result. On denial remove restricted details. Server-side replay protection and authorization are still required. |
| [Navigation](../../src/erp/marketing/navigation.tsx) and [App](../../src/app/App.tsx) | Pending. After verifying the contract, bind the adapter to the active scope and register the menu item only when supported. Reset the view when access or company changes. |
| [Relationship definitions](../../documentation/marketing/relationships.mjs) and [guide](../../docs/marketing/index.md) | No published model or user workflow changed. Add campaign, experiment and review relationships plus guide links on adoption. Verify both directions. |

### Verification

The configured local MetaTables API reported active, ready SQLite with
the expected DataSource. The ERP API reported OpenAPI 0.1.0 and Marketing
readiness returned 200. Its generic resource route returned 422 for the
three proposed collections. No business record was written.

- [Unit tests](../../tests/application/marketing-experiments.test.ts) exercise
  reference integrity, zero versus absent values, stale or partial data and
  the exact fields sent for review. The frontend regression suite passed
  76 tests on Node 24. Documentation validation, theme audit and integrated
  build passed.
- [Browser tests](../../tests/erp/marketing/browser/experiments.browser.mjs)
  mount the real Marketing workspace with an in-memory adapter in an isolated
  Vite server. Run with Node 24 and Playwright on the module search path.
  Desktop and touch phone passed in both themes. A lost response retried the
  same intent. A simulated correction preserved 3.2% in the saved review
  while the current report showed 2.9%. No provider or API calls occurred.
- Still unverified are the live source picker, GA4 data, storage, concurrent
  writes, permission enforcement and migrations. Test those locally with
  the released interface before enabling the destination.

Adopt the new records additively after validating the API and one real
connector's report shape. No existing records need conversion. Verify
mutations with the expected local DataSource and ready SQLite runtime.
For rollback, disable linking and new reviews, preserve authorized history
and leave the external test untouched.
