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
for the companion frontend. The [ERP MCP implementation plan](architecture/erp-mcp-plan.md)
tracks the separate assistant expansion, with phased delivery and module-owned
tools and skills.

The [OpenERP base foundations analysis](architecture/openerp-base-foundations-analysis.md)
maps shared business data and runtime capabilities to their proposed owners and
future introduction points, starting with ERP Base, which includes Parties.

The [deployment guideline](architecture/erp-expansion-plan.md#required-module-deployment-guideline)
uses one ERP API workflow with an ordered migration Job and one ERP static-site
workflow. Test affected modules and their consumers before promoting the shared
API.

See the [CRM maintainer guide](crm/README.md) and
[CRM restructuring plan](crm/architecture/restructuring-plan.md).

Step 1's [Base frontend guide](base/README.md) separates its UI ownership
from the independent API and migrations in the API repository. Its
[verification record](base/verification.md) tracks local evidence and the open
platform approval gate.

The [single ERP site decision](application/single-erp-site.md) places CRM and
Business Directory in the shared main left navigation. ERP Base remains an
architectural name, not a frontend product name.

The [User Preferences and module activation companion](architecture/module-activation-plan.md)
summarizes the ERP Settings and sidebar behavior and points to the API ADR.

The [connector subapplications ADR](architecture/connector-subapplications-adr.md)
describes the catalog and the host side of the configuration modal.

Step 3 has a [Catalog frontend guide](catalog/README.md) and verification record.

- [Purchasing local delivery](purchasing/README.md): supplier orders, full receipt and vendor-bill trace.

- [Manufacturing local delivery](manufacturing/README.md): recipes, ordered work and atomic full-batch stock/Finance trace.

- [Website and commerce local delivery](commerce/README.md): publication, scoped customer portal, service checkout and recorded payment trace.

- [Reporting and automation local delivery](reporting/README.md): source-linked snapshots, safe recovery and private local refresh schedules.

All 14 bounded local cycles are complete; see the expansion plan for final evidence and the still-open hosted approval gates.
