# Engineering

See the [ERP expansion plan](architecture/erp-expansion-plan.md) for the ordered
delivery sequence, independent module/migration rules and mandatory workflow:
module-specific OpenERP functionality review, ADR, development, testing, local
deployment, then frontend integration and verification before the next module.
Every stage includes its required documentation and evidence. The
[OpenERP gap analysis](architecture/openerp-gap-analysis.md) records the source
comparison and high-level interactions separately.

Development, tests and first deployments use verified MetaTables local SQLite.
Platform deployment, including any triggering push or release tag, requires
explicit user approval after local evidence is ready. See the plan's
[local-first approval rule](architecture/erp-expansion-plan.md#local-first-verification-and-platform-approval).

The plan requires a separate ADR for each module, to be written before its
development starts. Each ADR will focus on backend API extensions and contracts
for the companion frontend. New Agent and MCP work is deferred.

The [OpenERP base foundations analysis](architecture/openerp-base-foundations-analysis.md)
maps shared business data and runtime capabilities to their proposed owners and
future introduction points, starting with ERP Base, which includes Parties.

The plan's [required module deployment guideline](architecture/erp-expansion-plan.md#required-module-deployment-guideline)
sets one backend workflow per module, module-specific API tags and matching
migration-job policies. The frontend uses one shared ERP static-site workflow,
artifact and UI tag, with affected-module tests. Shared dependencies and actual
build boundaries determine which consumers also need a release. The existing
workflows now define tag filters locally. Affected-module CI tag selection and
the approved platform rollout remain pending.
The [selective deployment analysis](architecture/module-selective-deployment-analysis.md)
provides the supporting evidence and implementation checks.

See the [CRM maintainer guide](crm/README.md) and
[CRM restructuring plan](crm/architecture/restructuring-plan.md).

Step 1's [Base frontend guide](base/README.md) separates its UI ownership
from the independent API and migrations in the API repository. Its
[verification record](base/verification.md) tracks local evidence and the open
platform approval gate.

The [single ERP site decision](application/single-erp-site.md) places CRM and
Business Directory in the shared main left navigation. ERP Base remains an
architectural name, not a frontend product name.

Step 3 has a [Catalog frontend guide](catalog/README.md) and verification record.

- [Purchasing local delivery](purchasing/README.md): supplier orders, full receipt and vendor-bill trace.

- [Manufacturing local delivery](manufacturing/README.md): recipes, ordered work and atomic full-batch stock/Finance trace.

- [Website and commerce local delivery](commerce/README.md): publication, scoped customer portal, service checkout and recorded payment trace.

- [Reporting and automation local delivery](reporting/README.md): source-linked snapshots, safe recovery and private local refresh schedules.

All 14 bounded local cycles are complete; see the expansion plan for final evidence and the still-open hosted approval gates.
