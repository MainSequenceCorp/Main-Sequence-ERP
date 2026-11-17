# ERP expansion plan

Status: proposed delivery sequence, 17 November 2026. This is a general execution
plan; detailed module designs belong in their own domain documentation when
that module starts. The separate [OpenERP comparison](openerp-gap-analysis.md)
records the research behind the sequence.

Step 1 now has a locally verified independent Base API, migration stream and
Business Directory screens in the shared ERP frontend. Its [module evidence](../base/verification.md) records
the delivery status. Platform deployment remains unapproved. The user has now explicitly authorized step 2 locally; its API ADR, extraction and companion frontend are implemented and locally verified. The actual local CRM inventory was empty; populated extraction was checked with controlled fixtures. Hosted release gates remain open.

Step 3 (Catalog) now has locally verified products/services, categories and units,
its own API/models/migrations, and screens/help in the shared ERP site. Its
[module evidence](../catalog/README.md) links the implementation and checks.
Platform release remains awaiting approval. The user has authorized all remaining
stages to continue locally in the delivery order below, starting with Sales.

Step 4 (Sales) now has locally verified quotations/orders, an independent API and
migration stream, and companion screens/help in the same ERP site. Its
[module evidence](../sales/README.md) records the bounded scope, executed checks
and remaining hosted gate. Step 5 (Finance) is also locally verified: invoices/bills, observed payments,
allocations/reversals and the Sales invoice trace pass with its own API/migrations
and companion frontend/help. Its [evidence](../finance/README.md) records the
bounded accounting scope and its passing checks. Step 6 (Projects and services)
is now locally verified: projects, delivery tasks, effort recording/reversal and
service order → delivery → draft invoice, with its own API/migrations and companion
frontend/help. Its [evidence](../projects/README.md) records 512 passing backend
checks and local browser verification. Step 7 (People) is locally verified with
independent employee/department/absence records, controlled Projects staffing,
companion screens and four guides. Its [evidence](../people/README.md) records
518 passing backend tests and local browser checks. Step 8 (Collaboration) is locally
verified with independent shared/project discussions, owner-gated audiences, message
history/retraction and companion screens/guides. Its [evidence](../collaboration/README.md)
records a 522-test ERP regression, an additional concurrency check and all 60 built
guides verified. Step 9 (Marketing) is locally verified with independent subscriptions,
mailing audiences, resumable local capture, explicitly simulated outcomes and existing
CRM follow-up links. Its [evidence](../marketing/README.md) records 530 passing ERP
tests and all 63 guides verified. Real outbound delivery remains outside this bounded
release. Step 10 (Inventory) is locally verified with independent stock policies,
locations, reservations, movements/returns and selected Sales/Finance handoffs. Its
[evidence](../inventory/README.md) records 536 passing ERP tests and all 68 built guides
verified. Step 11 (Purchasing) now has independent supplier orders, full service/physical
receipts and Finance-owned vendor bills, with companion screens and two guides. Its
[evidence](../purchasing/README.md) records 543 passing ERP tests and all 70 built
guides verified. Step 12 (Manufacturing) is now locally verified: recipes, sequential
work, full-batch component/output stock and optional Finance valuation, with its own
models/migrations and companion screens/three guides. Its [evidence](../manufacturing/README.md)
records 550 passing ERP tests and all 73 built guides verified. Step 13 (Website and
commerce) is now locally verified: published services, scoped portal access, one traceable
Sales checkout and Finance-recorded payment outcome, with its own models/migrations and
five guides in the shared artifact. Its [evidence](../commerce/README.md) records 557 ERP
checks passing across the full run and an identity-outage rerun, plus all 78 built guides.
Reporting and automation is next in the authorized local sequence.

The [base foundations analysis](openerp-base-foundations-analysis.md) records
the shared capabilities and ownership boundaries behind the first expansion
step: **ERP Base**, including Parties and shared reference data.

Continue the existing Vite frontend and FastAPI API repositories. Preserve the
implemented CRM and expand through independently owned modules, adding only
explicitly selected integrations between them.

Each module has companion backend and frontend workstreams in those respective
repositories. They develop against agreed public contracts, with their own
implementation tasks and verification, and integrate continuously.

The frontend is **one Main Sequence ERP static site**, using the existing CRM
site resource. Each installed module appears in the main left navigation with
its own submenu. Clicking a module opens that submenu without changing the
page; choosing a destination opens it within this same application. There is no
module selector or separate application transition. ERP Base is the backend architectural name;
its people and relationships appear under **Business Directory**, while shared
configuration (including currencies and numbering) appears under **Settings**.
These are navigation groups within the same frontend, with Base retaining data
and migration ownership. Module-owned UI folders do not create
separate websites, entrypoints or frontend deployment resources. One root build
produces the ERP artifact and its guides. Backend APIs, models and migrations
remain independently owned and released. See the [shared-site decision](../application/single-erp-site.md).

Every module follows the same required workflow: **module functionality review → ADR and design documentation
→ development and implementation documentation → testing and evidence
→ local deployment and operational documentation → frontend integration,
user documentation and verification**. Documentation is required at every stage,
not postponed until the end. Complete this cycle before starting the next module,
subject to the explicit local sequencing exceptions below. Platform deployment
and its evidence require separate user approval. This also applies to the CRM
extraction step and subsequent releases of an existing module.

## Functional reference and documentation at every stage

Use the supplied `mart-e/openerp` repository as the functional reference. Before
writing each module’s ADR, inspect that module’s relevant source at a recorded
commit and map its business objects, operations, rules and interactions. Use
that review to build the ADR: its chosen scope, API, rules and integrations must
be traceable to the reviewed functionality and explained adaptations.
The existing repository-wide comparison establishes delivery order; it does not
replace this module-specific check. Reimplement the selected business behavior
using our independent modules, MetaTables, existing identity and shared frontend.
Do not claim OpenERP parity from matching module names or generic CRUD screens.

Keep detailed source mappings inside the module's engineering documents, not in
this general plan. Link the source files and mark each capability as implemented
and verified, adapted with an explained difference, pending, or explicitly
out of scope for the bounded release. Record omissions and their future owner;
do not silently drop functionality or imply that an unverified draft is complete.

| Stage | Required documentation and exit evidence |
| --- | --- |
| Functionality review | Inspect the module in the supplied OpenERP repository before writing its ADR. Record source commit/files, behavior, interactions and the functionality mapping that will inform the ADR. |
| ADR / design | Use the completed functionality review to define scope and decisions; API, model and migration ownership; rules, permissions, dependencies, compatibility and selected integrations. New Agents and MCP remain excluded. |
| Development | Maintained domain concepts and business rules; actual API requests/responses/errors; model and migration notes; backend/frontend contract agreement; implementation status and known gaps. |
| Testing | Reproducible commands, runtime and source identity, fixture scope, expected scenarios, actual outcomes and limitations. Distinguish executed local integration from unit tests, mocks, planned tests and hosted evidence. |
| Local deployment | Setup and launch instructions, migration order and results, exact revisions/artifacts, readiness evidence, configuration and access requirements, recovery procedure and remaining platform approval/release gates. |
| Frontend integration and verification | Module-owned user guide integrated into the shared documentation site and its General/Modules sidebar; navigation and task instructions; permission/conflict/error behavior; real API/browser, responsive and accessibility evidence; links to matching backend contracts. Verify the documentation requirements below before closing the stage. |

Each stage updates its documents alongside the work and runs applicable
validation/build/link checks before it is marked complete. Maintain a short
module status/evidence index linking those documents in both repositories.
Engineering and deployment material stays outside the end-user guide. A module
with missing or stale required documentation has not passed that stage.

## Required shared documentation structure for every module

The ERP has **one documentation site at `/docs/`**, shipped in the same static
artifact as the application. Its landing page introduces the whole ERP.
Every documentation page must retain the same left navigation, in this order:

1. **General**, starting with **Overview**, for application-wide guidance.
2. **Modules**, with each module's overview and feature guides grouped beneath
   its user-facing name. The current order is **CRM, Business Directory,
   Catalog, Sales, Finance, Projects and services, People, Collaboration, Marketing, Inventory, Purchasing, Manufacturing, Website and commerce, Settings**. Add future modules to this shared group in the agreed
   application navigation order.

Users must be able to reach another module's guide from any documentation page
without returning to the homepage. Shared configuration such as currencies,
languages and number sequences belongs under **Settings**. Use **Settings** as
the visible label in both the application and its documentation. Business
Directory contains shared people, organizations, relationships and preferences;
Base remains the architectural owner of both groups.

Each module continues to own its authored pages under `docs/<module>/` and its
navigation manifest under `documentation/<module>/`. Compose those manifests
through the single site configuration and shared navigation in
`documentation/erp/`. Do not introduce separate per-module documentation sites,
Docusaurus configurations or isolated sidebars. Preserve existing feature Help
URLs when adding or reorganizing modules.

The application must expose **Documentation** at the bottom of its left menu
using the Command Center SDK navigation pattern. It opens the shared help
landing; feature **Help** actions open the relevant guide directly. Keep the
return-to-application link and protect unsaved forms when leaving the app.

For every module addition or change, update its actual user documentation,
module navigation and shared documentation composition alongside the frontend.
Updating only the application menu or a link on the help homepage is insufficient.
Before the module passes frontend integration, run documentation validation and
the combined build, then verify the built guides in a browser: General precedes
Modules on every page; module and feature links work; existing Help URLs remain
valid; and the shared sidebar works on desktop and mobile. Record that evidence
in the module's verification documents. Missing guides, stale instructions or
incorrect shared navigation leave the stage incomplete.

## Required ADR for each module

This general plan requires a separate ADR to accompany each module. Write that
ADR after reviewing the module’s OpenERP functionality at the start of its
delivery step, before development starts. The
plan itself is not an ADR and does not establish that those ADRs already exist.

Each module's ADR will focus on extending the backend API: domain
boundaries, object models, independent migrations, deterministic operations,
HTTP endpoints and payloads, validation, authorization, compatibility, selected
business integrations, testing and deployment. Frontend work consumes these
contracts; detailed screen and interaction design belongs to the companion
frontend workstream.

New Agents, MCP tools, tool discovery, prompts and agent deployment design are
deferred to a separate future phase. They are not deliverables of these API ADRs or
module-completion requirements. Preserve the existing CRM's public consumers
and behavior during extraction, with regression checks where affected; this
does not add new Agent or MCP functionality.

## Local-first verification and platform approval

All module development, mutation tests and first deployments run in MetaTables
local mode. Before migrations or test writes, verify the actual runtime reports
`local_mode: true`, `dialect: sqlite`, an initialized ready database and the
expected local DataSource. A loopback URL alone is insufficient. Never fall
back to hosted discovery when the local runtime is unavailable.

Apply the module's migrations locally, run its API and companion frontend
locally, and verify their integration before proposing a platform release.
Keep fixture data local. Record local evidence separately from platform evidence;
SQLite checks do not establish production-engine behavior.

**Deployment to the platform requires explicit user approval after local
verification.** Prepare the reviewed changes, migration results, tests and
release scope before requesting approval. Local commits are permitted; a push,
release tag, workflow reconciliation or other action that can trigger platform
deployment is not permitted without that approval. Passing CI is not approval.
Release automation must enforce this approval gate before publishing deployment
tags; it must not promote changes merely because they passed tests.

When platform deployment is not approved, finish all authorized local work and
mark the module locally verified, awaiting approval. Its platform deployment
and final hosted frontend integration gates remain open. The user has explicitly authorized CRM extraction (step 2) to proceed locally before Base’s hosted release. This is a local sequencing exception, not platform approval. The user subsequently authorized step 3 (Catalog) locally after committing the completed CRM adoption. The user has now authorized all remaining stages locally. Continue Sales through Reporting and automation in the stated order, completing each module’s local review/ADR/development/testing/deployment/frontend/documentation cycle before starting the next. This authorization does not close or waive any hosted release gate.

## Starting point

The other chats have already delivered the CRM domain relocation, stored email
conversations and Lead associations, Campaign workflows, and SDK-control
localization. Reuse those changes. The relocation chat owns its current
deployment verification; local checks and a deployed frontend do not by
themselves establish completion of the API and assistant rollout.

Main Sequence SDK 9.0.40, ms-tau-sdk 3.0.2 and the refreshed
[platform Agent guidance](../../.agents/skills/mainsequence_platform/agents/code_repository_to_agent/SKILL.md)
support several domain Agents in one repository. The earlier one-Agent-per-branch
restriction is superseded. The SDK update and this plan are local changes;
their verification record is maintained in the API repository's
`engineering/crm/verification/sdk-upgrade-2026-11-17.md`.

## Rules for every module, from its first implementation

- Each module owns its data models, physical tables, migration provider,
  revision history and version table. New modules never add their tables or
  revisions to CRM's migration stream.
- Each module also owns its services, public contracts, HTTP API adapters, UI,
  permissions, tests, fixtures, documentation, development guidance,
  configuration, scripts, jobs and assets.
- A module works with only its declared prerequisites. Business independence
  permits a small explicit dependency, such as Sales on Base and Catalog.
  Optional integrations must not become hidden requirements.
- Only the owner writes a module's records. Other modules use its public
  operations or published read contracts. Shared infrastructure contains
  transport, identity and other technical concerns; shared business records
  belong to named modules with one owner.
- Keep build inclusion, server enablement and user authorization separate.
  Disabling a module must remove its routes, navigation and jobs without
  erasing its data. This is distinct from uninstalling it.
- Deterministic application operations are available through the backend API
  independently of the frontend.

## Delivery order

This is the proposed implementation order, chosen to complete the existing
customer-to-payment flow before physical operations. Each row is a bounded
release; it does not promise the full feature depth of an enterprise suite.

The agreed first expansion step is **ERP Base — shared business foundation**.
Build one independently owned module for people and organizations (Parties),
operating companies, countries and subdivisions, languages and locale preferences,
currency definitions and precision, and shared settings/numbering contracts.
These are internal Base components with Base-owned models and migrations.

With Base locally verified and the user’s explicit step 2 authorization,
extract shared contacts and organizations from CRM into those Base models as
the second step. Preserve identifiers, affiliations, history and public contracts. CRM
continues to own prospecting, opportunities, follow-ups, conversations and
Campaign workflows, and consumes shared records through Base's public contracts.
Base access does not grant access to another module's business records. Reuse
Main Sequence identity and runtime services, MetaTables and Command Center.

The existing CRM rollout and verification remain prerequisites. Establish module
registration, explicit dependency checks and the independent migration convention
as part of the first step. Verify Base without CRM; the second step verifies CRM
with Base as its declared foundation. Frontend work accompanies both steps from
their contract design onward.

Every completion gate below is additional to the mandatory five-stage workflow.
A row is complete only when its backend is deployed, its companion frontend is
integrated and verified against that deployment, and its stated gate passes.

| Order | Module or enabling step | General approach | Completion gate |
| --- | --- | --- | --- |
| 1 | ERP Base — shared business foundation | Review the module’s OpenERP functionality and use it to write its ADR; establish shared contacts/organizations, operating companies, geography, languages/locales, currencies/precision and common settings/numbering contracts. Build Base-owned models, migrations and object-management APIs, with companion frontend screens. | Base installs and runs without CRM; backend operations and frontend management work together against the agreed contracts. |
| 2 | CRM extraction and adoption of Base | Review the module’s OpenERP functionality and use it to write its ADR; migrate CRM's shared identity into the verified Base models, preserving identifiers and history. Adapt CRM services and its frontend to consume Base while retaining CRM-owned business behavior. | Existing records and relationships reconcile; CRM's API and UI checks pass against Base, with one authority for shared identity and compatibility for existing consumers. |
| 3 | Catalog | Review the module’s OpenERP functionality and use it to write its ADR; establish independently owned products/services and units used by commercial modules. | Catalog works with its declared foundations and its own migration history. |
| 4 | Sales | Review the module’s OpenERP functionality and use it to write its ADR; build quotations and orders independently, then add the optional CRM-to-Sales integration. | Sales works without CRM; with the integration enabled, an opportunity can produce a linked quotation/order. |
| 5 | Finance | Review the module’s OpenERP functionality and use it to write its ADR; add the invoicing/payment flow and decide the initial accounting boundary. Establish the financial record authority before linking Sales. Expand accounting depth in later Finance releases. | Order, invoice and payment can be traced and reconciled; independently entered Finance records also work. |
| 6 | Projects and services | Review the module’s OpenERP functionality and use it to write its ADR; introduce delivery projects and service work independently, then connect sold services and billable delivery. | A service order can progress through delivery to billing without turning CRM follow-up Tasks into project tasks. |
| 7 | People | Review the module’s OpenERP functionality and use it to write its ADR; introduce employee and workforce records separately from platform users. Connect Projects and Finance only through selected integrations. | Employee operations work independently; authorized staffing/time/expense handoffs are verified where included. |
| 8 | Collaboration | Review the module’s OpenERP functionality and use it to write its ADR; extend existing record conversations into a reusable collaboration module. Migrate only deliberately shared behavior; retain CRM email provenance and audience rules. | Collaboration works on its own records and can attach to authorized domain records without widening their access. |
| 9 | Marketing | Review the module’s OpenERP functionality and use it to write its ADR; build delivery, audience and measurement capabilities alongside existing CRM Campaigns; integrate them explicitly. | A bounded campaign can move from audience to delivery outcome and a linked CRM follow-up without duplicating the existing task graph. |
| 10 | Inventory — Supply chain, part 1 | Review the module’s OpenERP functionality and use it to write its ADR; establish stock records and movements, then add Sales fulfillment and Finance valuation integrations. | Stock receipts, movements and deliveries reconcile; the module works without Sales. |
| 11 | Purchasing — Supply chain, part 2 | Review the module’s OpenERP functionality and use it to write its ADR; establish supplier purchasing independently, then connect Inventory receipts and Finance bills. | A purchase can be traced through receipt and supplier billing; purchasing services does not require Inventory. |
| 12 | Manufacturing | Review the module’s OpenERP functionality and use it to write its ADR; build production on declared Catalog/Inventory prerequisites, then connect Purchasing and Finance where selected. | A bounded production flow reconciles components, finished goods and its financial handoff. |
| 13 | Website and commerce | Review the module’s OpenERP functionality and use it to write its ADR; add public acquisition and customer self-service first, then commerce through existing Catalog, Sales and Finance contracts. Physical-product commerce also requires Inventory integration. | Public/portal access is distinct from internal access; a checkout creates one traceable order and payment outcome. |
| 14 | Reporting and automation | Review the module’s OpenERP functionality and use it to write its ADR; consolidate cross-module reporting and operational automation using the contracts established in earlier releases. | Reports reconcile to source records; authorized workflows expose progress, failures and safe recovery. |

Reporting, audit, operational visibility, notifications and documented recovery
start with each module. Step 14 adds the independent cross-module product.
Likewise, existing CRM collaboration and Campaigns remain useful before steps
8 and 9. Payroll, subscriptions, advanced manufacturing, enterprise finance and
other deeper capabilities become later releases of their owning modules.

## Backend and frontend responsibilities

| Workstream | Owns | Boundary |
| --- | --- | --- |
| Backend — existing API repository | Persistent object models, migrations, reference-data seeding, create/read/update/archive/merge operations where applicable, relationships, validation, permissions, concurrency, audit and HTTP API contracts. | Authoritative business operations work without a browser. Only the owning backend writes its records. |
| Frontend — existing Vite repository | Navigation, resource lists/details, forms, pickers, user workflows, drafts and loading/error/conflict feedback, localization, accessibility, responsive layout and end-user guidance. | Uses backend contracts and returned capabilities. Client validation improves feedback; the backend enforces rules and authorization. Frontend types and view state do not become persistence models or migrations. |
| Joint contract and integration work | Request/response schemas, stable identifiers, actions, capabilities, errors, pagination/filtering, version semantics and compatibility expectations. | Agree these before implementation, develop both sides alongside one another, and verify against the real API before completion. Contract fixtures enable independent frontend progress but do not establish live integration. |

For example, Base's backend owns supported language/currency records and stored
preferences; its frontend owns selection controls, translated labels and display
formatting using those contracts. Financial precision remains backend-enforced.
CRM's frontend can continue presenting contacts while shared identity operations
are handled by Base and opportunity operations remain in CRM.

Give each workstream its own tasks, tests and release evidence. Release compatible
backend contracts and migrations before the frontend version that requires them;
coordinate the changeover without requiring identical repository commits.

## Independent data and migrations

Use this ownership pattern in the appropriate repository. Storage models,
migration providers and HTTP API adapters belong to the API repository. The
frontend's corresponding `src/erp/<module>/` holds its UI, API client and view
types; its tests, documentation and assets remain frontend-owned.

| Material | Domain-owned location |
| --- | --- |
| Business code and data models | `src/erp/<module>/`, including `models/` and storage models such as `metatables/` |
| Migration provider, registry and revisions | `src/erp/<module>/migrations/` |
| HTTP API adapters | `api/erp/<module>/` |
| Instructions and development skills | `.agents/domains/<module>/`, `.agents/skills/domains/<module>/` |
| Tests, including migrations and API behavior | `tests/erp/<module>/` |
| User/API and maintainer documentation | `docs/<module>/`, `engineering/<module>/`; frontend module navigation under `documentation/<module>/`, composed by the one shared documentation site under `documentation/erp/` |
| Configuration, scripts, jobs and assets | Corresponding `config/`, `scripts/`, `jobs/`, `assets/` paths under `erp/<module>/` |

Each migration provider explicitly registers only its module's storage models,
uses its own SQLAlchemy metadata and a uniquely named Alembic version table, and
records only its own revisions. Sharing a physical database is permitted;
sharing one global migration history is not.

Base follows this same pattern under `src/erp/base/` and
`src/erp/base/migrations/`. Parties, operating companies and reference data are
components of that module. CRM, Catalog, Sales and Finance each retain their own
providers; depending on Base never places their domain tables in Base's history.

The parallel CRM relocation work places its authored history under
`src/erp/crm/migrations/`, preserving its provider identity, applied revisions
and physical table identities. That relocation is separate from Base delivery
and from the step 2 extraction. Do not regenerate, renumber or reapply the
existing history as a new initial migration.

The Base module introduces its own migration history. Existing applied
CRM revisions remain CRM-owned; coordinate additive migration and data mapping
steps through the respective owners to establish one authoritative shared
identity. Verify preserved CRM links and behavior before switching ownership.

An integration owns its own link/execution records and migration stream if it
needs persistence, under `src/erp/integrations/<integration>/`. It must not
alter both modules' tables from a third provider. Changes to a module's table
belong to that module's migrations.

Run only the selected providers and their declared prerequisites, in dependency
order, through deployment migration Jobs before dependent resources activate.
A shared coordinator may order the Jobs/providers; it owns no domain schema.
Verify fresh installation, upgrade from existing data, repeat execution, and
module absence. Preserve data when a module is disabled. Use additive schema
changes so a failed rollout does not break the still-serving release.

## Business API integrations

Introduce a connection only after both modules work independently. Start with
CRM–Sales, Sales–Finance and Sales–Projects; later add Purchasing–Inventory,
Inventory–Finance, Manufacturing–Inventory and Commerce–Sales.

For each connection identify the source record, owning command, result link,
permissions and recovery path. An uncertain response requires reconciliation;
it must not blindly create another order, invoice or payment. Existing CRM
commands do not promise global idempotency or replay.

These integrations invoke the owning modules' deterministic services and public
API contracts. Agent orchestration and MCP exposure will have separate future
ADRs when that work enters scope.

## Required module deployment guideline

Agreed on 17 November 2026. Apply this convention to every module as it is
introduced. The guideline is adopted; workflow changes and release automation
still require implementation and verification.

1. **One backend workflow per module; one frontend workflow for ERP.** Keep
   independent backend declarations in the API repository. Preserve existing CRM
   workflow filenames and resource identities; add backend workflows for Base
   and subsequent modules. The frontend retains the existing single static-site
   workflow and resource and includes every installed module in its one artifact.
   Do not add a Static Site or frontend deployment workflow for each module.
2. **Release each backend module through its own immutable Git tag.** Use
   `v<major>.<minor>.<patch>-<module>`, such as `v1.2.3-crm` or `v1.0.0-sales`.
   Configure `spec.automatic_redeployment.tag_regex` on every represented
   resource in the module's connected execution group, including migration
   Jobs. For CRM, the matching pattern is
   `^v[0-9]+[.][0-9]+[.][0-9]+-crm$`. Align the current CRM API, migration Job
   and existing assistant policies; this adds no new Agent functionality.
   Ordinary branch pushes must not trigger normal redeployment of tag-gated
   modules. Tags are repository release events, not container labels.
3. **Keep migrations within their owning module.** Each workflow runs its own
   migration provider before activating its dependent API. Preserve separate
   model ownership, revision histories and version tables. A shared global
   migration step must not force unrelated modules into one deployment group.
4. **Backend CI selects, tests and tags only affected modules.** Maintain an explicit
   mapping of module paths, shared build inputs and dependencies. Compare with
   each module's last successfully deployed revision, including all intervening
   changes. Classify changed and deleted paths before tagging; unresolved
   ownership stops release selection. Test affected modules and consumers,
   serialize releases per module and Environment, require explicit user approval
   for platform deployment, and only then push each tag separately.
   Record the resulting deployment outcome; creating a tag does not complete
   the release.
5. **Coordinate shared dependencies explicitly.** Shared libraries, lockfiles,
   build settings and frontend shell changes include their affected consumers.
   A compatible Base service change can release Base alone after consumer
   compatibility checks; changed Base code embedded in another module's artifact
   requires releasing that consumer. Verify prerequisite schema/API versions
   before releasing dependents. Workflow `needs` is local to its file, so use
   release coordination for cross-file and cross-repository dependencies.
6. **Release the single ERP frontend independently of backend modules.** Use
   its own tested commit, version and shared frontend tag, such as
   `v1.0.0-erp-ui`. Verify all required backend contracts first, then release and
   verify the one compatible frontend artifact. Record backend and frontend
   versions together. Backend-only changes do not require a frontend release
   when its contracts remain compatible.
7. **Respect the actual build boundary.** Each module's API ADR identifies its
   independently deployed backend unit and prerequisites. All module UI is
   compiled by the one root frontend build. A change to included frontend code
   rebuilds that shared artifact; a module tag cannot isolate part of it. CI
   selects affected module tests plus shared-shell/integration checks, then
   promotes the ERP artifact once. Keep API image-build scope separate from
   resource selection; verify actual build behavior before claiming savings.
8. **Verify selection and deployment before completing the module.** Validate
   complete workflow declarations through the platform. Prove that a module
   tag selects only its intended group, unrelated active revisions remain
   unchanged, migration failure blocks its dependent API, and prerequisite and
   frontend compatibility checks succeed. Observe build activity separately
   from deployment activity.

The [selective deployment analysis](module-selective-deployment-analysis.md)
contains the supporting platform evidence, examples and implementation checks.
Detailed deployment design belongs to each module's API ADR and companion
frontend workstream; the five-stage delivery workflow below remains mandatory.

## Required workflow for every module

First complete and document the module-specific OpenERP functionality review.
Then apply these five stages in order to every delivery-table row. Repeat the cycle
for each later bounded release of a module. Detailed decisions and evidence
belong in that module's engineering documentation.

| Stage | Required work | Completion evidence |
| --- | --- | --- |
| 1. ADR — Architecture Decision Record | Use the documented module functionality review to create the module's own API-extension ADR before development: scope, decisions and rationale, dependencies, model/migration ownership, object-management operations, HTTP contracts, validation/permissions, selected business integrations, compatibility and acceptance criteria. | The module is accompanied by a written ADR defining backend implementation direction and the API contract consumed by the frontend. Agent and MCP design remain deferred. |
| 2. Development | Implement backend models, migrations, deterministic object management and HTTP API contracts. Develop the companion frontend alongside it against those contracts. Include selected business integrations, maintained concepts/business rules, API examples/errors and model/migration documentation. | Backend and frontend implementations are ready for verification, with each module retaining its own records and migrations. |
| 3. Testing | Verify fresh installation and upgrades, business rules, permissions, contracts, backend-only use, frontend behavior and selected integrations in confirmed MetaTables local mode. Exercise migration reconciliation, concurrency and recovery where relevant; check existing behavior is preserved. | Local checks and end-to-end scenarios pass, with a reproducible test report, actual runtime/source identity, fixture scope, limitations and separate backend, frontend and migration evidence. |
| 4. Deployment | Perform the first deployment locally against MetaTables local SQLite. Prepare release evidence and obtain explicit user approval before any platform deployment or triggering push/tag. After approval, run the module's migration Jobs and deploy through its own workflow and release tag; verify exact revisions, active schema and live operations. | Local deployment passes first. Platform deployment is either explicitly awaiting approval or approved and verified; maintain setup/launch/recovery instructions and record approval, tags, revisions and migration results. |
| 5. Frontend integration and verification | Verify the companion frontend against the locally running API first. Integrate the module's current user guide into the shared General/Modules documentation structure and verify its built navigation on desktop and mobile. After platform approval and backend readiness, release the compatible shared ERP build through the one frontend workflow and tag, and verify real user workflows, permissions, loading/error states and selected handoffs. | Ship the module-owned guide in the one documentation site and ERP artifact; pass the shared documentation requirements, navigation/link/build checks, and record local integration evidence separately. Module completion requires approved platform deployment and verified hosted frontend/backend integration. |

Frontend design and development use the API ADR's contracts and continue alongside
backend work in stages 2–3. Frontend design decisions stay in frontend-owned
documentation. Stage 5 is the final deployed integration gate; it does not
postpone all frontend work until the backend is finished. Contract fixtures and
local browser checks support development, while completion requires verification
against the actual deployment.

Record the current stage, ADR link, backend/frontend revisions and verification
evidence in the module's engineering documentation. A failed stage returns work
to the owning workstream; repeat the affected checks and deployment before
closing the stage. A backend-only deployment or an unfinished frontend leaves
the module incomplete. Do not start the next module while a required stage or
acceptance criterion remains open.

The user explicitly authorized local Base, CRM extraction and Catalog work before
their approved hosted releases. The user subsequently authorized all remaining local stages. Continue from Sales
through Reporting and automation without requesting repeated local-stage approval.
Complete each local cycle before proceeding, and record pending hosted gates
separately. The same workflow and documentation requirements apply to each module;
platform deployment and triggering pushes/tags still require explicit approval.
