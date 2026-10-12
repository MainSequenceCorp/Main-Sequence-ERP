# 00 — Decisions, scope and evidence

## Product decision

Build **Main Sequence CRM**: a deliberately small relationship and sales-tracking application. Port Atomic CRM's useful workflows, not its deployment architecture. The product must operate in the existing Main Sequence environment with a **Python 3.13+ FastAPI backend**, **governed MetaTables**, and a **Vite + React + TypeScript frontend using the Command Center SDK**. There is no new authentication product, CRM user database, Supabase instance, Django/Frappe application, or Node business backend.

The implementation target is the behavior and contracts specified here. It is not byte-for-byte Atomic compatibility. Every intentional difference below must have a regression test and migration rule. Sources are indexed in `SOURCE_MAP.md`; labels such as A06 or C07 refer to that index.

## Verified upstream findings

| Finding | Source | Consequence |
|---|---|---|
| Tau PR #37 changes release instructions/workflow comments and the package version to 1.2.8; its merged snapshot is pinned. It is not a MetaTables implementation PR. | `sources.lock.json` PR record; T01–T05 | Treat Tau as optional runtime integration, and use the separate `mainsequence` SDK for data access. |
| Main Sequence's FastAPI runtime supplies `request.state.user_uid` and a minimal `request.state.user`. No numeric `user_id`, organization or permission claims are supplied there. | M05 | Reuse authenticated human identity and call the existing authorization policy; do not parse credentials or infer tenancy from the iframe. |
| Platform-managed relational tables are SQLAlchemy-authored and migrated through the SDK's Alembic provider lifecycle. Normal direct registration is rejected by the mixin. | M03, M07, M08 | Generate/apply migrations outside API startup. Resolve active catalog bindings for runtime reads/writes. |
| Governed execution accepts one SQL statement and explicitly scoped MetaTables. | M02, M04 | Multi-table operations need an atomic statement or a separately verified platform capability. Multiple HTTP writes are not a transaction. |
| Atomic's production contact merge runs inside a database transaction; its demo/common merge is a different, non-atomic path. | A05–A07 | Reproduce the production integrity guarantee, not the demo implementation. |
| Atomic's legacy JSON importer handles sales, companies, contacts, notes and tasks. Deals and deal notes are absent from that parser. | A08 | Provide separate legacy, CSV/raw-export, and new portable-format adapters. Do not advertise unsupported upstream JSON coverage. |
| Atomic stores deal amount as bigint, uses integer board indexes, and company deletion can cascade into related records. | A02, A10, A11 | Use Decimal + explicit currency, server-owned board moves, and archive-first deletion policy. |
| Atomic's activity feed is a union over current records, not a complete immutable audit log. | A04 | Add durable mutation events as a target improvement. Do not reconstruct historical edits that were never exported. |
| Complete Command Center applications are embedded, without duplicate global navigation; SDK list/detail/layout/theme primitives own their respective behavior. | C05–C13 | Rebuild frontend surfaces in the SDK, rather than retaining Atomic's application shell. |
| The npm installer prunes SDK-owned skill directories. | C03 | Keep the actual CRM skills in `.agents/skills/mainsequence_crm_development/`. |

## Release scope

**V1 tracking:** contacts; companies; one default pipeline with configurable stages; deals and an accessible Kanban/list switch; follow-up tasks; contact/deal notes; contact tags; owner assignment to existing platform users; search/filter/sort; read-only activity timeline; archive/restore; contact merge; migration and export. A company/contact/deal/task detail is useful without any agent.

**V1 migration:** generic CSV field mapping; Atomic contact/company/deal CSV profiles; Atomic legacy JSON; an explicit raw Atomic export profile; the new versioned portable JSON format; validation preview; owner/stage mapping; persistent source identities; resumable processing; downloadable error report; repeat-import conflict policy; full structured export. Preserving attachment metadata and links is required. Downloading/rehosting arbitrary remote attachments is not.

**Not in V1:** marketing campaigns, invoicing, inventory, mail synchronization, telephony, automated outreach, lead enrichment, SSO/account provisioning, new user/role administration, continuous two-way CRM sync, live Salesforce/HubSpot/Pipedrive OAuth connectors, arbitrary schema builders, binary attachment storage without an existing approved storage integration, and AI-generated database mutations. Do not render disabled future destinations.

**Optional later lane:** a Tau agent can summarize approved CRM records or propose actions through the same authorized services. It is not required for boot, CRUD, import, export, or worker execution.

## Explicit design choices

1. One configured CRM workspace per application release initially. Workspace UID is trusted deployment configuration, not a browser-selected organization. Shared hosting can be added only with an authoritative backend workspace resolver.
2. Every domain query and relationship carries the workspace boundary. Source account, import file and original IDs are separate concepts.
3. Regular tables are platform-managed and Alembic-managed. The runtime does not acquire a database URI, run migrations, or call private SDK binding methods.
4. A small-CRM **workspace mutation gate** serializes domain mutations using an optimistic epoch. It is intentionally conservative and simplifies merge/import/export consistency. Benchmark before replacing it with finer-grained concurrency.
5. Multi-table mutation + audit + command receipt is one governed DML statement, subject to the mandatory capability test. The final SQL statement is a write with RETURNING, never a SELECT that hides DML and could be auto-paginated/re-executed.
6. List responses deliberately adopt the SDK normalized collection shape. Discovery is a separate canonical endpoint. Details and domain commands use CRM-owned contracts.
7. Money uses a decimal string on the wire. Every non-null amount has a currency. No implicit currency conversion or cross-currency totals.
8. V1 generic discovered bulk actions advertise **explicit selection only**, maximum 200 UUIDs. All-matching is not silently inferred from selecting a page. A later release may add it with a clear execution-time selection policy.
9. SDK generic bulk-action option discovery currently describes boolean options, not an arbitrary user/tag picker (C19). Rich reassignment forms remain application-owned; do not invent new SDK option types.
10. Engineering specifications stay in `specs/`. The frontend's separately scaffolded `/docs/` contains end-user help only.

## Evidence and completion status

This is an implementation handoff, not a deployed CRM. Repository files, contracts and skills were inspected at the recorded commits. The scripts and local synthetic fixtures in this pack can be validated independently. Main Sequence runtime authorization integration, hosted MetaTable capability tests, SDK canonical fixture execution against a full checkout, actual browser layout checks and release creation have not been run in this task. Their required evidence is specified in the acceptance plan.

The pack does not promise an undocumented transaction API. The capability gate is a deliberate first implementation ticket, not a late deployment surprise.
