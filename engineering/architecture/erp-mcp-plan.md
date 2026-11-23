# ERP MCP implementation plan

**Date** 18 November 2026

**Status** Phases 0–4 are implemented and locally verified. The Production
API, Agent and site are active. The platform model relay fallback passed.
Hosted assistant runs on 21 November produced no tool receipts. The API repository's
`engineering/architecture/adr/0006-erp-mcp.md` records the architecture and
`engineering/architecture/verification/erp-mcp-phase-2-to-4.md` records the
implemented catalogue, local results, and actions that require the ERP screens.
The API repository's `engineering/architecture/verification/erp-mcp-phase-5-preflight.md`
records the Production revisions, checks and rollback targets.

The goal is for a signed-in user to work across the ERP modules their Environment
has activated and their permissions allow. The shared API serves the 14 business
modules and Settings. The assistant uses the same MCP entrypoint for each
module, including Directory and Catalog lookup when CRM is inactive.
[Shared site](../application/single-erp-site.md) ·
[Module activation](module-activation-plan.md) · [ERP delivery gates](erp-expansion-plan.md#local-first-verification-and-platform-approval)

## Skill folders

Author each runtime skill at `.tau/skills/<module>/<skill>/SKILL.md` in the API
repository. Keep references with their owning skill. The path column in the
inventory is relative to `.tau/skills/`. `erp/` owns the shared workflow skill,
`base/` owns Business Directory, and `settings/` groups user and administration
workflows. The existing `crm/solution-selling/` subgroup stays under CRM.

```text
.tau/skills/
  erp/erp-workflows/SKILL.md
  base/base-directory/SKILL.md
  catalog/catalog-items/SKILL.md
  crm/crm-core/SKILL.md
  crm/solution-selling/crm-discovery/SKILL.md
  finance/finance-documents/SKILL.md
  finance/finance-bank-reconciliation/SKILL.md
  settings/settings-preferences/SKILL.md
```

Each skill covers tool selection, required identifiers, state and permission
checks, user review where applicable, and what to report after success, conflict
or failure. The live catalogue supplies the exact tool schemas. A published skill
may be readable when its module is inactive. Keep the ERP tool allocation
machine-readable and verify one primary skill for every advertised tool.

## Tools and skills by module

New tool names below are proposed. Braces group individual tools for planning.
For example, `base_parties_{list,get}` means `base_parties_list` and
`base_parties_get`. Each registered tool gets an explicit schema. The inventory
prioritizes user-facing workflows. During contract review, record the owner and
reason for HTTP operations outside the tool catalogue.

| Module | Skill folder | Phase | Tools and workflow coverage |
| --- | --- | --- | --- |
| Shared ERP | `erp/erp-workflows/` | 1 | `erp_modules_list` returns authorized module availability. Teach module and skill selection, bounded search, exact record selection, discovery refresh, and use of the owning command for cross-module work. |
| Business Directory | `base/base-directory/` | 1, 2, 4 | `base_{parties,affiliations,addresses}_{list,get}` for people, organizations, relationships and addresses. Add `base_{parties,affiliations,addresses}_{create,update}` in phase 2. Confirm shared identity changes against the Base adoption rules and current versions. |
| CRM | `crm/crm-core/`, `crm/crm-deals/`, `crm/crm-outreach-sequences/`, `crm/solution-selling/{crm-prospecting,crm-prompters,crm-discovery,solution-selling-workflow}/` | 0, 1 | Baseline and preserve the existing tool map for Contacts, Companies, affiliations, tasks, notes, tags, interactions, audit activity, email history, leads, deals, pipelines, prompters, diagnosis and assessments. Retain supported CRM intake and saved-thread operations with their connector admission. Exercise `crm_deals_move` and the existing `crm_outreach_sequences_*` graph, enrollment and task tools. Apply ADR 0004 for Campaign consumer migration. |
| Catalog | `catalog/catalog-items/` | 1, 2, 4 | `catalog_{items,categories,units,unit_groups}_{list,get}` and `catalog_units_convert`. Add `catalog_items_{create,update}` in phase 2. Add `catalog_{categories,units,unit_groups}_{create,update}` in phase 4 under the existing permissions. |
| Sales | `sales/sales-orders/` | 2 | `sales_orders_{list,get,create,update,quote,confirm,cancel,reopen}`. Resolve party, item and deal references with their owning tools. Review line quantities, prices, validity, customer and downstream impact before a state transition. |
| Finance | `finance/finance-documents/` | 2, 3 | `finance_{invoices,payments}_{list,get,create,update}`, `finance_invoices_create_from_sales`, `finance_allocations_{list,create}` and `finance_inventory_valuations_{list,get}` as the Inventory handoff comes online. Explain versions, currency, allocations and observed payment recording. |
| Finance | `finance/finance-bank-reconciliation/` | 4 | `finance_bank_accounts_list`, `finance_bank_movements_list`, `finance_bank_reconciliation_review` and `finance_bank_reconciliation_operation_get` for the Finance-owned saved evidence and reviewed outcomes. Enable on verified Finance contracts and applicable connector admission. Keep source mappings and provider file setup in their existing operator flow. |
| Projects and services | `projects/projects-delivery/` | 2 | `projects_projects_{list,get,create,update,create_from_sales,bill,start,deliver,close,reopen,cancel}`, `projects_tasks_{list,get,create,update,set_state}` and `projects_time_entries_{list,get,create,void}`. Respect Sales and Finance prerequisites for handoffs. |
| People | `people/people-workforce/` | 2 | `people_{employees,departments,absences}_{list,get,create,update}`, `people_{employees,departments}_{archive,restore}`, `people_employees_staff_task` and `people_absences_{submit,approve,reject,cancel}`. Preserve field restrictions and the rule requiring a different authorized person for absence approval or rejection. |
| Collaboration | `collaboration/collaboration-discussions/` | 2 | `collaboration_discussions_{list,get,create,update,close,reopen,archive,restore}` and `collaboration_messages_{list,get,post,edit,retract,revisions}`. Apply existing discussion access, authorship and project-link rules. |
| Marketing | `marketing/marketing-mailings/` | 2, 4 | `marketing_subscribers_{list,get,create,set_subscription}`, `marketing_mailings_{list,get,create,update,queue,cancel}`, and `marketing_recipients_{list,get,add,remove,events,link_followup}`. `marketing_mailings_capture` and `marketing_recipients_simulate` use the existing local runtime checks. Treat live reply handoff as a later capability under ADR 0004. |
| Inventory | `inventory/inventory-stock/` | 3 | `inventory_{locations,stock_items,balances,movements}_{list,get}`, `inventory_locations_{create,update,archive,restore}`, `inventory_stock_items_{create,archive,restore}`, and `inventory_movements_{create,create_from_sales,prepare,complete,cancel}`. Check stock availability, exact movement state and existing valuation dependencies. |
| Purchasing | `purchasing/purchasing-orders/` | 3 | `purchasing_orders_{list,get,create,update,request_quote,confirm,cancel,reopen,close,fulfillment,create_vendor_bill}` and `purchasing_order_lines_{accept_service,revoke_acceptance,receive_stock}`. Distinguish service acceptance from physical receipt and use the existing atomic owner handoffs. |
| Manufacturing | `manufacturing/manufacturing-production/` | 3 | `manufacturing_boms_{list,get,create,update,activate,archive}`, `manufacturing_orders_{list,get,create,reserve,complete,cancel,valuation}` and `manufacturing_steps_{start,finish}`. Review the recipe, ordered steps, material quantities, available stock and valuation impact. |
| Website and commerce | `commerce/commerce-merchants/` | 4 | `commerce_{sites,offers}_{list,get,create,update}`, `commerce_checkouts_{list,get,payment_status,create_invoice}` and `commerce_grants_{list,get}` for grant status. Consider grant creation and revocation only after response redaction and owner confirmation are verified. Customer preview and checkout remain on their separately authorized surface. |
| Reporting and automation | `reporting/reporting-runs/`, `reporting/reporting-schedules/` | 4 | `reporting_definitions_{list,get,create,update,archive,restore}` and `reporting_runs_{list,get,start,advance,result,rows,verify,retry,recover,cancel,export}` for the runs skill. `reporting_schedules_{list,get,create,update,activate,pause}` for the schedules skill. Verify source access and worker readiness before enabling the associated actions. Keep worker execution on the worker surface. |
| Settings | `settings/settings-preferences/`, `settings/settings-administration/` | 1, 2, 4 | Use shared `erp_modules_list` for availability. Add `settings_preferences_{get,update}` for menu choices and `settings_locale_preferences_{get,update}` for language and timezone. Add `settings_module_activation_{get,preview}` and owner-scoped `settings_{operating_companies,currencies,languages,number_sequences}_{list,get}` for administrator workflows. Add supported configuration edits after confirming the Base data ownership and permissions. |

The CRM allocation is defined by the API repository's
`.tau/skills/crm/crm-core/references/tool-map.json`. The ERP allocation is in
`.tau/skills/erp/erp-workflows/references/tool-map.json`. Use that map for the
exact implemented names and the API verification ledger for reviewed actions
reserved for the ERP screens. The assistant can request a bounded schema page
with `erp_tools_describe`. Base-backed Settings tools identify Base as the
service owner and Settings as the workflow skill.

Provider setup, OAuth and consent, credentials, provider browsing and source
file ingestion belong to the independent connector projects. The ERP skill
inventory covers destination workflows. CRM owns reviewed Gmail publication
and saved-thread synchronization. Finance owns evidence review and
reconciliation. The [Finance bank reconciliation guide](../../docs/finance/bank-reconciliation/index.md)
describes the working-tree pilot and its statement-format limit. Verify the
installed binding, source and destination permissions, grant closure and local
evidence before exposing any connector-backed addition.

## Phases

### 0. Record contracts and compatibility

- Capture the actual hosted and local tool names, schemas, enabled feature
  combinations and skill manifests. Record release, Environment and revisions.
  The direct baseline returned 104 hosted CRM tools, including 21 legacy
  Campaign names. The local snapshot also contained 104 tools, with the renamed
  Outreach Sequence family. The other 83 input schemas matched.
- Write the implementation ledger from the inventory above. For each admitted
  tool record the service entrypoint, capability, readiness and dependencies,
  version or replay contract, review path, skill, and acceptance evidence.
- Plan the CRM Outreach Sequence cutover with ADR 0004. Inventory consumers of
  the existing unprefixed CRM skill URIs. Migrate links and verify consumers of
  the new `skill://crm/...` paths before switching to the grouped publisher.
  Retain the old serving revision until an affected consumer has migrated or
  an SDK-supported compatibility path is proven.

**Exit evidence** Captured the exact Production revision and tool and skill
manifests. Recorded the CRM name and URI migration before promotion.

### 1. Shared MCP and read-only pilot

- Add explicit module registrations to the existing `/mcp`. Initialize shared
  request identity once. Admit each tool by module and operation and keep the
  independent CRM REST and connector checks. Reuse owner services for results.
- Add ERP module discovery and the Directory and Catalog read tools and skills.
  Publish the grouped runtime skill tree and extend the existing skill manifest,
  file integrity and link checks. Keep CRM behavior covered throughout.
- Move assistant availability into ERP bootstrap and the shared shell. Update
  the prompt and display name to ERP, keep the existing Agent/session binding and
  `/assistant`, and exercise the local bridge and hosted catalogue contract.

**Exit evidence** All 16 tools matched REST in isolated SQLite with CRM
inactive. Tau completed Directory and Catalog lookups. Desktop and mobile
Chromium verified the shared rail and expanded page. Unauthorized direct
tool calls were denied.

### 2. Commercial and people workflows

- Add versioned Directory and Catalog maintenance. Add Sales drafts and
  transitions, then Finance documents and allocations and the confirmed-order
  invoice handoff. Add Projects and its order/billing commands after their
  prerequisites pass.
- Add People, Collaboration and Marketing operations with the existing privacy,
  authorship and subscription checks. Add personal ERP preferences. Apply the
  review rules of the owning service before consequential actions are exposed.

**Exit evidence** Verify the quote-to-order-to-invoice path with both audit
trails and prove that an unauthorized or stale downstream call leaves each
owner's records consistent. Verify People, Collaboration, Marketing and
preference cases with authorized and denied actors.

### 3. Stock, purchasing and production

- Add Inventory lookup and movement commands. Add Purchasing receipt and
  vendor-bill actions once their Inventory and Finance prerequisites pass.
  Add Manufacturing after Inventory, with valuation through the Finance owner.
- Exercise every same-DataSource transaction through its existing owner command.
  Cover concurrent changes, module disablement during a write, incomplete supply
  and version conflicts. Check the server's recorded state before a retry.

**Exit evidence** Verify purchase order to physical receipt to vendor bill, and
production completion with stock and valuation reconciliation. A failed handoff
leaves no partial posting or orphaned downstream link.

### 4. Remaining workflows and administrator actions

- Add merchant Commerce management and checkout trace, then Reporting from
  bounded results through authorized refresh and scheduling when available.
- Add reviewed directory/catalog lifecycle work, Finance bank reconciliation,
  and Settings activation preview and commit when each owner path is verified.
  Keep capture and reply tooling aligned with their actual Marketing runtime.
  Keep actions at preview or direct the user to the existing ERP screen when the
  assistant cannot supply trusted confirmation to the owner.

**Exit evidence** Every module row has tests that cover its admitted operations,
and every deferred operation has an identified owner and readiness condition.

### 5. Release each verified increment

- Before mutation tests or first deployment, prove `local_mode: true`,
  `dialect: sqlite`, ready initialization and the expected disposable local
  DataSource. Verify real SDK sign-in. Run catalogue, schema, audit, reviewed
  commit, and workflow checks, plus typecheck and help validation where the
  assistant entry point or guides changed.
- Test direct human and signed requester access, unbound workload denial, loss
  of access between discovery and call, private-field redaction, unrelated
  module availability, policy/version conflicts, and connector disablement.
  Verify both Tau discovery and direct MCP clients, including CRM sessions,
  manifest digests, and the expected grouped skill URIs.
- Record the exact API, Agent and site revisions, approved scope, grants and
  rollback revision. Obtain explicit user approval after local verification and
  before a triggering push, tag, workflow reconciliation, hosted migration or
  promotion. After approval, verify the compatible API catalogue before the
  Agent and site use its new tools. Confirm actual hosted activation and requester
  access against the approved Environment. Repeat per release increment.
