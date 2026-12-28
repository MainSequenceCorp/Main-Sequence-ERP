# Can a Google Analytics 4 connector support Marketing experiments?

**Design review · 15 December 2026 · [Marketing ADR](campaigns-and-experiments-adr.md)**

**Yes, for a test the website already identifies in GA4.** A property with
ordinary page views and demo requests can answer “How many requests came
from this page?” It cannot tell the marketer which of three headlines a
visitor saw. Connecting that property alone does not make an experiment
available for review.

The main assumption to change is the sentence “The connected service runs
the test and calculates the results.” In this example the **website assigns
the variant**, **GA4 reports measurements**, and **Marketing records a
review**. The first release needs one report source per linked test. It
does not need to control the test or join two providers.

This review compares the local proposal with Google's published interfaces.
The property, requests and counts below are illustrative. No live property
was queried. No connector or Marketing functionality is implied.

## 1. What a marketer could actually select

| What is present in the GA4 property | What the connector can offer in Marketing |
| --- | --- |
| Page URLs, campaign tags and events only | No experiment to link. Explain which identifiers are missing. Ordinary traffic analysis is a different use case. |
| A run and variant on impression events only | An identifiable test with impression counts. Keep demo outcomes unavailable unless there is a separate verified attribution method. |
| The same run and variant on impressions and successful demo events | Observed event counts by variant. A repeat submission is another event. These counts do not establish unique visitors or conversion rates. |
| Existing variant audiences created by a testing integration | Potential audience reports after validating the exact audience-to-run mapping, membership rules, dates and compatible metrics. No audience creation is needed for a read-only connector. |

Google describes both [custom experiment events and partner integrations](https://developers.google.com/analytics/devguides/collection/ga4/integration).
For custom tests it uses event parameters such as `experiment_id` and
`variant_id`. The partner approach uses `experience_impression`,
`exp_variant_string` and audiences. The latter is a different reporting
method. A single query should never combine the two. For this example,
use the custom event approach.

## 2. A concrete test of the homepage hero

An editor wants to compare **Current hero**, **Smaller image** and **Text
only**. The website already runs test `home_42_run_1`. Its instrumentation
sends the following examples for one visit.

| When | Event | experiment_id | variant_id |
| --- | --- | --- | --- |
| The smaller image renders | `experiment_impression` | `home_42_run_1` | `small` |
| The site confirms a successful submission in the same test context | `demo_submitted` | `home_42_run_1` | `small` |

Both parameters must be registered as [event-scoped custom dimensions](https://support.google.com/analytics/answer/14239696?hl=en).
They describe the event carrying them. A parameter sent with the impression
does not automatically appear on the later submission. Before relying on
the second row, verify a controlled visit from impression to success, a
visit without exposure, and a visit after the run has ended. A connector
cannot recover absent labels by guessing from timestamps or referrers.

### Connector setup and read path

1. **Select the property.** Use the [read-only account summaries operation](https://developers.google.com/analytics/devguides/config/admin/v1/rest/v1beta/accountSummaries/list)
   with `analytics.readonly`. Bind the allowed property to the company and
   installation. If the property spans sites, restrict the report to the
   intended site or stream. This example assumes a single-site property.
2. **Verify the mapping.** Read the [property metadata](https://developers.google.com/analytics/devguides/reporting/data/v1/rest/v1beta/properties/getMetadata)
   for both custom dimensions and the desired metrics. Metadata lists
   available fields. It does not enumerate the tests or prove that a
   particular event carries a value.
3. **Identify a run.** List observed run and variant identifiers on
   impression events for a bounded date range. Confirm the run identifier,
   expected variants, labels, applicable dates and event names in the
   connector configuration. A list of observations may omit a variant.
   A reused or ambiguous run identifier cannot support a stable link.
4. **Read the report.** Check [dimension and metric compatibility](https://developers.google.com/analytics/devguides/reporting/data/v1/rest/v1beta/properties/checkCompatibility)
   and execute [runReport](https://developers.google.com/analytics/devguides/reporting/data/v1/rest/v1beta/properties/runReport).
   Compatibility verifies that the request is allowed. It cannot verify
   the intended population or the correctness of tracking.

The following candidate request assumes the two custom dimensions are
registered and uses [exact and list filters](https://developers.google.com/analytics/devguides/reporting/data/v1/rest/v1beta/FilterExpression).
The [date bounds](https://developers.google.com/analytics/devguides/reporting/data/v1/rest/v1beta/DateRange)
are inclusive. Use the property's reporting time zone.

`POST https://analyticsdata.googleapis.com/v1beta/properties/123456789:runReport`

```json
{
  "dateRanges": [{"startDate": "2026-12-01", "endDate": "2026-12-07"}],
  "dimensions": [
    {"name": "customEvent:experiment_id"},
    {"name": "customEvent:variant_id"},
    {"name": "eventName"}
  ],
  "metrics": [{"name": "eventCount"}],
  "dimensionFilter": {
    "andGroup": {
      "expressions": [
        {"filter": {
          "fieldName": "customEvent:experiment_id",
          "stringFilter": {"matchType": "EXACT", "value": "home_42_run_1", "caseSensitive": true}
        }},
        {"filter": {
          "fieldName": "eventName",
          "inListFilter": {"values": ["experiment_impression", "demo_submitted"], "caseSensitive": true}
        }}
      ]
    }
  }
}
```

**Important blind spot.** This filter excludes untagged submissions.
A successful response cannot prove that every relevant submission was
tagged. A separate instrumentation check must establish that. Do not assign
all untagged site submissions to this test.

## 3. Mapping the report into the ADR

Suppose GA4 returns six rows. The connector uses the event names to create
two distinct metric references, even though both use `eventCount`.

| Variant reference | Display label | Impression events | Demo submission events |
| --- | --- | ---: | ---: |
| `original` | Current hero | 1,200 | 38 |
| `small` | Smaller image | 1,100 | 41 |
| `text` | Text only | 800 | 31 |

The smaller image had the most recorded submissions. That observation
cannot answer which design converted the highest share of sessions. One
session can generate several impressions or submissions. The decision might
be **“Verify session-level measurement before choosing a design.”** Leave
`selected_variant_ref` empty. This is a useful review even when no winner
can be inferred.

| Marketing field | Value or rule for this property |
| --- | --- |
| `installation_uid`, `property_ref`, `experiment_ref` | Authorized installation, `properties/123456789`, `home_42_run_1`. If identifiers are only unique within a stream, qualify the run reference with that stream. |
| `Variant.ref`, `Variant.label` | Use the stable tag value and confirmed label. Never use row position or infer a control from the first row. |
| `Metric.ref` | Use distinct references such as `impression_events` and `demo_events`. Pin each definition to its event filter and counting unit. |
| `Result` | For the smaller image, `metric_ref=demo_events`, `variant_ref=small`, `statistic=count`, `value="41"`, `unit=events`. No baseline or inference is required. |
| `report_ref` | Connector reference for the run, mapped site, fixed period, time zone, filters, metric definitions and grouping. Changing the requested period selects a different report. |
| `revision_ref` | Connector fingerprint of the normalized report content, definitions, variant mapping and quality annotations. Sort by stable keys first. Exclude refresh timestamps, pagination order and quota counters. |
| `as_of` | Time the connector read the report. Show this separately from the dates measured. It cannot certify that processing has finished. |
| `ExperimentReview.evidence` | On save, retain the exact selected results and definitions, labels, report dates, quality notes and revision. A later correction must leave this review readable. |

### Can GA4 supply the original ADR example?

| Requested measurement | Assessment |
| --- | --- |
| Demo-request rate per eligible session | Conditional. GA4 offers `sessionKeyEventRate:demo_submitted` when the event is registered as a key event. Verify that the grouping actually identifies eligible sessions and that timing and variant membership match the question. An event tag alone is insufficient. |
| 95th percentile of page load time | The standard event-scoped custom metric aggregations are sum, average and count. These cannot recover a percentile. Show it only if the connected source explicitly supplies that statistic and its definition. |
| Probability of winning or significance | The six event counts provide no such result. Leave statistical conclusions absent. |

These distinctions follow the [GA4 Data API schema](https://developers.google.com/analytics/devguides/reporting/data/v1/api-schema).
The ADR can represent both original metrics, but this property configuration
only establishes support for event counts.

## 4. Small changes worth making before implementation

1. **Separate execution from measurement in the wording.** A linked
   experiment needs one stable identity and one report source. The tool
   serving the variants can be outside the integration entirely. Keep the
   three proposed Marketing records.
2. **Make the period explicit.** For the first version, let the connector
   expose one configured reporting period for each run. Show it before
   review and freeze its resolved dates and time zone with the snapshot.
   A generic date-range editor is unnecessary for this test.
3. **Keep source quality separate from transfer coverage.** Add an optional
   `quality_notes: text[]` to the embedded report, or preserve equivalent
   report-level warnings. Keep GA4-specific fields inside the connector.
   A fully downloaded report can still be sampled or subject to thresholds.

Check [rowCount](https://developers.google.com/analytics/devguides/reporting/data/v1/rest/v1beta/RunReportResponse)
across all pages and inspect [response metadata](https://developers.google.com/analytics/devguides/reporting/data/v1/rest/v1beta/ResponseMetaData).
When a known variant cannot be resolved because data collapsed into
`(other)`, mark the affected comparison unavailable. A missing row is
not a measured zero. A threshold flag alone does not prove a row was
suppressed. Preserve the warning and check the requested result set.
[GA4 processing can revise recent data](https://support.google.com/analytics/answer/11198161?hl=en).
A changed value must generate a new report revision, even for the same dates.

## 5. Smallest useful validation

Use one authorized test property and one fixed period. Confirm that the
connector can reproduce the six rows above with known test data before
adding another measurement type.

- Reorder the rows and refresh. The report revision must remain stable.
- Omit the submission tag in a controlled visit. Confirm the gap is
  detectable during setup and no missing value becomes a zero.
- Return only five of six expected rows. Confirm the missing combination
  remains unresolved and a partial comparison cannot be saved as complete.
- Correct the smaller image's submission count from 41 to 39. A pending
  review of the prior revision must conflict. A saved review still shows 41.
- Disconnect or deny access. A disconnected source prevents new reviews.
  Denied users must receive no restricted report or snapshot.

**Recommendation.** Validate event counts first. If the actual decision
requires a session conversion rate, prove the denominator with controlled
sessions before using the connector to compare performance. No additional
Marketing tables or statistical engine are justified by this example.
