# OpenERP coverage and Main Sequence gaps

Source review: 17 November 2026. Execution sequence:
[ERP expansion plan](erp-expansion-plan.md).

## Reference and scope

The supplied repository is a fork of Odoo, formerly OpenERP. Its default branch
is `14.0`; the inspected commit is
[`b8c8006f649f`](https://github.com/mart-e/openerp/commit/b8c8006f649f9f33f271a9dfc1434bb8ffae8798),
dated 5 August 2021. The
[version declaration](https://github.com/mart-e/openerp/blob/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/odoo/release.py)
identifies Odoo 14.0. The later repository-wide push date is not the date of this
branch's code.

The review checked the 365 directories in the top-level addon inventory,
21 representative addon manifests, shared party/product models and selected
commercial integration code. Directory count includes infrastructure,
localizations and tests; it is not a count of standalone business applications.
This is source evidence, not a running-instance evaluation or a current-Odoo
edition comparison. Odoo documents
[Enterprise addons separately](https://www.odoo.com/documentation/14.0/administration/install/source.html).

The branch contains useful foundations in all ten requested areas. It does not
supply every advanced application implied by a broad ERP category.

## Coverage and gaps

“Absent” refers to the named applications in this branch's
[addon inventory](https://github.com/mart-e/openerp/tree/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/addons); it does not mean that no related primitive exists.

| Area | What the inspected repository provides | Important absent applications | Main Sequence starting point and gap |
| --- | --- | --- | --- |
| Finance | [`account`](https://github.com/mart-e/openerp/tree/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/addons/account): invoices, bills, journal entries, payments and reconciliation foundations; analytical accounting and inventory valuation integrations. | Additional financial reporting, assets, budgeting, consolidation and online bank-sync applications. | Deal amounts/currencies exist; operational invoices, bills, payments and accounting do not. |
| Sales | [`sale_management`](https://github.com/mart-e/openerp/tree/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/addons/sale_management), `sale`, `crm`, `sale_crm`, POS: quotations, orders, opportunities, pricing and commercial links. | Dedicated Subscriptions and Rental. | CRM, qualification and follow-up exist; Catalog, commercial quotations/orders and billing/fulfillment links are missing. |
| Supply chain | [`stock`](https://github.com/mart-e/openerp/tree/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/addons/stock), `purchase`, purchasing agreements, dropshipping and landed costs: stock, replenishment, supplier purchasing, receipts and deliveries. | Dedicated `stock_barcode` application; barcode primitives are present. Advanced logistics needs separate requirements. | Supplier identities could reuse business parties; Purchasing and Inventory domains are missing. |
| Manufacturing | [`mrp`](https://github.com/mart-e/openerp/tree/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/addons/mrp), subcontracting, costing integrations, maintenance and repair: bills of materials, production, work orders and work centers. | Dedicated PLM, Quality and Master Production Schedule applications. | No manufacturing domain. Work orders are already in this Odoo branch and must not be counted as an Odoo gap. |
| Projects and services | [`project`](https://github.com/mart-e/openerp/tree/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/addons/project), `hr_timesheet`, `sale_project`, `sale_timesheet`: project work, time recording and service billing. | Dedicated Helpdesk, Field Service and Planning. | CRM follow-up Tasks exist; delivery projects, service execution and billable work are separate missing concepts. |
| People | [`hr`](https://github.com/mart-e/openerp/tree/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/addons/hr), recruitment, attendance, time off, contracts, expenses and skills. | Dedicated Payroll, Appraisals and employee Referrals. | Platform users and Contact affiliations exist; these do not constitute employee administration. |
| Marketing | [`mass_mailing`](https://github.com/mart-e/openerp/tree/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/addons/mass_mailing), SMS, events, surveys, UTM and link tracking: delivery and measurement. | Dedicated Marketing Automation and Social Marketing. `social_media` only provides social-link configuration. | CRM Campaign task graphs, prompts, outcomes and A/B reporting exist; bulk delivery, audiences/suppression and channel attribution are gaps. |
| Website and commerce | [`website_sale`](https://github.com/mart-e/openerp/tree/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/addons/website_sale), website, portal, payment, blogs, forums and courses: publishing and online sales. | Specialized commerce depends on extensions; subscription commerce is not supplied by the missing subscription app. | Internal embedded CRM and its guide exist; public publishing, storefront, checkout and customer portal are missing. |
| Collaboration | [`mail`](https://github.com/mart-e/openerp/tree/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/addons/mail), calendar, notes and live chat: channels, record discussion, followers and activities. | Dedicated Documents and Sign. Attachments and quotation signatures are narrower features. | Notes, Interactions, saved emails and the assistant exist; general collaboration across domains is not implemented. |
| Reporting and automation | [`base_automation`](https://github.com/mart-e/openerp/tree/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/addons/base_automation), `board`, `digest`, application reports and scheduled/server actions. | Studio and additional enterprise financial reporting. | Pipeline/campaign reporting and campaign progression exist; general cross-module reporting and business automation are missing. |

An old payment/provider adapter being present is not proof that it works against
the provider today. Likewise, accounting/localization source is not verification
of a current jurisdiction's operational requirements.

## High-level interactions

Odoo's shared `res.partner`, products and units give multiple applications
consistent business references. Optional bridge addons join particular flows.
Some Odoo modules also have mandatory transitive dependencies; its addon system
is not proof of the stronger independence required for Main Sequence.

| Business flow | Interaction |
| --- | --- |
| Acquire and sell | Marketing/Website creates an inquiry; CRM qualifies it; Sales owns the quotation and confirmed order. |
| Deliver goods | Sales requests fulfillment; Inventory reserves and delivers; Purchasing replenishes suppliers' goods or Manufacturing produces them. |
| Deliver services | Sales commissions Projects; People supplies workforce references; approved delivery/time feeds billing. |
| Settle money | Sales, Purchasing, Projects and stock valuation produce defined inputs to Finance; Finance owns financial documents and payment/reconciliation. |
| Coordinate work | Collaboration attaches authorized conversations, activity and notifications to records throughout the domains. |
| Measure and automate | Every module supplies authorized reporting facts and permitted commands; Reporting/Automation combines them without taking ownership of their source records. |

```mermaid
flowchart LR
    M[Marketing] --> C[CRM]
    W[Website and commerce] --> C
    W --> S[Sales]
    C --> S
    S --> P[Projects and services]
    S --> I[Inventory]
    H[People] --> P
    B[Purchasing] --> I
    I --> F[Manufacturing]
    F --> I
    S --> A[Finance]
    P --> A
    B --> A
    I --> A
    H --> A
    D[All domains] --> R[Reporting and automation]
    X[Collaboration] --- D
```

These are business handoffs, not universal required dependencies. Examples in the
code include [opportunity–quotation linkage](https://github.com/mart-e/openerp/blob/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/addons/sale_crm/models/sale_order.py),
[Sales–Inventory](https://github.com/mart-e/openerp/blob/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/addons/sale_stock/__manifest__.py),
[Purchasing–Inventory](https://github.com/mart-e/openerp/blob/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/addons/purchase_stock/__manifest__.py),
[Sales–Projects](https://github.com/mart-e/openerp/blob/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/addons/sale_project/models/sale_order.py),
[timesheet billing](https://github.com/mart-e/openerp/blob/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/addons/sale_timesheet/__manifest__.py)
and [manufacturing valuation](https://github.com/mart-e/openerp/blob/b8c8006f649f9f33f271a9dfc1434bb8ffae8798/addons/mrp_account/__manifest__.py).
Configuration and business policies determine when each handoff occurs.

## Other-chat work incorporated

| Workstream | Evidence used | Consequence for expansion |
| --- | --- | --- |
| Compare OpenERP module coverage | Earlier analysis, [CRM relocation plan](../crm/architecture/restructuring-plan.md), [layout](../crm/architecture/layout.md), [verification](../crm/verification/domain-relocation.md). | Preserve all domain-owned source, agents, tests, skills and documentation. A folder move does not yet make module selection or migrations independent across new modules. |
| Plan email integration gap analysis | Current email source/guide, API concepts and the chat's deployment/manual-capture evidence. | Retain Interaction, EmailThread, EmailMessage and EmailLeadLink. Provider search/import had reported runtime failures; manual stored messages worked. Do not claim a working unattended email or marketing system. |
| Analyze multilingual support for Vte | Current SDK 0.5.19 dependency and [localization evidence](../crm/README.md). | Reuse host-locale integration and five shared-control catalogs. CRM feature text and user documentation still need their own localization. |
| Current relocation/client update | API source uses MetaTables 0.1.67; the other chat reported 423 tests and the real-agent gate passing. Its latest checkpoint confirms live CRM reads and 104 MCP tools; final browser verification and an icon-path correction remain in progress. | Finish that release's hosted checks before treating it as the expansion baseline; keep its schema/history unchanged. |
| This chat's requested SDK/skill refresh | Main Sequence 9.0.40, Tau 3.0.2 and authenticated platform skills. | Several Agents per branch are supported. Use per-Agent resource keys, cards and runtime-resource selection; resource selection does not replace authorization. |

The frontend still initializes a CRM-specific API/bootstrap, and its optional
module flags describe CRM extensions. General ERP build profiles, independent
bootstrap composition and per-domain migration selection remain expansion work.
Existing CRM migrations are isolated to CRM but still use their historical
provider path. They are not a reason to place future domains in the same stream.

The principal product gap is the chain after an opportunity:
**catalog → quotation/order → delivery or service execution → invoice → payment**.
Use it to prove independent ownership and selected integrations before repeating
the pattern through the remaining ERP domains. Detailed designs are deliberately
outside the [general expansion plan](erp-expansion-plan.md).

