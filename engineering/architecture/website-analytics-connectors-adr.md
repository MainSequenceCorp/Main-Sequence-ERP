# Website analytics and A/B testing through connectors

**Proposed · 15 December 2026 · ERP frontend**

This proposal covers the ERP screens and the boundaries they rely on. No
analytics provider, API contract, experiment or deployment is enabled by it.

The [Marketing ADR](../marketing/campaigns-and-experiments-adr.md) defines
the first workflow. A marketer links an existing external experiment,
reviews reported results and records a decision. A read-only integration
is sufficient. Page editing and test delivery are outside that workflow.

## What exists today

[Marketing](../../docs/marketing/index.md) captures mailings locally and
simulates engagement. [Commerce](../../docs/commerce/index.md) provides a
local service storefront. [CRM](../../docs/crm/outreach-sequences/designer/index.md)
already compares outreach prompts for enrolled contacts. Those assignments
remain in CRM. A website visitor has no implied CRM identity.

## Where a user would work

| Surface | Responsibility |
| --- | --- |
| Settings → Connectors | An administrator enables a connector. Its embedded configuration site handles provider credentials, property selection, permissions, field mapping, synchronization and diagnostics. |
| Marketing → Experiments | A marketer links a test, optionally groups it under a campaign, chooses metrics and saves a review. All reported measurements show their source, coverage and freshness. |
| Website and commerce → Websites | Website editors control content and publication. An external test can be reviewed without an ERP-managed page. |
| CRM, Sales and Finance | These modules establish whether a lead qualified, an order was confirmed or a payment was allocated. A provider event cannot create or change those facts. |
| Reporting and automation | A reader compares authorized summaries and business outcomes by company, currency and period. Reporting reads ERP data without opening a connector session. |

Use the [embedded connector lifecycle](connector-subapplications-adr.md).
The ERP shell never holds provider credentials, calls provider APIs, loads
provider scripts or passes data between connector frames. An externally
hosted website can supply measurements through a connector without being
managed by Commerce. Measuring a site does not grant publishing rights.

## How a test would work

1. The source runs the experiment. Its connector maps stable property,
   experiment, variant and metric identifiers where available. Marketing
   can link an identifiable test without issuing delivery commands.
2. The site's consent controls govern assignment storage and measurement.
   The source defines the population, exposure rules and analysis method.
   Collection, raw events, sessions, visitor identifiers and processing stay with
   the website's analytics service and its connector. No raw clickstream,
   tracking pixels, cookies or session replay enter ERP records.
3. The connector supplies authorized measurements through the ERP API.
   Marketing presents the source's values and comparisons. A manager can
   record a decision without changing the external test.
4. A provider may count a demo request. CRM alone can confirm a qualified
   lead. Only an authorized, deterministic reference can link the two.
   Aggregate-only data supports aggregate comparisons. Leave unmatched
   outcomes unattributed and never infer identity from timestamps or totals.

## Proposed handoff and failure behavior

The ERP API would validate the connector installation, Environment, company,
source property and test before accepting a versioned report. Each summary
identifies the metric, definition, value or reason for its absence, unit,
revision, freshness and completeness. Preserve reporting periods, time zones,
variants, denominators and statistical methods when applicable and supplied.
Do not combine overlapping providers or invent missing dimensions.

Replaying the same source revision must have no effect. A correction supersedes
the prior report for the same source and test. Preserve its provenance.
A source change starts a separate series. Reject unauthorized
or incompatible data without changing the last accepted result.

When disconnected, stop new imports, flag the last authorized result as stale
and preserve business records. Missing measurements differ from a measured
zero. The source handles assignment failures under its own delivery rules.
If measurement fails, flag the gap. Neither failure may prevent ordering
or billing.

## Verification before implementation

Use these as acceptance checks for the future contracts and screens.

- A read-only analytics connection can show traffic for an external site.
  It cannot activate a test, change a page or access another company's data.
- A three-variant report can include a percentile and a rate. Reordering
  results preserves their meaning. A corrected count of 12 replacing 10
  displays 12 even after replay. A prior review still cites 10.
- A provider reports a purchase with no matching Sales order. Marketing can
  show the reported event. Sales and Finance remain unchanged and the event
  contributes no confirmed revenue or payment.
- Disconnect during checkout. The order can complete, the report shows its
  last successful refresh and a gap, and reconnecting does not duplicate
  measurements or orders.

## Dependency drafts for the owning teams

**ERP API — admit and read scoped website measurements.** The current
frontend has no published measurement interface to consume. Request a
versioned capability and summary contract with access checks, replay,
correction, freshness and optional attribution as described above. Verify
cross-company rejection, duplicate and corrected delivery, and unchanged
business records. The API owner defines operations, storage and migrations.

**Analytics connector — supply measurements for an authorized property.**
Request property mapping, supported metrics, experiment capabilities,
consent-aware collection boundaries and restartable synchronization against
the published interface. Verify a read-only source, denied access, outage
and recovery with synthetic data. Provider selection remains open.

Before implementation, link the owning issues and verify published contracts
in the frontend. Update the relationship map and user guides when those
concepts are adopted. No changes to today's navigation or data are required
to withdraw this proposal.
