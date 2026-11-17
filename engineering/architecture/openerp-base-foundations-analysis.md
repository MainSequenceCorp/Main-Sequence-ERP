# OpenERP base foundations and future ERP needs

Reviewed 17 November 2026. This is a source analysis and a set of proposed
ownership boundaries, not an implementation specification. The agreed first
expansion step is **ERP Base — shared business foundation**, including Parties,
operating companies and shared reference data. Build and verify Base's models
and operations first; step 2 extracts CRM's shared identity into those models.
Both steps have companion backend and frontend workstreams. See the [general expansion plan](erp-expansion-plan.md)
and [business-module comparison](openerp-gap-analysis.md).

## Scope and main finding

The inspected source is `mart-e/openerp`, branch `14.0`, commit
[`b8c8006f649f`](https://github.com/mart-e/openerp/commit/b8c8006f649f9f33f271a9dfc1434bb8ffae8798).
Its [base manifest][base-manifest] declares an automatically installed kernel
with no addon dependencies. Its [model inventory][base-models] combines shared
business records, reference data, security, configuration and application-runtime
services. The review inspected that inventory, representative implementations
and adjacent addon manifests. It did not run Odoo or verify current providers
or jurisdiction-specific requirements.

Our architecture should reproduce the necessary capabilities through explicit
owners. Main Sequence, MetaTables, FastAPI and Command Center already supply
parts of the runtime. Business foundations still require application models and
policies. ERP Base owns the cohesive shared foundation with its own models and
migrations. CRM, Sales, Finance and other domains retain their own tables and
migration histories while depending on Base through explicit contracts.

## Shared business foundations

The agreed boundary groups Parties, operating companies and reference data as
internal components of ERP Base. They are not separate independently deployed
modules. Detailed schemas and the interfaces below remain design work.

| Capability in OpenERP base | What it provides | Recommended owner and timing in our ERP |
| --- | --- | --- |
| Partners: `res.partner`, categories, titles and industries | People, organizations, contact methods, related contacts and address records. | **Base / Parties, step 1:** establish models and operations. **Step 2:** extract CRM's shared identity while retaining CRM-specific relationship state and history, including existing affiliation history. |
| Operating companies: `res.company` | The companies operating the ERP, with a linked partner, company hierarchy, currency and business-document presentation settings. | **Base / operating companies, step 1.** Each operating entity references its organization in Base / Parties. Sales/Finance own their entity-specific commercial/accounting configuration. |
| Countries and subdivisions: `res.country`, `res.country.state`, `res.country.group` | Geographic codes, address formats, states and country groupings. | **Base / reference data, step 1.** Stable codes and controlled seed updates serve Parties and later business modules. Domain-specific country groupings remain with their domain. |
| Languages: `res.lang`; translations: `ir.translation` | Language definitions, formatting conventions and translated application/model text. | **Base / localization, step 1.** Own language definitions and shared locale preferences, including contact communication preferences. Reuse Command Center's host-locale integration; each module still owns its translated UI and documents. |
| Currencies and rates: `res.currency`, `res.currency.rate`; `decimal.precision` | Currency codes/symbols, rounding, date/company-specific exchange rates and conversion helpers; named precision settings. | **Base / currencies and precision, step 1**, owns definitions and shared amount/rounding conventions. **Finance** owns persisted exchange rates and financial conversion policy. Existing CRM currency codes alone are insufficient. |
| Banks and accounts: `res.bank`, `res.partner.bank` | Bank identities and account records linked to a partner, with currency and company context. | **Finance** owns bank accounts and payment details, referencing Parties. Introduce with payment operations. Access to a party must not expose all its bank details. Provider connectivity is additional work. |
| Numbering: `ir.sequence`, `ir.sequence.date_range` | Configurable prefixes, padding, counters and company/date-range scopes. | **Base** provides the common numbering contract and owns any shared allocator state. Sales, Finance and Purchasing own document issuance policies and lifecycle; define atomic allocation/issuance behavior in their detailed designs. |
| Company-dependent properties and defaults: `ir.property`, `ir.default` | Values and defaults scoped by company, record or user. | **Base** owns shared defaults and settings-scope conventions. Each domain owns its typed business settings, such as Finance's accounting treatment for a customer and operating entity. |

Evidence: [partners][partners], [companies][companies], [countries][countries],
[languages][languages], [currencies][currencies], [banks][banks],
[sequences][sequences], [company properties][properties], [defaults][defaults].

Currency definitions, exchange-rate history and the amounts on a transaction
have different owners and lifecycles. Sales and Finance must preserve the values
and conversion evidence used for issued documents; subsequent edits to a party
address or a rate must not silently rewrite their historical meaning. Detailed
snapshot rules belong in those modules' designs.

### Operating companies are a separate business concept

Three identities should remain explicit:

1. **Party organization:** who the organization is, whether a customer, supplier
   or one of our own companies.
2. **Operating business entity:** which company sells, buys, invoices or employs
   people, with its own business configuration.
3. **Platform Organization / Environment:** the platform ownership and execution
   context; it does not itself define a legal entity or accounting ledger.

For example, one platform Organization could operate an Austrian company and a
German company. Both could trade with the same customer party. Each order and
invoice identifies the issuing operating entity; the customer identity is
reused, while accounting configuration and access remain explicit. This is a
proposed business capability, not a claim that current CRM already supports it.

An Environment must not be used as a substitute for operating-company identity.
Likewise, platform runtime context does not automatically select a MetaTables
storage binding. The installed [Environment guidance][environment-skill] and
[migration guidance][migration-skill] distinguish those responsibilities.

## Runtime capabilities bundled into base

These are useful capabilities to account for, but their presence in Odoo does
not make each one a new ERP business module for us.

| Base capability and representative models | Current reuse and remaining work |
| --- | --- |
| Users, groups and access: `res.users`, `res.groups`, `ir.model.access`, `ir.rule` | Reuse Main Sequence's verified human/workload identity and Teams. Each business module still implements its capabilities, record visibility and operating-entity restrictions. Existing CRM policies are not automatically policies for every ERP module. |
| Model/field catalog and external identifiers: `ir.model`, `ir.model.fields`, `ir.model.data` | Reuse SQLAlchemy and MetaTables contracts/catalog. Preserve stable application UUIDs and source-system mappings. Domain APIs own their public contracts; a generic catalog does not replace those contracts or their authorization. |
| Addon installation and dependencies: `ir.module.module`, dependency/exclusion records | Use explicit ERP module registration, prerequisites, enablement and independent migration providers. Main Sequence deploys repository resources; application module composition remains our responsibility. Disabling a module preserves its records. |
| Menus, views, actions, QWeb and assets: `ir.ui.menu`, `ir.ui.view`, `ir.actions.*` | Reuse Vite/React and Command Center navigation, controls and resource contracts. Each module contributes authorized routes, screens and actions. We do not need a second XML/QWeb application framework. |
| File attachments: `ir.attachment`, image helpers | Establish reusable file handling when a real module first needs uploads: storage adapter, metadata, record links and download authorization. Confirm the applicable platform storage API before selecting it. Define ownership and migrations for any shared persisted file service; domain links and visibility remain explicit. This is narrower than a Documents application. |
| Printable documents: `ir.actions.report`, `report.paperformat`, layouts | Add document rendering for quotations and invoices when Sales/Finance need it. Reuse renderer infrastructure, while each module owns templates, permitted data and issued artifacts. Operational PDFs are separate from cross-module analytics. |
| Scheduled and server actions: `ir.cron`, `ir.actions.server` | Reuse platform Jobs for scheduled execution. Modules own deterministic commands, execution state and recovery rules. A job scheduler does not supply business approvals or a workflow product; those can grow in the later Automation module. |
| System settings: `ir.config_parameter`, `res.config.settings` | Reuse platform Secrets and target configuration for infrastructure. Keep business settings in their module's typed models and migrations. User preferences, entity settings, deployment constants and secrets have distinct scopes. |
| Outbound mail transport: `ir.mail_server` | Treat delivery adapters, credentials and sender identity as explicit integrations. CRM email capture, Collaboration discussions and Marketing campaigns remain distinct capabilities. SMTP support alone does not provide inbound sync, delivery tracking or marketing automation. |
| Saved filters, defaults and export selections: `ir.filters`, `ir.default`, `ir.exports` | Reuse list/filter controls and the current CRM transfer pattern where appropriate. Each module owns its allowed export fields and commands. Any later shared preference service needs user scope and resource authorization. |
| Technical logging and maintenance: `ir.logging`, `ir.autovacuum`, demo/install helpers | Reuse platform observability and jobs. Continue module-owned activity events and provenance. Technical logs do not by themselves establish a complete business audit history. Test/demo fixtures stay with their modules. |

Evidence: the [base model inventory][base-models], [users][users],
[model catalog and access][model-catalog], [record rules][record-rules],
[module lifecycle][modules], [attachments][attachments], [reports][reports],
[scheduled actions][cron], [server/UI actions][actions], [mail transport][smtp],
[exports][exports] and [filters][filters]. Platform scheduling and configuration
are documented in the installed [workflow guidance][workflow-skill].

## Common foundations that are outside base

Some capabilities may feel foundational but are separate addons in this source:

| Capability | Actual source location | Consequence for our ownership |
| --- | --- | --- |
| Products, variants and price lists | [`product`][product] | Keep Catalog independent, with an explicit Base dependency where needed. |
| Units of measure and conversions | [`uom`][uom] | Start with an explicit Catalog-owned capability; consider a separate owner only if needed. |
| Taxes, payment terms and accounting | [`account`][account] | Finance owns financial policy; address geography and a stored tax identifier do not implement it. |
| Working calendars and resources | [`resource`][resource] | Introduce alongside Projects/People scheduling requirements. |
| Discussions, messages and activities | [`mail`][mail] | Preserve CRM's existing email/interaction work; extract only deliberately reusable Collaboration responsibilities. |
| Trigger-based automation rules | [`base_automation`][automation] | Distinguish scheduled execution from a general business-rule engine. |
| Import UI, signup, OAuth and VAT validation | [`base_import`][imports], [`auth_signup`][signup], [`auth_oauth`][oauth], [`base_vat`][vat] | Names containing “base” do not mean membership of the base addon. Reuse our identity/transfer stack and add domain-specific validation at the appropriate step. |

## What the current application actually provides

- **Identity and policy:** CRM installs Main Sequence request identity and checks
  the effective person's application capabilities. That is a reusable pattern,
  not a completed multi-domain authorization system. See the API repository's
  `docs/crm/api/conventions.md`.
- **Contacts and organizations:** current Contact, Company and affiliation
  records are the extraction source. Existing CRM Company records represent
  organizations being tracked; they are not an operating-company ledger model.
- **Money:** `src/erp/crm/metatables/deal.py` stores deal amounts and a currency
  code. It does not establish an ERP currency/rate/conversion service.
- **External identities and activity:** CRM already has `SourceIdentity` and
  `ActivityEvent` models. Preserve their mappings and history during extraction;
  extend the patterns deliberately for other domains.
- **Localization:** the [frontend maintainer guide](../crm/README.md) records
  Command Center SDK 0.5.19, host-locale propagation and five shared-control
  catalogs. CRM feature text and documentation still have separate localization
  work. Language support must include generated business documents later.
- **Deployment and migrations:** use the current platform workflows and
  MetaTables provider mechanism. General ERP dependency composition and
  domain-specific policies remain application work.

This is a source/guidance assessment. It does not claim that a new file service,
operating-company model or financial capability is deployed. Installed platform
guidance still contains some stale singular-Agent wording; the explicit newer
multi-Agent contract and our accepted SDK update remain authoritative for that
separate deployment question.

## How this should influence delivery

Each delivery step follows the general plan's mandatory cycle: ADR, development,
testing, deployment, then frontend integration and verification. Finish the
current step, including its deployed frontend, before beginning the next one.
Frontend development accompanies backend development throughout the cycle.
Each module must be accompanied by its own ADR, written before development,
covering backend API extensions and the contracts consumed by the frontend.
Agent and MCP design/development are deferred; existing CRM consumers
remain compatible during extraction.

1. **Build ERP Base first:** establish shared contacts/organizations, operating
   companies, countries/subdivisions, language/locale preferences, currency
   definitions and precision, and common settings/numbering contracts. Reuse
   platform identity, add module registration and give Base its own migration
   provider. Develop its frontend alongside the backend against agreed contracts.
2. **Extract CRM into the verified Base foundation:** migrate shared identity,
   preserving identifiers, affiliations, source mappings and history; adapt CRM's
   backend and frontend while keeping CRM's business objects and behavior owned
   by CRM. Verify migration reconciliation and existing user workflows.
3. **Then Catalog and Sales:** consume Base's shared records and conventions.
   Catalog supplies products/services and units; Sales adds commercial documents,
   their rendering and issuance rules. Sales should not require the entire
   Finance application merely to record a quotation in one currency.
4. **With Finance:** add financial configuration by operating entity, exchange
   rates when needed, bank accounts, tax/payment policies and financial document
   lifecycles. Finance owns these records even though other modules reference them.
5. **At first concrete need:** add files, notifications, saved preferences and
   other shared services with a named owner. Reuse execution infrastructure;
   expand business automation, calendars and analytics alongside their consumers.

Base follows the same independence rule as every business module: its own models,
explicit table registry, provider, immutable revisions and version table.
Its internal Parties, operating-company and reference-data components share
Base's ownership and migration stream. Other modules retain their own providers.
A shared coordinator may order migrations but owns no domain schema.

Detailed schemas and extraction mechanics remain deferred to each module's
design. The immediate decision is ownership and introduction timing; the
[expansion plan](erp-expansion-plan.md) stays general and ERP Base comes first.

[base-manifest]: https://github.com/mart-e/openerp/blob/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/odoo/addons/base/__manifest__.py
[base-models]: https://github.com/mart-e/openerp/tree/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/odoo/addons/base/models
[partners]: https://github.com/mart-e/openerp/blob/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/odoo/addons/base/models/res_partner.py
[companies]: https://github.com/mart-e/openerp/blob/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/odoo/addons/base/models/res_company.py
[countries]: https://github.com/mart-e/openerp/blob/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/odoo/addons/base/models/res_country.py
[languages]: https://github.com/mart-e/openerp/blob/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/odoo/addons/base/models/res_lang.py
[currencies]: https://github.com/mart-e/openerp/blob/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/odoo/addons/base/models/res_currency.py
[banks]: https://github.com/mart-e/openerp/blob/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/odoo/addons/base/models/res_bank.py
[sequences]: https://github.com/mart-e/openerp/blob/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/odoo/addons/base/models/ir_sequence.py
[properties]: https://github.com/mart-e/openerp/blob/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/odoo/addons/base/models/ir_property.py
[defaults]: https://github.com/mart-e/openerp/blob/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/odoo/addons/base/models/ir_default.py
[users]: https://github.com/mart-e/openerp/blob/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/odoo/addons/base/models/res_users.py
[model-catalog]: https://github.com/mart-e/openerp/blob/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/odoo/addons/base/models/ir_model.py
[record-rules]: https://github.com/mart-e/openerp/blob/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/odoo/addons/base/models/ir_rule.py
[modules]: https://github.com/mart-e/openerp/blob/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/odoo/addons/base/models/ir_module.py
[attachments]: https://github.com/mart-e/openerp/blob/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/odoo/addons/base/models/ir_attachment.py
[reports]: https://github.com/mart-e/openerp/blob/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/odoo/addons/base/models/ir_actions_report.py
[cron]: https://github.com/mart-e/openerp/blob/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/odoo/addons/base/models/ir_cron.py
[actions]: https://github.com/mart-e/openerp/blob/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/odoo/addons/base/models/ir_actions.py
[smtp]: https://github.com/mart-e/openerp/blob/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/odoo/addons/base/models/ir_mail_server.py
[exports]: https://github.com/mart-e/openerp/blob/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/odoo/addons/base/models/ir_exports.py
[filters]: https://github.com/mart-e/openerp/blob/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/odoo/addons/base/models/ir_filters.py
[product]: https://github.com/mart-e/openerp/blob/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/addons/product/__manifest__.py
[uom]: https://github.com/mart-e/openerp/blob/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/addons/uom/__manifest__.py
[account]: https://github.com/mart-e/openerp/tree/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/addons/account/models
[resource]: https://github.com/mart-e/openerp/blob/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/addons/resource/__manifest__.py
[mail]: https://github.com/mart-e/openerp/blob/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/addons/mail/__manifest__.py
[automation]: https://github.com/mart-e/openerp/blob/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/addons/base_automation/__manifest__.py
[imports]: https://github.com/mart-e/openerp/blob/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/addons/base_import/__manifest__.py
[signup]: https://github.com/mart-e/openerp/blob/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/addons/auth_signup/__manifest__.py
[oauth]: https://github.com/mart-e/openerp/blob/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/addons/auth_oauth/__manifest__.py
[vat]: https://github.com/mart-e/openerp/blob/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/addons/base_vat/__manifest__.py
[environment-skill]: ../../.agents/skills/mainsequence_platform/platform/organization_environments/SKILL.md
[workflow-skill]: ../../.agents/skills/mainsequence_platform/pod_manager/code_repository_workflows/SKILL.md
[migration-skill]: ../../.agents/skills/metatables/metatables-migrations/SKILL.md
