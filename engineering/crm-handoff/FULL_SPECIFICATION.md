# Main Sequence CRM — full implementation specification

Prepared September 22, 2026. Combined reading copy; modular specifications and machine-readable contracts remain the change-authoring sources. Start with START_HERE.md.

---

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

---

# 01 — Architecture and application boundaries

## Runtime topology

```text
Existing Main Sequence Command Center
  └─ embedded static release: Vite / React / TypeScript
       ├─ Command Center iframe client + host theme/context
       ├─ SDK navigation / lists / details / layout / feedback
       └─ delegated fetchFastApi(ResourceRelease UID, relative path)
            └─ Main Sequence FastAPI release
                 ├─ platform-injected request identity
                 ├─ existing authorization + directory adapters
                 ├─ typed CRM commands and query services
                 ├─ MetaTable registry + governed SQL gateway
                 └─ platform-managed relational MetaTables

Existing platform job execution
  └─ bounded deterministic transfer worker
       └─ same policy, commands and MetaTable gateway

Optional separate Tau release
  └─ thin SDK create_app + project .tau extensions
       └─ same authorized CRM service/API boundary
```

Sources: M01–M09 for backend boundaries; C05–C13 for embedding and frontend lifecycle; T01–T05 for Tau.

## Proposed repository layout

Use one Git root so package installers and coding assistants agree on the project root. Python and npm have independent lockfiles. Keep engineering docs separate from the served user guide.

```text
AGENTS.md
pyproject.toml                 # Python application + dependencies; uv.lock committed
uv.lock
package.json                   # Vite application + CC SDK; npm lock committed
package-lock.json
index.html
vite.config.ts
tsconfig.json
src/                           # Vite frontend, never Python
  app/{bootstrap,navigation,routes,readiness}.tsx
  transport/fastapi.ts
  resources/{contacts,companies,deals,tasks,notes,tags,activity,transfers}/
  features/{pipeline,merge,transfer,settings}/
  contracts/                   # generated/maintained CRM wire types, not copied CC schemas
api/crm/main.py                 # FastAPI ASGI entry point; thin factory wiring
python/mainsequence_crm/
  application.py
  config.py
  identity.py
  policy.py
  directory.py
  api/{dependencies,errors,routes}/
  schemas/
  services/{contacts,companies,deals,tasks,notes,transfers,settings}.py
  db/{base,models,registry,gateway,queries,mutations}.py
  migrations/{__init__,env}.py
  migrations/versions/         # created through Main Sequence migration CLI
  portability/{profiles,normalize,plan,apply,export}.py
  workers/transfers.py
jobs/run_transfer_jobs.py
contracts/                     # CRM-owned schemas + external contract bindings
fixtures/
tests/{unit,contracts,postgres,mainsequence,e2e}/
specs/                         # engineering docs; do not serve
 docs/                         # actual app user help; created by official docs initializer
 documentation/                # user-guide navigation/build configuration
.agents/skills/mainsequence_crm_development/# application-owned coding skills from this pack
.agents/skills/mainsequence/    # SDK/platform-owned; never hand-edit
.agents/skills/metatables/      # MetaTables client-owned; never hand-edit
.agents/skills/command-center/  # npm SDK-owned; never hand-edit
.agents/skills/ms_tau_sdk/      # optional SDK-owned
```

Python packaging uses a src-layout under `python/`; declare package discovery accordingly. Vite uses root `index.html` and `src/`. Do not put a second application router or runtime server in the Python package. Run the documentation initializer at the same Git/npm root; its build-time documentation toolchain is not a second production business backend.

## Dependency policy

Pin the reviewed platform packages first: `mainsequence>=9.0.2,<10` with its MetaTables client `mainsequence-metatable>=0.1.6,<0.2` (imported as `metatables`), Command Center SDK `0.4.1`; add `ms-tau-sdk==1.2.8` only for the optional agent lane. Resolve FastAPI, React, Vite, TypeScript and test dependencies into lockfiles against those packages' actual compatibility declarations. Do not invent unverified version ranges or promise an untested combination. Source commit and package version must agree; a checkout at a newer main does not silently supersede this contract baseline. The M-series source pins still record the `mainsequence` 8.1.21 MetaTables implementation; for MetaTables, follow the current client contract described in `02_metatables_and_integrity.md`.

Use Python 3.13 or a later version explicitly tested by the target SDKs. `uv sync --locked` and `npm ci` are the normal repeatable install paths after lockfiles exist. The Python API must not install the npm package to discover schemas; it reads the pinned language-neutral contract checkout/bundle through the validation script.

## Identity and authorization

FastAPI dependencies consume only `request.state.user_uid` and, for display, `request.state.user.username`. Missing injected state on a protected request fails closed. No auth header parsing, local/deployed mode switching, self-issued JWTs, copied Supabase users, password reset endpoints, or `User.get_logged_user()` calls in routes.

Application services receive an immutable `ActorContext` containing the authenticated user UID, trusted workspace UID, request/command UID and the verified policy decision. The UID from an iframe initialize message is not authentication. No request may set its own workspace, role, author or audit actor.

The **existing authorization integration** must answer read, create, edit, archive, merge, transfer and configuration permissions. The names in `contracts/capabilities.json` are application capabilities, not a new identity/role store. Map them to the user's existing policy once. Never ship a default `allow_all` adapter. The directory integration returns selectable existing user UUIDs and safe display labels; owner assignment is checked server-side. Imports may preserve an unresolved historic author label, but may not silently create users or falsely attribute their actions to the importer.

Workspace isolation is enforced in SQL even after policy allows a request. Every relation uses `(workspace_uid, referenced_uid)` against a unique pair on the parent. A UUID that belongs elsewhere is treated as not found. Permission-filtered lists, counts, discovery and detail must agree.

## Runtime MetaTable registry

Migration and runtime are different processes. Do not assume class caches populated during `migrations upgrade` survive into an API process. At successful finalization, an application-owned catalog-refresh hook can produce a deployment binding artifact using **only** `context.metatable_models` and `context.registered_metatables` (M03/M07). The exact serialization of that hook's SDK objects is validated against the installed package in ticket B02; this pack does not invent an SDK export function.

The application's `RegistryPort` consumes a trusted binding artifact or existing platform deployment resolver. It returns, per logical table: MetaTable UID, canonical DataSource UID, physical name/schema, provider registry UID and active lifecycle state. These are operational metadata, not browser parameters. Verify the table's authored name and schema match the expected model, all tables belong to the correct provider/workspace deployment, and all are active. Fail readiness on missing/ambiguous/stale bindings. Do not call `.register()`, `prepare_for_alembic()`, or private `_bind_meta_table()` to repair runtime startup.

The gateway holds this mapping independently of SQLAlchemy class caches. Compile using the authored SQLAlchemy tables only after validating their physical names against the resolved catalog. Send each statement with the binding's DataSource; the engine enforces the caller's permissions on every table a join, subquery or DML CTE touches, so build no declared table scope. No raw SQL endpoint is exposed to the browser.

## Execution and cancellation

`mainsequence` exposes synchronous network operations. Do not block the ASGI event loop: use synchronous FastAPI route dependencies/endpoints where appropriate or a bounded thread offload around the SDK call. Request cancellation stops frontend state updates and queued work; it cannot guarantee an already-submitted database command was cancelled. Command idempotency is therefore mandatory for retryable mutations.

Transient reads may retry within a bounded gateway policy. A timed-out write has an **unknown outcome**, not an automatic failure: look up its command receipt under the same idempotency key before any retry. Never regenerate a key for an uncertain outcome. Audit payloads, API errors and logs must omit credentials and SQL bind values containing personal content.

## Configuration

Required trusted inputs: existing platform policy/directory integration, workspace UID, active MetaTable bindings, selected FastAPI release UID for the static application, exact allowed parent origin(s), and default workspace currency/timezone. Browser-build configuration contains no token or database URI. Operational limits are configuration with tested defaults: list pages 25/max100, discovered explicit actions max200, staging upload max20 MiB, max20,000 rows per initial transfer, max128 KiB normalized row, and worker batch max200. These are proposed v1 limits, not observed platform limits; revise only with measured capacity and matching UI copy.

---

# 02 — MetaTables, atomicity and concurrency

## Authoring and migration rules

Declare regular models using `PlatformManagedMetaTable` and SQLAlchemy 2 declarative metadata. Set the physical name with `schema_table_name("mainsequence_crm", concept)`. Use a repository-specific namespace such as `mainsequence-crm`; include table descriptions explaining business intention and row grain. Every mapped column includes `info={"label": ..., "description": ...}`. Default PostgreSQL schema is left unset in SQLAlchemy metadata; do not force `schema="public"` on default-schema models (M07/M08/M10).

The full table/field/constraint dictionary is `contracts/data_dictionary.json`. It is application design, not an SDK registration payload. Use normal SQLAlchemy FK/index/check declarations. Generate migration revisions through the CLI, review generated changes, and never edit a revision that may already be applied. There are no time-indexed CRM tables, hash-derived physical names, direct startup registration toggles or hand-crafted backend migration payloads.

```bash
metatables migrations scaffold   --package mainsequence_crm   --module mainsequence_crm.migrations   --namespace mainsequence-crm   --base mainsequence_crm.db.base:CrmBase   --metadata mainsequence_crm.db.base:CrmBase.metadata
metatables migrations current --provider mainsequence_crm.migrations:migration
metatables migrations revision --provider mainsequence_crm.migrations:migration -m "CRM core"
metatables migrations upgrade --provider mainsequence_crm.migrations:migration head
```

Run these from the correctly resolved CodeRepository/Git context with its installed `metatables` client, the `mainsequence-metatable` package that has owned MetaTables since `mainsequence` 9. CLI-generated module paths and supported flags must match the pinned package; retain the generated provider environment/template rather than hand-writing an alternative migration runner. The standard lifecycle is reservation → Alembic DDL → catalog finalization. Migration database credentials are temporary secrets and never become API runtime configuration.

The M-series pins describe the MetaTables implementation in `mainsequence` 8.1.21 and remain this pack's historical evidence. Before relying on them, read the version-matched client guidance in `.agents/skills/metatables/`, refreshed with `metatables copy-metatables-skills`. In the current client, governed SQL sends one compiled statement with its DataSource (`metatables.compiled_sql.v1`), and the database engine enforces the authenticated user's permissions on every table the statement touches. The declared table scopes of 8.x were removed on purpose: do not recreate them, parse SQL, or add per-query catalog checks in their place.

## Resolve conflicting skill wording

The broad MetaTables skill contains older wording about shape-derived identity and migration provisioning. At the reviewed implementation, the hash function explicitly describes its output as an optional fingerprint, physical table names are preserved, and direct platform-managed registration is guarded (M08). The detailed migration documentation states revision generation does not provision application tables; upgrade/downgrade perform provider reservation and finalization (M03). Use those concrete contracts and the specialized migration skill. Record future discrepancies against exact files/commits instead of transplanting a stale example.

## Single-statement capability gate — mandatory before mutation implementation

The documented runtime API is `MetaTable.execute_operation(compiled_operation)`, not a transaction context (M02/M04). PostgreSQL supports data-modifying CTEs, but its support does **not** prove the platform parser, permission checker and transport support the intended statement. The first integration test must demonstrate:

- a SQLAlchemy-compiled write with a DML CTE and final write/RETURNING is accepted;
- the engine enforces the caller's read and write permissions on every table the statement touches, including CTE children;
- hidden writes cannot be smuggled through read execution (`operation="select"`);
- a deliberate failure after the first logical modification rolls back every domain/audit/receipt row;
- typed UUID, JSONB, Decimal, date, timezone-aware timestamp and null bindings round-trip;
- conditional zero-row gates cause **no** downstream writes;
- no write is auto-paginated or executed twice by the SDK;
- concurrent compare-and-swap attempts produce one success and a safe retry/conflict, not two partial successes.

Prefer a final `INSERT INTO command_receipt ... RETURNING response_json` and `operation="insert"`, even for a business command called "update contact". The operation label matches the actual outer SQL, not the HTTP verb. This avoids a SELECT-wrapped write being treated as a pageable read. The engine must still enforce write permission on every table an inner update/delete touches.

**If the platform rejects this shape:** preserve the failing compiled payload, SDK, `metatables` client and backend revisions, the DataSource and negative tests; request a platform-owned atomic execution capability with all-or-nothing writes, permission validation, timeout handling and idempotent outcome retrieval. Do not invent an available `MetaTable.transaction()` or bypass MetaTables using a direct database session. Read-only views can proceed; the mutation release cannot pass its completion gate without this requirement.

## Workspace mutation gate

For this small CRM, serialize **domain** mutations per workspace. The workspace row stores `mutation_epoch` plus an optional export fence (owner job UID, expiry). A command first reads the current epoch, then executes one conditional workspace UPDATE inside the same governed statement as the domain work:

1. Match the trusted workspace, expected epoch and absence of a valid conflicting export fence.
2. Increment the epoch once and return the gate row.
3. Every modifying CTE consumes that returned gate row, directly or through a RETURNING dependency. A zero-row gate means no audit/receipt/domain writes.
4. Execute the actual conditional entity update(s), checking each expected entity version.
5. Only when all command preconditions are satisfied, add the audit event and immutable final command receipt.

**Do not advance the workspace epoch when entity preconditions fail.** Put expected entity/version/relationship checks into the gate predicate or a read-only prerequisite CTE before the gate UPDATE. The gate must be contingent on all preconditions. The read-only prerequisite and the gate are part of the same SQL statement. Missing scope or a failed precondition yields no domain changes. A guard-only result is not a successful command.

A competing application mutation changes the epoch, so a stale statement fails its gate rather than writing against an obsolete snapshot. Retry the internal epoch race with fresh read state at most three times; preserve user-provided entity versions and the command key. A user-level stale edit is a 409, never an invisible overwrite. Direct domain-table writes outside this command gateway violate the concurrency model and are prohibited for application integrations. Schema migrations run in an explicit maintenance window.

This deliberately limits write concurrency per workspace. It is simpler than prematurely building distributed record locks, and acceptable only after the v1 load tests. Read requests remain concurrent. Replace it later only with equivalent tested invariants.

## CTE constraints

PostgreSQL's data-modifying CTEs share a snapshot; source order alone does not establish visibility, and changing the same row twice in one statement is unsupported. Communicate via RETURNING, not a re-read of an updated base table. Never update the command-receipt row first as "pending" then again as "complete" in the same statement. Insert it once with the final result. Never update a losing contact and then delete that same row in another CTE. Build a single set-based change per affected row. Source: [PostgreSQL 18 DML CTE semantics](https://www.postgresql.org/docs/18/queries-with.html#QUERIES-WITH-MODIFYING).

The gateway reports domain counts computed from RETURNING sets; `row_count` of the outer receipt INSERT is not the number of contacts/tasks changed.

## Idempotency and unknown outcomes

Every create, POST command and PATCH mutation requires `Idempotency-Key` (a UUID string generated once per user intent). Store a SHA-256 hash of the key, canonical request hash, actor UID, workspace UID, operation key and the final response in `command_receipt`; uniqueness is `(workspace_uid, actor_uid, operation_key, key_hash)`. Canonical hashing includes path identities, semantic payload, schema version and relevant expected versions, not volatile headers.

A repeat with the same hash returns the original successful response; the same key with a different request returns 409 `IDEMPOTENCY_KEY_REUSED`. Check current authorization before returning a stored response. Concurrent duplicate inserts must roll back the losing statement and then look up the committed receipt. Creates allocate a deterministic UUID from the command scope/key or otherwise prove that a timed-out retry cannot create a second entity. Do not use source record IDs as public entity IDs.

Receipts contain only safe response data, not secrets or raw import rows. Define a retention horizon (initially 30 days, configurable) and document that replay protection beyond that horizon depends on persistent source identity/business uniqueness. Imports use their permanent source identities in addition to command receipts.

## Contact merge algorithm

Preview receives a loser UID and explicit field resolutions; the survivor is the route UID. Reject self-merge, cross-workspace references, archived inputs, unauthorized records and redirect cycles. Return current survivor/loser versions, differing fields, related-row counts, proposed normalized arrays and a deterministic plan hash. The hash is a concurrency checksum, not authorization.

Execution repeats permission and plan validation inside the mutation gate. In one atomic statement:

- Preserve nonempty survivor scalar fields unless an explicit allowlisted resolution chooses the other value. Preserve `false` and zero rather than treating them as missing.
- Union email/phone methods using documented normalization, preserve original display values and survivor precedence for equivalent entries; union contact tags and deal-contact links.
- Use earliest non-null first_seen and latest non-null last_seen. This intentionally differs from the edge function's winner-first first_seen behavior (A06); the historical SQL merge also differs (A15).
- Reassign every task and contact note, without a 100/1000-row limit. Deduplicate join records set-wise without writing a join row twice.
- Redirect persistent source identities to the survivor and preserve their distinct original source keys.
- Preserve immutable historical events against their original entity UID. The timeline resolver follows a bounded, workspace-scoped redirect chain to display the combined history.
- Delete the loser only after its actual FK relations have been reassigned; insert an entity redirect; insert merge event and command receipt. No surviving relationship is allowed to point at the deleted UID.

A stale preview, related-row change or concurrent edit returns 409 and requires a fresh preview. Any failure leaves both contacts and every relation unchanged. Old URLs resolve to the survivor only after authorization; the UI replaces the route. Returning a redirect must not reveal a record outside the current workspace.

## Pipeline move algorithm

All deal create/edit/archive/restore/move operations and stage configuration changes that affect a board increment `pipeline.board_version`. A move request contains the deal's expected version, expected board version, target stage UID and `before_deal_uid` (null means end), not an arbitrary numeric index. Validate all identifiers against the same workspace and pipeline.

Within the workspace gate, compute the new source/destination sequences over **all active deals**, not only loaded or filtered cards. Remove the moving deal, insert it immediately before the specified target or at the end, and write each changed deal once using a set-based CASE/VALUES mapping. Reassign contiguous BIGINT positions starting at zero; increment versions only for changed rows. The ordered index includes UID as a deterministic tie-breaker. A unique immediate position constraint is unnecessary and can interfere with swaps; correctness is established by the atomic command and tests.

Return the moved deal, the new board version and the affected stage UIDs as declared by MoveResult; the frontend refetches other invalidated rows. The frontend may optimistically render the move but must restore/refetch on failure. A board filter never changes the semantics of the server-side order. Archive removes a deal from active order; restore appends it in its valid stage. Removing a stage with assigned deals is blocked unless an explicit migration maps them to another stage.

## Notes, tasks and archive rules

Creating a contact note raises last_seen to the maximum of the existing value and occurred_at; importing an older note cannot move it backwards. Editing note text does not manufacture a new interaction timestamp. Store explicit source timestamps separately from system recorded_at. Notes do not silently change a contact's status; the UI may offer an explicit combined status change, implemented as one command with its own test.

Completing a task sets completed_at and completed_by_uid from the authenticated command; reopening clears them. Imported historic completion dates are preserved through the import service with origin metadata, not attributed to a newly logged-in user. Overdue means incomplete with due_at < server now. "Today" is based on the configured display timezone and is mapped to a UTC interval.

Archive keeps records and relationships. Company archive does not cascade to contacts/deals; related screens show the archived-company badge. Contact archive does not silently hide open tasks. V1 has no general permanent-delete button. Administrative purge is a separate retention workflow and is not implemented by recycling Atomic's cascades.

## First initialization, after schema migration

Implement an application-owned, explicitly authorized `init-workspace` deployment task after the provider migration is finalized. This is a proposed CRM task, not a claimed existing Main Sequence CLI subcommand. It takes the trusted deployment workspace plus an explicit default currency and timezone configuration, and resolves the acting authority through the real platform integration. Supplying an arbitrary actor UID is not authentication.

Atomically create the workspace row, one default pipeline and the initial stage vocabulary using a single gated INSERT dependency chain and a final receipt. Bootstrap uses insert-if-absent on the trusted workspace primary key as its one-time gate; all seed writes depend on its RETURNING row. A failed stage insert must roll back the workspace as well. Re-running initialization must verify the existing complete configuration and return it without overwriting user settings or adding duplicate stages. Concurrent attempts converge through the workspace primary key and receipt rules.

Initial stage keys are opportunity, proposal-sent, in-negotiation, won, lost and delayed; won/lost have matching outcome and the others are open. Initial contact statuses are cold, warm, hot and in-contract. Initial task types can preserve the inspected Atomic keys; names remain configurable. These are target seed choices, not unchangeable business rules. Importing a configured source vocabulary requires an explicit mapping, never replacement of current settings without review.

Enforce at most one active default pipeline per workspace with a partial unique index on workspace_uid where is_default is true and archived_at is null. Initial v1 creates one; the picker can expose additional pipelines brought in by an explicitly supported import. No separate pipeline-creation UI is promised by the route catalogue.

Readiness fails with an actionable configuration check until initialization succeeds. Neither GET readiness nor normal process startup performs schema or data initialization.

---

# 03 — Field-level data model

This is the target authoring dictionary. It does not instruct the assistant to run copied Atomic DDL. Generate SQLAlchemy model declarations with column labels/descriptions, then use the `metatables migrations` CLI. Every `source` annotation identifies a mapping, not a requirement to keep the original framework.

**18 tables**, plus the SDK-owned Alembic registry root. No CRM authentication tables.

## workspace
One configured CRM dataset, not an identity tenant or user store.

Physical name example: `mainsequence_crm__workspace`. Primary key: `uid`.

| Column | SQL type | Nullable / default | Meaning / source |
|---|---|---|---|
| `uid` | `uuid` | no | uid |
| `name` | `varchar(255)` | no | name |
| `default_currency` | `char(3)` | no | Required configured currency; never inferred from amount. |
| `timezone` | `varchar(100)` | no / "Europe/Vienna" | timezone |
| `configuration` | `jsonb` | no / {} | Versioned task types, contact statuses, sectors and deal categories; no theme or credentials. |
| `configuration_version` | `bigint` | no / 1 | configuration version |
| `mutation_epoch` | `bigint` | no / 0 | CAS fence for all domain writes. |
| `export_fence_job_uid` | `uuid` | yes | export fence job uid |
| `export_fence_expires_at` | `timestamptz` | yes | export fence expires at |
| `created_at` | `timestamptz` | no / "server_now" | created at |
| `updated_at` | `timestamptz` | no / "server_now" | updated at |

**Uniqueness:** primary key only.
**Indexes:** primary/unique indexes.
**Checks:** default_currency matches ^[A-Z]{3}$; mutation_epoch >= 0; configuration_version > 0; export fence owner and expiry are both null or both non-null.

## pipeline
One sales pipeline; v1 creates one default pipeline.

Physical name example: `mainsequence_crm__pipeline`. Primary key: `uid`.

| Column | SQL type | Nullable / default | Meaning / source |
|---|---|---|---|
| `uid` | `uuid` | no | Stable application record UUID; never an Atomic bigint. |
| `workspace_uid` | `uuid` | no | Trusted CRM workspace scope; part of every relationship. |
| `created_at` | `timestamptz` | no / "server_now" | Creation time in this application; source dates are preserved separately where needed. |
| `updated_at` | `timestamptz` | no / "server_now" | updated at |
| `created_by_uid` | `uuid` | yes | Existing platform user UID, nullable only for preserved historical/system origin. |
| `updated_by_uid` | `uuid` | yes | updated by uid |
| `version` | `bigint` | no / 1 | Optimistic entity version, positive and incremented by each successful edit. |
| `name` | `varchar(255)` | no | name |
| `is_default` | `boolean` | no / true | is default |
| `board_version` | `bigint` | no / 1 | board version |

**Uniqueness:** workspace_uid, uid.
**Indexes:** unique partial index (workspace_uid) WHERE is_default.
**Checks:** board_version > 0; version > 0.
Relationship: `(workspace_uid)` → `workspace(uid)`, ON DELETE RESTRICT.

Additional pipeline index: `UNIQUE (workspace_uid) WHERE is_default = true AND archived_at IS NULL`.

## stage
One ordered stage in a workspace pipeline.

Physical name example: `mainsequence_crm__stage`. Primary key: `uid`.

| Column | SQL type | Nullable / default | Meaning / source |
|---|---|---|---|
| `uid` | `uuid` | no | Stable application record UUID; never an Atomic bigint. |
| `workspace_uid` | `uuid` | no | Trusted CRM workspace scope; part of every relationship. |
| `created_at` | `timestamptz` | no / "server_now" | Creation time in this application; source dates are preserved separately where needed. |
| `updated_at` | `timestamptz` | no / "server_now" | updated at |
| `created_by_uid` | `uuid` | yes | Existing platform user UID, nullable only for preserved historical/system origin. |
| `updated_by_uid` | `uuid` | yes | updated by uid |
| `version` | `bigint` | no / 1 | Optimistic entity version, positive and incremented by each successful edit. |
| `pipeline_uid` | `uuid` | no | pipeline uid |
| `key` | `varchar(100)` | no | Stable machine key; label changes do not change identity. |
| `label` | `varchar(255)` | no | label |
| `position` | `integer` | no | position |
| `outcome` | `varchar(10)` | no / "open" | open, won or lost; delayed defaults to open. |
| `is_active` | `boolean` | no / true | is active |

**Uniqueness:** workspace_uid, uid; workspace_uid, pipeline_uid, key; workspace_uid, pipeline_uid, uid.
**Indexes:** (workspace_uid, pipeline_uid, position, uid).
**Checks:** outcome IN (open,won,lost); position >= 0.
Relationship: `(workspace_uid, pipeline_uid)` → `pipeline(workspace_uid, uid)`, ON DELETE RESTRICT.
Relationship: `(workspace_uid)` → `workspace(uid)`, ON DELETE RESTRICT.

## company
One organization being tracked.

Physical name example: `mainsequence_crm__company`. Primary key: `uid`.

| Column | SQL type | Nullable / default | Meaning / source |
|---|---|---|---|
| `uid` | `uuid` | no | Stable application record UUID; never an Atomic bigint. |
| `workspace_uid` | `uuid` | no | Trusted CRM workspace scope; part of every relationship. |
| `created_at` | `timestamptz` | no / "server_now" | Creation time in this application; source dates are preserved separately where needed. |
| `updated_at` | `timestamptz` | no / "server_now" | updated at |
| `created_by_uid` | `uuid` | yes | Existing platform user UID, nullable only for preserved historical/system origin. |
| `updated_by_uid` | `uuid` | yes | updated by uid |
| `version` | `bigint` | no / 1 | Optimistic entity version, positive and incremented by each successful edit. |
| `archived_at` | `timestamptz` | yes | Archive marker, not a hard-delete request. |
| `owner_uid` | `uuid` | yes | owner uid Source: Company.sales_id → explicit owner map. |
| `name` | `varchar(255)` | no | name Source: Company.name. |
| `sector_key` | `varchar(100)` | yes | sector key Source: Company.sector. |
| `size_category` | `smallint` | yes | size category Source: Company.size. |
| `linkedin_url` | `text` | yes | linkedin url Source: Company.linkedin_url. |
| `website` | `text` | yes | website Source: Company.website. |
| `normalized_domain` | `varchar(255)` | yes | Search/duplicate candidate only; never a unique identity. |
| `phone_number` | `varchar(100)` | yes | phone number Source: Company.phone_number. |
| `address` | `text` | yes | address Source: Company.address. |
| `zipcode` | `varchar(40)` | yes | zipcode Source: Company.zipcode. |
| `city` | `varchar(255)` | yes | city Source: Company.city. |
| `state_abbr` | `varchar(100)` | yes | state abbr Source: Company.state_abbr. |
| `country` | `varchar(255)` | yes | country Source: Company.country. |
| `description` | `text` | yes | description Source: Company.description. |
| `revenue_text` | `text` | yes | revenue text Source: Company.revenue (free text, not a parsed money field). |
| `tax_identifier` | `varchar(255)` | yes | tax identifier Source: Company.tax_identifier. |
| `context_links` | `jsonb` | no / [] | context links Source: Company.context_links. |
| `logo_ref` | `jsonb` | yes | logo ref Source: Company.logo. |
| `source_created_at` | `timestamptz` | yes | source created at Source: Company.created_at. |
| `source_updated_at` | `timestamptz` | yes | source updated at |

**Uniqueness:** workspace_uid, uid.
**Indexes:** (workspace_uid, archived_at, name, uid); (workspace_uid, owner_uid); (workspace_uid, normalized_domain).
**Checks:** trim(name) is not empty; size_category is null or in (1,10,50,250,500).
Relationship: `(workspace_uid)` → `workspace(uid)`, ON DELETE RESTRICT.

## contact
One tracked person, with typed email/phone arrays.

Physical name example: `mainsequence_crm__contact`. Primary key: `uid`.

| Column | SQL type | Nullable / default | Meaning / source |
|---|---|---|---|
| `uid` | `uuid` | no | Stable application record UUID; never an Atomic bigint. |
| `workspace_uid` | `uuid` | no | Trusted CRM workspace scope; part of every relationship. |
| `created_at` | `timestamptz` | no / "server_now" | Creation time in this application; source dates are preserved separately where needed. |
| `updated_at` | `timestamptz` | no / "server_now" | updated at |
| `created_by_uid` | `uuid` | yes | Existing platform user UID, nullable only for preserved historical/system origin. |
| `updated_by_uid` | `uuid` | yes | updated by uid |
| `version` | `bigint` | no / 1 | Optimistic entity version, positive and incremented by each successful edit. |
| `archived_at` | `timestamptz` | yes | Archive marker, not a hard-delete request. |
| `owner_uid` | `uuid` | yes | owner uid Source: Contact.sales_id → owner map. |
| `company_uid` | `uuid` | yes | company uid Source: Contact.company_id. |
| `first_name` | `varchar(255)` | yes | first name Source: Contact.first_name. |
| `last_name` | `varchar(255)` | yes | last name Source: Contact.last_name. |
| `title` | `varchar(255)` | yes | title Source: Contact.title. |
| `gender` | `varchar(100)` | yes | gender Source: Contact.gender; preserve source string, optional UI field. |
| `background` | `text` | yes | background Source: Contact.background. |
| `avatar_ref` | `jsonb` | yes | avatar ref Source: Contact.avatar. |
| `linkedin_url` | `text` | yes | linkedin url Source: Contact.linkedin_url. |
| `emails` | `jsonb` | no / [] | emails Source: Contact.email_jsonb or legacy JSON emails. |
| `phones` | `jsonb` | no / [] | phones Source: Contact.phone_jsonb or legacy JSON phones. |
| `first_seen` | `timestamptz` | yes | first seen Source: Contact.first_seen / legacy created_at. |
| `last_seen` | `timestamptz` | yes | last seen Source: Contact.last_seen / legacy updated_at. |
| `has_newsletter` | `boolean` | yes | Preserved source flag, not proof of consent or permission to send mail. Source: Contact.has_newsletter. |
| `status_key` | `varchar(100)` | yes | status key Source: Contact.status. |
| `source_created_at` | `timestamptz` | yes | source created at |
| `source_updated_at` | `timestamptz` | yes | source updated at |

**Uniqueness:** workspace_uid, uid.
**Indexes:** (workspace_uid, archived_at, last_seen DESC NULLS LAST, uid); (workspace_uid, company_uid); (workspace_uid, owner_uid); GIN emails/phones only after verifying supported index and search expression.
**Checks:** version > 0; emails and phones are JSON arrays; at least one of first_name, last_name or a usable email is present; invalid legacy rows require mapping rather than invented names.
Relationship: `(workspace_uid, company_uid)` → `company(workspace_uid, uid)`, ON DELETE RESTRICT.
Relationship: `(workspace_uid)` → `workspace(uid)`, ON DELETE RESTRICT.

## tag
One reusable contact label.

Physical name example: `mainsequence_crm__tag`. Primary key: `uid`.

| Column | SQL type | Nullable / default | Meaning / source |
|---|---|---|---|
| `uid` | `uuid` | no | Stable application record UUID; never an Atomic bigint. |
| `workspace_uid` | `uuid` | no | Trusted CRM workspace scope; part of every relationship. |
| `created_at` | `timestamptz` | no / "server_now" | Creation time in this application; source dates are preserved separately where needed. |
| `updated_at` | `timestamptz` | no / "server_now" | updated at |
| `created_by_uid` | `uuid` | yes | Existing platform user UID, nullable only for preserved historical/system origin. |
| `updated_by_uid` | `uuid` | yes | updated by uid |
| `version` | `bigint` | no / 1 | Optimistic entity version, positive and incremented by each successful edit. |
| `archived_at` | `timestamptz` | yes | Archive marker, not a hard-delete request. |
| `name` | `varchar(100)` | no | name |
| `normalized_name` | `varchar(100)` | no | NFKC + casefold + whitespace normalization for same-workspace uniqueness. |
| `tone` | `varchar(20)` | no / "neutral" | neutral,info,success,warning,danger mapped to SDK tokens. |
| `legacy_color` | `varchar(100)` | yes | Preserved imported color; not injected as authored UI CSS. Source: Tag.color. |

**Uniqueness:** workspace_uid, uid; workspace_uid, normalized_name.
**Indexes:** primary/unique indexes.
**Checks:** trim(name) is not empty.
Relationship: `(workspace_uid)` → `workspace(uid)`, ON DELETE RESTRICT.

## contact_tag
One contact-to-tag association.

Physical name example: `mainsequence_crm__contact_tag`. Primary key: `uid`.

| Column | SQL type | Nullable / default | Meaning / source |
|---|---|---|---|
| `uid` | `uuid` | no | uid |
| `workspace_uid` | `uuid` | no | workspace uid |
| `contact_uid` | `uuid` | no | contact uid |
| `tag_uid` | `uuid` | no | tag uid |
| `created_at` | `timestamptz` | no / "server_now" | created at |

**Uniqueness:** workspace_uid, uid; workspace_uid, contact_uid, tag_uid.
**Indexes:** (workspace_uid, tag_uid, contact_uid).
**Checks:** global workspace, type and nullability rules.
Relationship: `(workspace_uid, contact_uid)` → `contact(workspace_uid, uid)`, ON DELETE RESTRICT.
Relationship: `(workspace_uid, tag_uid)` → `tag(workspace_uid, uid)`, ON DELETE RESTRICT.
Relationship: `(workspace_uid)` → `workspace(uid)`, ON DELETE RESTRICT.

## deal
One sales opportunity in one pipeline stage.

Physical name example: `mainsequence_crm__deal`. Primary key: `uid`.

| Column | SQL type | Nullable / default | Meaning / source |
|---|---|---|---|
| `uid` | `uuid` | no | Stable application record UUID; never an Atomic bigint. |
| `workspace_uid` | `uuid` | no | Trusted CRM workspace scope; part of every relationship. |
| `created_at` | `timestamptz` | no / "server_now" | Creation time in this application; source dates are preserved separately where needed. |
| `updated_at` | `timestamptz` | no / "server_now" | updated at |
| `created_by_uid` | `uuid` | yes | Existing platform user UID, nullable only for preserved historical/system origin. |
| `updated_by_uid` | `uuid` | yes | updated by uid |
| `version` | `bigint` | no / 1 | Optimistic entity version, positive and incremented by each successful edit. |
| `archived_at` | `timestamptz` | yes | Archive marker, not a hard-delete request. |
| `owner_uid` | `uuid` | yes | owner uid Source: Deal.sales_id → owner map. |
| `company_uid` | `uuid` | yes | company uid Source: Deal.company_id. |
| `pipeline_uid` | `uuid` | no | pipeline uid |
| `stage_uid` | `uuid` | no | stage uid Source: Deal.stage → explicit stable stage map. |
| `name` | `varchar(255)` | no | name Source: Deal.name. |
| `category_key` | `varchar(100)` | yes | category key Source: Deal.category. |
| `description` | `text` | yes | description Source: Deal.description. |
| `amount` | `numeric(20,4)` | yes | Exact decimal; API uses string. Never parse via float or silently round. Source: Deal.amount bigint / CSV amount. |
| `currency` | `char(3)` | no | Source configured currency or an explicit operator selection. |
| `expected_closing_date` | `date` | yes | expected closing date Source: Deal.expected_closing_date. |
| `position` | `bigint` | no / 0 | position Source: Deal.index remapped into stage ordering. |
| `source_created_at` | `timestamptz` | yes | source created at Source: Deal.created_at. |
| `source_updated_at` | `timestamptz` | yes | source updated at Source: Deal.updated_at. |

**Uniqueness:** workspace_uid, uid.
**Indexes:** (workspace_uid, pipeline_uid, stage_uid, archived_at, position, uid); (workspace_uid, company_uid); (workspace_uid, owner_uid, expected_closing_date).
**Checks:** trim(name) is not empty; amount is null or amount >= 0; currency matches ^[A-Z]{3}$; position >= 0.
Relationship: `(workspace_uid, company_uid)` → `company(workspace_uid, uid)`, ON DELETE RESTRICT.
Relationship: `(workspace_uid, pipeline_uid)` → `pipeline(workspace_uid, uid)`, ON DELETE RESTRICT.
Relationship: `(workspace_uid, pipeline_uid, stage_uid)` → `stage(workspace_uid, pipeline_uid, uid)`, ON DELETE RESTRICT.
Relationship: `(workspace_uid)` → `workspace(uid)`, ON DELETE RESTRICT.

## deal_contact
One deal-to-contact association.

Physical name example: `mainsequence_crm__deal_contact`. Primary key: `uid`.

| Column | SQL type | Nullable / default | Meaning / source |
|---|---|---|---|
| `uid` | `uuid` | no | uid |
| `workspace_uid` | `uuid` | no | workspace uid |
| `deal_uid` | `uuid` | no | deal uid |
| `contact_uid` | `uuid` | no | contact uid |
| `created_at` | `timestamptz` | no / "server_now" | created at |

**Uniqueness:** workspace_uid, uid; workspace_uid, deal_uid, contact_uid.
**Indexes:** (workspace_uid, contact_uid, deal_uid).
**Checks:** global workspace, type and nullability rules.
Relationship: `(workspace_uid, deal_uid)` → `deal(workspace_uid, uid)`, ON DELETE RESTRICT.
Relationship: `(workspace_uid, contact_uid)` → `contact(workspace_uid, uid)`, ON DELETE RESTRICT.
Relationship: `(workspace_uid)` → `workspace(uid)`, ON DELETE RESTRICT.

## note
One note attached to exactly one contact or deal.

Physical name example: `mainsequence_crm__note`. Primary key: `uid`.

| Column | SQL type | Nullable / default | Meaning / source |
|---|---|---|---|
| `uid` | `uuid` | no | Stable application record UUID; never an Atomic bigint. |
| `workspace_uid` | `uuid` | no | Trusted CRM workspace scope; part of every relationship. |
| `created_at` | `timestamptz` | no / "server_now" | Creation time in this application; source dates are preserved separately where needed. |
| `updated_at` | `timestamptz` | no / "server_now" | updated at |
| `created_by_uid` | `uuid` | yes | Existing platform user UID, nullable only for preserved historical/system origin. |
| `updated_by_uid` | `uuid` | yes | updated by uid |
| `version` | `bigint` | no / 1 | Optimistic entity version, positive and incremented by each successful edit. |
| `archived_at` | `timestamptz` | yes | Archive marker, not a hard-delete request. |
| `contact_uid` | `uuid` | yes | contact uid Source: ContactNote.contact_id. |
| `deal_uid` | `uuid` | yes | deal uid Source: DealNote.deal_id. |
| `author_uid` | `uuid` | yes | author uid Source: sales_id → verified author mapping. |
| `source_author_label` | `varchar(255)` | yes | Historic unresolved attribution, rendered as imported source attribution. |
| `text` | `text` | no | text Source: ContactNote.text / DealNote.text. |
| `occurred_at` | `timestamptz` | no | occurred at Source: note.date. |
| `status_key` | `varchar(100)` | yes | status key Source: ContactNote.status. |
| `legacy_type` | `varchar(100)` | yes | legacy type Source: Physical deal_notes.type. |
| `attachment_refs` | `jsonb` | no / [] | attachment refs Source: note.attachments; metadata/links preserved only in v1. |

**Uniqueness:** workspace_uid, uid.
**Indexes:** (workspace_uid, contact_uid, occurred_at DESC, uid); (workspace_uid, deal_uid, occurred_at DESC, uid).
**Checks:** exactly one parent UID is non-null; trim(text) is not empty; attachment_refs is JSON array.
Relationship: `(workspace_uid, contact_uid)` → `contact(workspace_uid, uid)`, ON DELETE RESTRICT.
Relationship: `(workspace_uid, deal_uid)` → `deal(workspace_uid, uid)`, ON DELETE RESTRICT.
Relationship: `(workspace_uid)` → `workspace(uid)`, ON DELETE RESTRICT.

## task
One follow-up belonging to a contact.

Physical name example: `mainsequence_crm__task`. Primary key: `uid`.

| Column | SQL type | Nullable / default | Meaning / source |
|---|---|---|---|
| `uid` | `uuid` | no | Stable application record UUID; never an Atomic bigint. |
| `workspace_uid` | `uuid` | no | Trusted CRM workspace scope; part of every relationship. |
| `created_at` | `timestamptz` | no / "server_now" | Creation time in this application; source dates are preserved separately where needed. |
| `updated_at` | `timestamptz` | no / "server_now" | updated at |
| `created_by_uid` | `uuid` | yes | Existing platform user UID, nullable only for preserved historical/system origin. |
| `updated_by_uid` | `uuid` | yes | updated by uid |
| `version` | `bigint` | no / 1 | Optimistic entity version, positive and incremented by each successful edit. |
| `archived_at` | `timestamptz` | yes | Archive marker, not a hard-delete request. |
| `contact_uid` | `uuid` | no | contact uid Source: Task.contact_id. |
| `owner_uid` | `uuid` | yes | owner uid Source: Task.sales_id. |
| `type_key` | `varchar(100)` | no / "none" | type key Source: Task.type. |
| `text` | `text` | no | text Source: Task.text. |
| `due_at` | `timestamptz` | yes | due at Source: Task.due_date. |
| `completed_at` | `timestamptz` | yes | completed at Source: Task.done_date. |
| `completed_by_uid` | `uuid` | yes | Live completing user or explicit mapped historical attribution; do not invent. |
| `source_created_at` | `timestamptz` | yes | source created at |
| `source_updated_at` | `timestamptz` | yes | source updated at |

**Uniqueness:** workspace_uid, uid.
**Indexes:** (workspace_uid, contact_uid); (workspace_uid, owner_uid, due_at, uid) WHERE completed_at IS NULL AND archived_at IS NULL.
**Checks:** trim(text) is not empty.
Relationship: `(workspace_uid, contact_uid)` → `contact(workspace_uid, uid)`, ON DELETE RESTRICT.
Relationship: `(workspace_uid)` → `workspace(uid)`, ON DELETE RESTRICT.

## activity_event
One immutable successful domain mutation or imported-history observation.

Physical name example: `mainsequence_crm__activity_event`. Primary key: `uid`.

| Column | SQL type | Nullable / default | Meaning / source |
|---|---|---|---|
| `uid` | `uuid` | no | uid |
| `workspace_uid` | `uuid` | no | workspace uid |
| `entity_type` | `varchar(30)` | no | entity type |
| `entity_uid` | `uuid` | no | No FK: original entity identity survives merge/archive. |
| `kind` | `varchar(100)` | no | kind |
| `occurred_at` | `timestamptz` | no | occurred at |
| `recorded_at` | `timestamptz` | no / "server_now" | recorded at |
| `actor_uid` | `uuid` | yes | actor uid |
| `origin` | `varchar(20)` | no | live,import,system; never fabricate historical editing activity. |
| `command_uid` | `uuid` | no | command uid |
| `summary` | `text` | no | summary |
| `changes` | `jsonb` | no / {} | Allowlisted before/after values subject to configured retention; no credentials. |
| `source_attribution` | `jsonb` | yes | source attribution |

**Uniqueness:** workspace_uid, uid; workspace_uid, command_uid, entity_type, entity_uid, kind.
**Indexes:** (workspace_uid, occurred_at DESC, uid); (workspace_uid, entity_type, entity_uid, occurred_at DESC, uid).
**Checks:** origin IN (live,import,system).
Relationship: `(workspace_uid)` → `workspace(uid)`, ON DELETE RESTRICT.

## entity_redirect
One retired public identity pointing to a surviving entity after a merge.

Physical name example: `mainsequence_crm__entity_redirect`. Primary key: `uid`.

| Column | SQL type | Nullable / default | Meaning / source |
|---|---|---|---|
| `uid` | `uuid` | no | uid |
| `workspace_uid` | `uuid` | no | workspace uid |
| `entity_type` | `varchar(30)` | no | entity type |
| `from_uid` | `uuid` | no | from uid |
| `to_uid` | `uuid` | no | to uid |
| `created_at` | `timestamptz` | no / "server_now" | created at |
| `command_uid` | `uuid` | no | command uid |

**Uniqueness:** workspace_uid, uid; workspace_uid, entity_type, from_uid.
**Indexes:** (workspace_uid, entity_type, to_uid).
**Checks:** from_uid <> to_uid; service rejects cycles and enforces bounded resolution.
Relationship: `(workspace_uid)` → `workspace(uid)`, ON DELETE RESTRICT.

## source_connection
One named external CRM/source-account identity, not OAuth credentials.

Physical name example: `mainsequence_crm__source_connection`. Primary key: `uid`.

| Column | SQL type | Nullable / default | Meaning / source |
|---|---|---|---|
| `uid` | `uuid` | no | Stable application record UUID; never an Atomic bigint. |
| `workspace_uid` | `uuid` | no | Trusted CRM workspace scope; part of every relationship. |
| `created_at` | `timestamptz` | no / "server_now" | Creation time in this application; source dates are preserved separately where needed. |
| `updated_at` | `timestamptz` | no / "server_now" | updated at |
| `created_by_uid` | `uuid` | yes | Existing platform user UID, nullable only for preserved historical/system origin. |
| `updated_by_uid` | `uuid` | yes | updated by uid |
| `version` | `bigint` | no / 1 | Optimistic entity version, positive and incremented by each successful edit. |
| `name` | `varchar(255)` | no | name |
| `adapter_id` | `varchar(100)` | no | adapter id |
| `source_account_key` | `varchar(255)` | no | source account key |
| `configuration` | `jsonb` | no / {} | Nonsecret mapping defaults only. |

**Uniqueness:** workspace_uid, uid; workspace_uid, adapter_id, source_account_key.
**Indexes:** primary/unique indexes.
**Checks:** global workspace, type and nullability rules.
Relationship: `(workspace_uid)` → `workspace(uid)`, ON DELETE RESTRICT.

## source_identity
One permanent source key mapped to one current target record.

Physical name example: `mainsequence_crm__source_identity`. Primary key: `uid`.

| Column | SQL type | Nullable / default | Meaning / source |
|---|---|---|---|
| `uid` | `uuid` | no | uid |
| `workspace_uid` | `uuid` | no | workspace uid |
| `source_connection_uid` | `uuid` | no | source connection uid |
| `entity_type` | `varchar(30)` | no | entity type |
| `external_id` | `text` | no | Opaque original ID string; source account/type disambiguate it. |
| `target_uid` | `uuid` | no | Polymorphic target validated by service; merge redirects it. |
| `source_payload_hash` | `char(64)` | no | source payload hash |
| `source_updated_at` | `timestamptz` | yes | source updated at |
| `last_imported_target_version` | `bigint` | yes | last imported target version |
| `last_import_job_uid` | `uuid` | no | last import job uid |
| `created_at` | `timestamptz` | no / "server_now" | created at |
| `updated_at` | `timestamptz` | no / "server_now" | updated at |

**Uniqueness:** workspace_uid, uid; workspace_uid, source_connection_uid, entity_type, external_id.
**Indexes:** (workspace_uid, entity_type, target_uid).
**Checks:** global workspace, type and nullability rules.
Relationship: `(workspace_uid, source_connection_uid)` → `source_connection(workspace_uid, uid)`, ON DELETE RESTRICT.
Relationship: `(workspace_uid)` → `workspace(uid)`, ON DELETE RESTRICT.

## transfer_job
One durable import/export execution and its immutable accepted plan.

Physical name example: `mainsequence_crm__transfer_job`. Primary key: `uid`.

| Column | SQL type | Nullable / default | Meaning / source |
|---|---|---|---|
| `uid` | `uuid` | no | Stable application record UUID; never an Atomic bigint. |
| `workspace_uid` | `uuid` | no | Trusted CRM workspace scope; part of every relationship. |
| `created_at` | `timestamptz` | no / "server_now" | Creation time in this application; source dates are preserved separately where needed. |
| `updated_at` | `timestamptz` | no / "server_now" | updated at |
| `created_by_uid` | `uuid` | yes | Existing platform user UID, nullable only for preserved historical/system origin. |
| `updated_by_uid` | `uuid` | yes | updated by uid |
| `version` | `bigint` | no / 1 | Optimistic entity version, positive and incremented by each successful edit. |
| `direction` | `varchar(10)` | no | direction |
| `adapter_id` | `varchar(100)` | no | adapter id |
| `source_connection_uid` | `uuid` | yes | source connection uid |
| `initiator_uid` | `uuid` | no | initiator uid |
| `status` | `varchar(30)` | no | status |
| `input_manifest` | `jsonb` | no / {} | input manifest |
| `mapping` | `jsonb` | no / {} | mapping |
| `mapping_revision` | `integer` | no / 1 | mapping revision |
| `plan_hash` | `char(64)` | yes | plan hash |
| `validation_report` | `jsonb` | no / {} | validation report |
| `cancel_requested` | `boolean` | no / false | cancel requested |
| `lease_holder` | `varchar(255)` | yes | lease holder |
| `lease_epoch` | `bigint` | no / 0 | lease epoch |
| `lease_expires_at` | `timestamptz` | yes | lease expires at |
| `error_summary` | `jsonb` | yes | error summary |
| `expires_at` | `timestamptz` | yes | expires at |
| `output_manifest` | `jsonb` | yes | output manifest |

**Uniqueness:** workspace_uid, uid.
**Indexes:** (workspace_uid, status, created_at, uid).
**Checks:** direction IN (import,export); status uses contracts/transfer_states.json.
Relationship: `(workspace_uid, source_connection_uid)` → `source_connection(workspace_uid, uid)`, ON DELETE RESTRICT.
Relationship: `(workspace_uid)` → `workspace(uid)`, ON DELETE RESTRICT.

## transfer_row
One staged input row or staged export row, with resumable outcome.

Physical name example: `mainsequence_crm__transfer_row`. Primary key: `uid`.

| Column | SQL type | Nullable / default | Meaning / source |
|---|---|---|---|
| `uid` | `uuid` | no | uid |
| `workspace_uid` | `uuid` | no | workspace uid |
| `job_uid` | `uuid` | no | job uid |
| `entity_type` | `varchar(30)` | no | entity type |
| `ordinal` | `bigint` | no | ordinal |
| `external_id` | `text` | yes | external id |
| `raw_payload` | `jsonb` | no | raw payload |
| `raw_hash` | `char(64)` | no | raw hash |
| `normalized_payload` | `jsonb` | yes | normalized payload |
| `normalized_hash` | `char(64)` | yes | normalized hash |
| `target_uid` | `uuid` | yes | target uid |
| `state` | `varchar(20)` | no | state |
| `decision` | `varchar(20)` | yes | create,update,skip,conflict,blocked |
| `errors` | `jsonb` | no / [] | errors |
| `warnings` | `jsonb` | no / [] | warnings |
| `attempts` | `integer` | no / 0 | attempts |
| `committed_command_uid` | `uuid` | yes | committed command uid |
| `created_at` | `timestamptz` | no / "server_now" | created at |
| `updated_at` | `timestamptz` | no / "server_now" | updated at |

**Uniqueness:** workspace_uid, uid; workspace_uid, job_uid, entity_type, ordinal.
**Indexes:** (workspace_uid, job_uid, state, ordinal, uid).
**Checks:** ordinal >= 0; state IN (staged,valid,blocked,committed,skipped,failed).
Relationship: `(workspace_uid, job_uid)` → `transfer_job(workspace_uid, uid)`, ON DELETE RESTRICT.
Relationship: `(workspace_uid)` → `workspace(uid)`, ON DELETE RESTRICT.

## command_receipt
One immutable committed command outcome used for safe retries.

Physical name example: `mainsequence_crm__command_receipt`. Primary key: `uid`.

| Column | SQL type | Nullable / default | Meaning / source |
|---|---|---|---|
| `uid` | `uuid` | no | uid |
| `workspace_uid` | `uuid` | no | workspace uid |
| `actor_uid` | `uuid` | no | actor uid |
| `operation_key` | `varchar(255)` | no | operation key |
| `key_hash` | `char(64)` | no | key hash |
| `request_hash` | `char(64)` | no | request hash |
| `http_status` | `smallint` | no | http status |
| `response_json` | `jsonb` | no | response json |
| `created_at` | `timestamptz` | no / "server_now" | created at |
| `expires_at` | `timestamptz` | no | expires at |

**Uniqueness:** workspace_uid, uid; workspace_uid, actor_uid, operation_key, key_hash.
**Indexes:** (expires_at).
**Checks:** http_status >= 200 AND http_status < 300.
Relationship: `(workspace_uid)` → `workspace(uid)`, ON DELETE RESTRICT.

## Projection-only fields
Never store mutable counters copied from Atomic. Contact detail/list computes display_name, company_name, open_task_count and tag summaries from scoped queries. Company computes active contact/deal counts. Board totals are grouped by currency and stage. Counts and list rows must use the same permission and archive predicates.

## Source preservation
Persist every unrecognized source field in transfer raw_payload and warnings. Do not silently add arbitrary source fields to the public API or discard them. Keep original URLs, source author labels and source timestamps as explicitly unverified historical data. A successful migration report states what was preserved as metadata but not operationalized.

---

# 04 — FastAPI behavior and wire contracts

## Authority and request path

Read M05–M07 and C02/C13 before implementation. `contracts/api.routes.json` is the complete proposed v1 route inventory, not a claim that these endpoints already exist. Its companion Markdown catalogue is for navigation; the machine-readable file governs methods, route paths, payload references, permissions and response status.

Every protected handler reads the existing platform-injected `request.state.user_uid`, passes it explicitly to the service, resolves the trusted deployment workspace, and consults the existing policy adapter. Never derive the workspace from a submitted header, body, query parameter, user email or iframe context. Never use process SDK authentication as proof of the human caller. The minimal injected user has no permission, organization or full-profile fields (M05).

Use thin FastAPI routers → typed application services → governed repository operations. Route functions do not construct SQL from arbitrary client fields. The application gateway is the only domain mutation path. Worker commands invoke the same services with an explicitly authorized initiating principal; they do not impersonate that principal by constructing a fake HTTP Request.

`GET /healthz` is a minimal process check. `GET /api/crm/v1/readiness/` is protected, application-owned, and returns 200 only when all critical checks succeed; otherwise 503 with the declared Readiness payload. Check the trusted configuration, policy adapter, required active catalog bindings, physical-schema/provider revision and a harmless governed read. Do not provision tables, run migrations or create seed data in readiness. A platform runtime-ready response or successful iframe handshake is not CRM readiness. `bootstrap/` returns safe settings, visible principal, permissions, pipeline choices and application limits after authorization; it is not a token endpoint.

Register static collection subpaths such as `/discovery/` and `/actions/.../` before generic `/{uid}/` routes, and type path UIDs as UUIDs. Keep the declared slash convention; do not depend on redirecting a POST or PATCH to the correct path.

## Resource queries

A standard collection accepts the following application-owned query parameters. The frontend adapter translates SDK inputs; the SDK does not dictate these URL parameter names.

| Parameter | Contract |
|---|---|
| `page_index` | Zero-based integer; default 0; minimum 0. |
| `page_size` | Default 25; range 1–100. |
| `search` | Optional trimmed literal search string, at most 200 characters. No SQL or PostgREST syntax. |
| `ordering` | One published key, optionally prefixed with `-` for descending. Always append UID as a deterministic tie-breaker. |
| `filters` | URL-encoded JSON object using the resource's declared semantic keys and typed values. Unknown keys, nested expressions and presentation keys are rejected. |

A discovery request accepts only `search` and `filters`, plus a specifically declared contextual relation filter already authorized by the service. It rejects `page`, `page_index`, `page_size`, `limit`, `offset`, `ordering` and `sort`. A page or sort change must not invalidate otherwise stable discovery. Changing semantic search/filter scope does.

Never expose `workspace_uid` as a selectable filter. `company_uid`, `contact_uid`, `owner_uid`, `pipeline_uid` and other identifiers must be authorized within the same trusted workspace before use. A missing/out-of-scope parent must not leak counts through an otherwise valid child query.

Search uses bound SQLAlchemy expressions. Escape LIKE wildcard characters when the product promises literal substring search. Do not concatenate source columns, sort keys, physical table names or SQL snippets supplied by a browser. Each allowed ordering key maps to a repository-defined expression. Missing values sort last; the same null policy applies in ascending and descending order.

Compute rows and total from the same statement snapshot. One workable design is a scoped filtered CTE, count CTE and paged aggregation returning a single envelope row even for an empty page. Map that into the canonical collection at the HTTP boundary. Do not apply an SDK pagination offset to an already offset SQL page a second time. Never infer `totalItems` from the number of loaded rows or silently accept `truncated=true` for a supposed complete result.

## Canonical Command Center boundaries

Resolve all canonical schemas and fixtures from the pinned manifest, not from copied definitions in this pack. `contracts/contract-bindings.json` identifies the adopted contracts and the boundary role. The schema bundle contains cross-references; register every manifest schema ID when compiling it.

- Collections deliberately return the SDK's normalized resource-collection envelope directly. The frontend therefore needs only explicit query adaptation and row parsing, not an Atomic `{data,total}` compatibility layer.
- Discovery returns the canonical resource-discovery envelope with caller-authorized controls, ordered columns and actions. Do not invent `/bulk-actions/` as a second metadata source or fall back to inline collection controls.
- Bulk selection requests and preflight responses use their respective canonical contracts. Execution results are CRM-owned; the manifest's `bulk_action_execution` contract is a **request**, not a success-response schema.
- Details, forms, readiness, bootstrap, Kanban, merge and migration plans use the CRM-owned schemas in this pack because no matching published contract is claimed for them.
- Do not add invented properties to a closed SDK schema. Record a real SDK gap and propose a separate SDK change when needed.

The generic SDK discovery schema supports text, boolean and single-select filters. It does not publish an arbitrary multi-select/date-range filter variant. Use a declared time-range preset select where sufficient. A richer CRM-specific form can own explicit date inputs without pretending they are an SDK discovery-control type.

Schema validation alone does not prove runtime semantic invariants. Test unique column/action/filter IDs, safe generic value paths, ordering references, one primary mobile column, and resource identity consistency in addition to all indexed valid/invalid fixtures.

## Resource definitions and visible columns

The following is the proposed initial UI vocabulary. Optional columns remain discoverable and hideable where appropriate. Backend column ordering controls the order; frontend renderers are trusted local functions keyed by these stable kebab-case IDs.

| Resource | Initial ordered columns | Default order | Semantic filters |
|---|---|---|---|
| Contacts | `identity`, `company`, `status`, `owner`, `last-seen`, `open-tasks` | `-last_seen` | company_uid, owner_uid, status_key, tag_uid, has_open_tasks, seen_window, archived |
| Companies | `identity`, `sector`, `owner`, `contacts`, `deals`, `website` | `name` | owner_uid, sector, country, archived |
| Deals | `identity`, `company`, `stage`, `amount`, `expected-close`, `owner` | `-updated_at` | pipeline_uid, stage_uid, company_uid, contact_uid, owner_uid, currency, archived |
| Tasks | `text`, `contact`, `type`, `due`, `owner`, `completion` | `due_at` | contact_uid, owner_uid, type_key, completion, due_window, archived |
| Notes | `text`, `occurred`, `author`, `parent` | `-occurred_at` | contact_uid OR deal_uid, author_uid, archived |
| Tags | `name`, `tone` | `name` | archived |
| Activity | `summary`, `occurred`, `actor`, `entity`, `origin` | `-occurred_at` | entity_type, entity_uid, actor_uid, origin, occurred_window |
| Transfers | `identity`, `direction`, `status`, `progress`, `created` | `-created_at` | direction, status, mine |

Each default order must also be advertised in that resource's ordering vocabulary. Additional safe ordering choices are the corresponding name/text/status/date fields; numeric counts may be sortable only when the repository implements an aggregate ordering expression. `archived` defaults to `false`, with explicit `true` or `all` accepted by the application filter parser. Task completion values are `open`, `done`, `all`; default `open`. Owner options come from the existing directory adapter. Never generate a role/user-management screen from those options.

List identity is the public entity `uid`. A column ID is not a row UID. Use strings throughout the TypeScript boundary. Activity events and transfer jobs also have their own UUIDs. A validation issue's stable UI key can be an ordered tuple of row UID, field and code; it has no record-mutation or bulk-action identity.

Contact/company read DTOs include the projection-only fields defined in the schemas. Active company counts exclude archived contacts/deals. Contact open-task count excludes completed or archived tasks. A contact being archived does not silently archive its tasks; task screens show the archived-contact relationship. These are declared target semantics, not an assertion of exact Atomic filtering parity.

For tags, the API returns semantic `tone`; raw legacy colors remain source metadata and must not become CSS. For amounts, use a decimal string plus currency, never a floating-point JSON number. Mixed-currency totals are grouped by currency; no exchange conversion is implied.

## CRUD and relationship behavior

Create endpoints validate the closed create schema, assign UUID/system timestamps/author from server context, verify all supplied relationship and owner UIDs, and commit entity + relationship rows + event + receipt atomically. Missing optional create fields use the documented model defaults. A supplied null is distinct from omission. Apply application-required validation after normalization, not only before trimming whitespace.

A contact must have at least one nonblank first name, last name or email. A company/deal/task/note must have nonblank name/text as applicable. Validate email/phone array bounds and unique normalized entries. A contact tag or deal contact list is an explicit complete replacement when present in a PATCH and unchanged when omitted; duplicates are rejected or normalized deterministically before hashing. Newly linked records must be active and visible. Preserve pre-existing links to archived records until the user deliberately removes them.

PATCH uses `expected_version` and an allowlisted nonempty `changes` object. Read the existing row, apply the patch, validate the complete result, then commit under the workspace epoch gate with the same expected entity version. A patch clearing the only usable contact name/email must fail even if its individual field types are valid. Never accept read-only fields such as workspace, created_by, system timestamps or version inside `changes`.

Live note authorship is always the current human; `NoteCreate` does not accept an arbitrary author UID. Only the authorized import service may resolve historic source authors, and it retains the actual initiating actor separately. Note parent changes are not general PATCH operations. Moving a deal between stages uses `/move/`, not a permissive stage field patch. Pipeline/stage changes validate board versions. Archiving or restoring a stage/pipeline with dependent deals is not exposed as a generic shortcut.

General permanent delete is absent. Archive and restore commands require an expected entity version. Already archived/restored status may produce a documented no-change response only when its expected version is current; the original command key still returns its receipt. Task complete/reopen follows the same rule. This avoids accepting a stale toggle as success.

## Bulk action policy

Initial discovered bulk actions are archive/restore where supported. They advertise **explicit selection only**, maximum 200 UUIDs. Selecting a loaded page remains explicit selection; do not offer "all matching" in this release. The canonical validator still accepts the SDK's valid all-matching fixture, while the CRM application rejects an unadvertised selection mode semantically.

Preflight verifies every selected UUID, current permissions and blockers. Execution rechecks authorization and all preconditions against the current database, regardless of a prior allowed result. A selection containing an unauthorized or out-of-scope UUID fails as a whole without disclosing which foreign record exists. Domain bulk mutation + events + receipt is atomic, with one workspace gate and one change per row. Do not split an advertised atomic 200-item action into unreported partially committed chunks.

Discovered boolean options and typed confirmation use the actual published schema. Arbitrary owner selectors or tag pickers are not boolean options: use an application-owned typed workflow instead of extending the schema locally. Merge remains a two-record preview flow, not a generic bulk delete.

## Status and error contract

| HTTP status | Meaning |
|---|---|
| 200 / 201 | Declared successful read/command / entity or source-connection creation. |
| 202 | Durable import/export/cancel/retry request accepted; does not mean work completed. |
| 400 | Invalid query shape, unknown filter/order key or unsupported advertised operation. |
| 401 | Required platform request identity is unavailable. No CRM login redirect. |
| 403 | Known caller lacks the operation capability. |
| 404 | Missing or out-of-scope resource; no cross-workspace existence disclosure. |
| 409 | Stale entity/board/preview/plan, reused idempotency key, source conflict or active export fence. |
| 413 | Configured file, row or payload bound exceeded. |
| 422 | Field-level or relationship validation failure with stable paths. |
| 429 | Declared rate/concurrency limit; include a safe Retry-After when meaningful. |
| 503 | Critical dependency unavailable or transaction capability not ready. |

The Error schema is the error envelope for CRM routes, including transformed FastAPI validation failures. Do not return raw Pydantic `input` values containing entire imported records, SQL text, credentials, exception traces or upstream headers. Preserve a safe request UID for diagnosis. Runtime readiness failure uses the declared Readiness envelope; document this explicit exception in OpenAPI.

For 409 use stable codes such as `VERSION_CONFLICT`, `BOARD_VERSION_CONFLICT`, `MERGE_PREVIEW_STALE`, `IMPORT_PLAN_STALE`, `SOURCE_TARGET_CONFLICT`, `IDEMPOTENCY_KEY_REUSED` and `CRM_EXPORT_IN_PROGRESS`. Keep the user's unsaved form values visible. Never silently replace a stale form with the server copy and discard edits.

## Network and retries

Each user mutation intent gets one idempotency key, retained across transport retry. A new intent gets a new key. Cancellation of a browser request does not prove a committed server command was rolled back. On an unknown outcome, replay/query the same safe command identity, not a new creation key.

Let the delegated SDK transport own its documented credential/cold-start retries. Do not wrap it in another general request retry loop. POST/PATCH automatic retry is disabled until stable idempotency and the SDK's explicit unsafe-method retry option are deliberately integrated and tested. Business-level 409 does not become a transport retry. GET polling of an accepted transfer is separate, bounded and abortable.

V1 does not require WebSockets. Polling transfer state and explicit refresh are enough for tracking. This avoids inventing a live-update protocol or coupling normal CRM operations to Tau.

## Dependency versions and release

Use Python >=3.13 to match the inspected Main Sequence package. Resolve FastAPI, Pydantic and SQLAlchemy into `uv.lock`; the source pin and installed distribution must match the selected implementation evidence. Use exact Command Center package/source integrity and an npm lockfile. The package version alone is not proof that an npm artifact contains the inspected Git revision.

Generate OpenAPI from the implemented routes, then compare methods, paths, required payload fields and response serialization to the handoff catalogue. OpenAPI does not replace canonical SDK fixture validation. Release only the tested commit via the existing platform lifecycle in M06; record resource/image/release identities in implementation evidence. This planning pack creates none of those releases.

## Board pagination and cursor consistency

The board endpoint accepts `search`, semantic `filters` and `page_size` (default 25, maximum 100 per stage) and returns the first page for each visible stage plus authoritative totals and one board_version. The stage-card endpoint accepts the same semantic query, `page_size`, required `expected_board_version` and optional `cursor`. A changed board version returns 409 before mixing pages from different orderings.

The application-owned opaque cursor encodes a versioned tuple of pipeline UID, stage UID, last position, last UID, board version and canonical semantic-query hash. Limit encoded cursor length (2 KiB), validate types/ranges, verify the tuple against the authorized route/query and use bound keyset predicates `(position, uid) > (last_position, last_uid)`. A cursor is not authority or an identity token; reauthorize every request. No cursor field is interpolated as SQL or a physical name.

All deal edits that change board-visible data, moves, archive/restore and stage changes increment board_version under the workspace gate. An exhausted page returns next_cursor=null. Source ordering and per-currency totals cover all matching active records, not only loaded pages. MoveResult returns the moved deal and invalidated stages; it does not return an unbounded array of every shifted card. The controller refetches those stage pages.

---

# 05 — Import, migration and export

## Goal and supported profiles

Migration is a first-class workflow, not an untracked upload loop. An operator must know what will be created, updated, skipped or blocked before committing, then be able to resume after worker failure without creating duplicates.

| Profile ID | Input | Explicit coverage |
|---|---|---|
| `generic-csv-v1` | UTF-8 CSV, optional BOM, one selected entity type | Field mapping for companies, contacts, deals, tasks, contact/deal notes or tags. References use source IDs; configured name matching is reviewed, not assumed unique. |
| `atomic-csv-v1` | Atomic contacts/companies/deals CSV export or corresponding template | Recognized fields from A09/A10 plus verified company mapping. Preserve unrecognized columns with warnings. |
| `atomic-legacy-json-v1` | Atomic's documented legacy JSON input shape | Only `sales`, `companies`, `contacts`, `notes`, `tasks` as in A08. It is not a full Atomic database backup. |
| `atomic-raw-json-v1` | Explicit table-array bundle exported from Atomic's database/API | `sales`, `companies`, `contacts`, `tags`, `deals`, `contact_notes`, `deal_notes`, `tasks`, optional `configuration`; supported columns are those inspected in A01–A04. Reject unknown top-level tables unless preserved in a documented sidecar. |
| `mainsequence-portable-v1` | `mainsequence.crm.portable@v1` | All eight business entity arrays in `portable.schema.json`, their typed relationships and source users. This is the new format, not a claim about Atomic's current JSON importer. |

For raw Atomic JSON, use an envelope `{ "format": "atomic.raw.tables@v1", "tables": { ... } }`, not automatic detection from any arbitrary object. Each table is an array of objects, `configuration` is a zero-or-one-row array, and all required listed business arrays must be present even when empty. Source users are references for mapping, never account-creation instructions. An extraction script for a particular CRM is a separate adapter task requiring that system's actual export specimen; this pack does not claim live Salesforce/HubSpot/Pipedrive connectors.

The generic mapping schema uses a singular `entity_type` for a CSV. Fixed JSON bundle profiles use `entity_type="bundle"` and a fixed documented field mapping; owner/stage/status maps remain explicit. `field_map` values are allowlisted target field paths, not executable expressions. Do not evaluate formulas, Jinja, Python, JavaScript or SQL supplied in a mapping file.

## What the input models mean

Atomic integer IDs become **opaque strings** in the migration layer. Parse JSON integers in Python without converting them through a JavaScript number. Values above 2^53 must remain exact. Keep source IDs separate from generated target UUIDs. The permanent mapping key is:

`(workspace_uid, source_connection_uid, entity_type, external_id)`

The connection represents the source system **and account/instance**, not only a product name. Two CRM accounts with contact `123` are different source records. The mapping survives failed jobs and successful reruns. Never use email address as a permanent replacement for the source ID.

Atomic `sales_id` maps through an explicitly reviewed source-user → existing platform-user UID table. A missing mapping blocks by default. An operator may select an explicit "unassigned" policy for nullable owners; required historic authors can be recorded as unresolved source attribution with a nullable platform author, never silently attributed to the importing user. Do not import passwords, tokens, administrator booleans, disabled status or user-creation logic.

Legacy Atomic notes/tasks may have no stable ID. For those rows, generate a deterministic source key from **the input byte checksum and JSON pointer/ordinal**, retain that limitation in the report, and guarantee identical-file replay only. A modified/reordered file cannot be assumed to deduplicate those rows across files. Require stable IDs from the source export or human-reviewed candidates for that stronger guarantee.

## Field mapping rules

| Source | Target rule |
|---|---|
| `id` | source_identity.external_id string; never public target UID. |
| `sales_id` | Existing owner/author UID through owner_map; creator of the import remains a separate audit actor. |
| `company_id` / company name | Resolve source company identity first. A name-only match must be unique or reviewed. |
| `email_jsonb` or legacy `emails` | Typed `emails`; Work/Home/Other → work/home/other. Preserve original address for display. |
| CSV `email_work`, `email_home`, `email_other` | Build the same typed array after trim/validation. |
| `phone_jsonb`, `phones`, CSV typed phones | Preserve display text and type; normalize only using explicit country context. |
| Contact `tags` integer array | Resolve tag source IDs; legacy name arrays resolve/create according to reviewed tag normalization. |
| `contact_ids` | Resolve deal-contact join rows; never leave an integer array in target storage. |
| `amount` | Exact nonnegative Decimal string, target precision 20/4. No truncation, float conversion or inferred currency. |
| Global Atomic currency | Copy into each deal after operator confirmation; no exchange-rate conversion. |
| `stage` | Map configured source values to target stage UUIDs. Legacy `in-negociation` is an explicit alias candidate for `in-negotiation`. Unknown values block; never select the first stage silently. |
| `index` | Preserve relative source ordering per stage, tie-break by source ID/ordinal, then create contiguous target positions. |
| `date`, `first_seen`, `last_seen` | Parse explicitly; preserve interaction time, separately from import/system creation time. |
| `due_date`, `done_date` | due_at/completed_at; historical completion does not falsely credit the current user. |
| `has_newsletter` | Nullable boolean; preserve false. It is an imported flag, not proof of consent or authorization to send marketing. |
| `attachments`, `avatar`, `logo` | External-link metadata only in v1; report that binary content was not migrated. |
| `deal_notes.type` | Retain as legacy/source metadata where present; do not invent a supported workflow from that column. |
| Unknown fields | Preserve raw row in the staging record and emit a named warning, or block according to mapping policy. Never silently discard. |

For generic CSV, identifiers use explicit mapped fields such as `source_id`, `company_source_id`, `owner_source_id`, `contact_source_id`, `pipeline_source_id`, `stage_source_id` and JSON arrays of source IDs for multi-relations. A comma-delimited `tags` convenience parser is specific to Atomic contact CSV; do not apply it to arbitrary CSV fields. A JSON-in-cell value is parsed as data with length/depth bounds.

Case-folded email and normalized phone are **candidate matching signals**, not automatic instructions to merge contacts. Preserve multiple contacts using shared organizational emails. Normalize names for tag/company matching without assuming distinct people or businesses with similar names are the same.

Require a selected date convention and source timezone. Reject ambiguous dates unless the mapping explicitly resolves them. Dates without times remain dates. For ambiguous daylight-saving local times, require an offset or report a conflict; do not guess a fold. Strip neither precision nor negative signs silently from money. Explicit boolean mapping handles `false`, `0`, `no`, blank and null; string truthiness is forbidden.

## Validation and planning

The source adapter stages the entire bounded input before domain mutations. Entity ordering in a JSON object must not change results. Build the reference graph and process in dependency order: source-user mapping and pipeline/stage/tag/company references → contacts → deals/associations → notes/tasks. Validate all edges for the target workspace and retain source attribution.

Validation produces per-row decision `create`, `update`, `skip`, `conflict` or `blocked`, field-level issues and dependent blockers. It also resolves duplicate source IDs, invalid rows, unexpected precision, unknown enum values, missing owners, ambiguous company matches and unreachable relationships. Repeated external IDs with different content inside one file are a conflict, not last-write-wins.

A sealed plan hash includes input digest, normalized row hashes, adapter/schema revision, mapping revision, source connection, resolved target identities/versions and configuration dependencies. A changed file, mapping, referenced stage or target record invalidates the corresponding plan. Plan hashes do not grant authorization.

Default update policy is `update_if_unchanged_since_import`. When the permanent source key resolves:

1. Same source hash: skip, unless a previously incomplete relation requires a declared continuation.
2. Changed source hash and target version still equals last imported target version: eligible update using only mapped fields.
3. Changed source hash and local edits since the last import: conflict. Show source-versus-local differences.
4. Explicit overwrite requires separate operator review and recorded plan; it still obeys current authorization and optimistic concurrency.

A record archived or deleted/merged locally is not silently resurrected. Resolve aliases where appropriate, otherwise report a conflict. Missing optional source columns do not null target values unless `empty_cell_policy="explicit_null"` was deliberately selected for that field/profile.

`mode="strict"` blocks starting execution when validation has blockers. It does **not** mean a whole-file database transaction. `valid_rows_only` requires explicit operator selection, excludes rows whose required dependencies are blocked, and returns an honest partial outcome. Accepted warnings are recorded with the plan.

## Durable execution

The transfer_job and transfer_row tables persist every state transition and checkpoint. Use an existing platform durable worker/job runner for deterministic parsing/execution; implementing that adapter is a named integration milestone. Do not rely on FastAPI BackgroundTasks, a process-local queue, an open browser tab, a Tau conversation or an ephemeral pod filesystem.

An accepted commit returns 202 and a stable job UID. The worker claims a lease with an incrementing lease epoch, bounded expiry and heartbeat. Every row commit is fenced by the current lease epoch/holder, job status and absence of a cancellation request. A replacement worker cannot overlap commits from an expired worker. Reauthorize the initiating principal at start and before each bounded batch; revocation stops further work and preserves completed counts.

Each logical row operation commits the domain record/relations, source identity mapping, row checkpoint, audit event and command receipt together in the same governed statement. An ambiguous network failure is resolved via the same row command identity and source mapping. The permanent mapping is not written in a later best-effort call. Source rows do not become "committed" until their required associations have been applied; a dependency ordering scheme must make that invariant explicit.

The dataset is not globally atomic. A later row may fail after earlier rows commit. The report distinguishes committed, skipped, failed and blocked rows, and exposes a safe retry of eligible uncommitted rows under the same sealed plan. No automatic rollback deletes records that users may already have edited. A compensating rollback, if ever added, needs its own version-checked preview workflow.

Cancellation is cooperative: the current atomic row command may finish; no next row begins after cancellation is observed. Refreshing or closing the UI has no effect on worker correctness. Retry never resets committed checkpoints, changes the input of a partially applied job or manufactures a completed status from a finished HTTP request.

## Initial operating limits

These are proposed v1 limits, not measured platform capacities: 20 MiB input, 20,000 total business rows, 100,000 characters per note, 20 emails/phones/attachment links per record, 100 contact/tag associations per record, page size at most 100, bulk action at most 200 selected records, and one active mutation worker per workspace. Make them explicit configuration/constants and return meaningful size-limit errors.

Stream CSV/JSON parsing with depth/record-size bounds and a server-computed SHA-256. Enforce decompressed size limits; v1 accepts plain CSV/JSON, not arbitrary archive extraction. A failed pre-commit upload may restart from byte zero into the same job, with staged-row upserts keyed by ordinal/hash and checksum verification. This is not a claim of byte-range resumable upload. Parsing/validation must not put a 20 MiB request body or secret source content into exception logs.

Transfer operational writes do not need to change the domain mutation epoch unless they also change business rows. Their own job/lease CAS prevents worker overlap. Do not accidentally serialize harmless status polling behind the domain gate.

## Consistent exports

Portable export is a normalized business interchange format, **not a full database backup**. It contains companies, contacts, tags, pipelines, stages, deals, notes, tasks, referenced source users, selected historic/source timestamps and relationship keys. It does not export platform credentials, users/passwords, SDK bindings, audit-event internals, command receipts, import leases or binary attachments. Source metadata outside the supported values is reported, not falsely advertised as a lossless copy.

For a reproducible multi-page export through single-statement MetaTable calls, use a short-lived **workspace export fence**:

1. Acquire it by a domain-gate CAS after existing domain writes. Record job UID, epoch and expiry on the workspace.
2. All domain mutation gateways reject with `CRM_EXPORT_IN_PROGRESS` while that fence is active; readers continue.
3. Copy the chosen business rows and transitive relationship closure into durable export staging in bounded pages. Heartbeat the same fence owner/lease and check ownership before every page and finalization.
4. Finalize a manifest with row counts, format version, entity coverage and output digest only while the fence is still owned and unexpired.
5. Release the fence after staging is complete. Download streams from immutable staged output, not live tables.

If the fence expires, changes owner, or a write path can bypass it, do not publish the output as a consistent snapshot. Abort/restart the job and delete or expire its incomplete output. A TTL makes writer recovery possible; it does not make a partially copied export valid. A platform-owned snapshot/transaction facility can replace this design only after verified integration tests.

An export filtered to selected records includes all required referenced business records and reports the closure. A single-resource CSV can remain a flat report, clearly labeled as such. Never advertise a filtered CSV as a restorable full snapshot.

Portable output uses source external IDs derived from stable target UIDs for the exported system instance. Keep entity ordering deterministic. A normalized round-trip assertion compares supported business values and relationships after remapping IDs, excluding regenerated target IDs, system created/updated timestamps, receipts and audit internals. Preserve original source timestamps in their explicit fields rather than overwriting them with the transfer time.

## Files, security and retention

V1 stores only typed external-link asset metadata. The API/worker must not automatically request user-provided URLs, follow redirects into private networks, copy signed-query credentials to logs or imply that the link's contents were verified. Render links safely, and do not auto-render remote images without an explicit privacy decision. Binary attachment migration belongs to a later documented storage integration.

CSV downloads intended for spreadsheet use escape formula-leading content (`=`, `+`, `-`, `@`, tabs and leading control characters) without changing the stored data. Document the safe-export transformation; use the typed JSON portable format for exact supported-field round trips. Never blindly strip an apostrophe on subsequent import and accidentally enable a formula.

Default transfer raw-data and error-report retention is 30 days, configurable. This limits the duration of unknown-field preservation in staging; operators must export a source-preservation sidecar before expiration when long-term retention is required. Permanent source identity keys and their minimal hashes remain for idempotency. Restrict transfer rows/reports to the initiating user or existing authorized administrators, with the matching import/export permission. Archive actions are not a data-erasure policy.

No source OAuth tokens are stored in source_connection rows. One-time exported-file migration is the delivered scope. Actual recurring connectors require a separate secret store, API contract, change cursor and conflict policy and are not implied by an adapter name.

## Portable ordering and empty-workspace import

Portable deal values may carry an explicit nonnegative `position`, unlike general DealCreate/Patch. The import service orders by pipeline/stage, position and stable source identity before applying those records, then normalizes target positions. When position is omitted, use the source array order within the stage and report that rule. Live API clients cannot set arbitrary indexes through a general edit.

A new workspace is initialized by the authorized deployment task before normal API readiness. A portable import maps an exported default pipeline to the existing empty default pipeline when explicitly reviewed, rather than violating the unique default constraint. Additional source pipelines are either deliberately created by the import service as non-default pipelines or blocked/mapped; never silently collapse distinct source pipelines/stages. Reusing an existing populated pipeline requires the same conflict and ordering preview as other imports.

---

# 06 — Vite + React frontend using Command Center

## The implementation boundary

Build a Vite React/TypeScript client, not an Atomic React Admin fork with a reskinned header. Command Center supplies application chrome, layout, collection/detail/picker lifecycles, feedback, themes and delegated transport. The CRM supplies route definitions, typed resource adapters, business forms, Kanban behavior, migration workflows and application policy. No Next.js, SvelteKit, Supabase client, Django frontend or Node business API is required.

Pin the source/package pair in `sources.lock.json`. Check the installed package exports and declarations before writing component props. A repository source revision and an npm version must be proven compatible; do not assume the package name implies the same release. Use public entrypoints only. In particular, do not import another repository's `src` components, `dist` internals or unpublished shell helpers.

Install/synchronize the packaged guidance with `npx command-center-sdk skills install --path .`. This does not require the optional authenticated MCP sync lane. Project-specific instructions live in `.agents/skills/mainsequence_crm_development/`; do not add them to the pruned `.agents/skills/command-center/` namespace. Refer to the actual project skills delivered in this pack rather than replacing the SDK instructions with a second partial copy.

## Root sequence and navigation

The production root sequence is invariant:

`viewport startup gate → depth-one application navigation → ApplicationPage route`

The existing Command Center host owns global navigation, application switching, account/settings/session chrome and branding. The child has **no top bar** and no duplicate application switcher. Use `ApplicationNavigationPanelShell`, one coherent CRM work area, `presentation="auto"`, stable hrefs and application-owned route commitment. Let native modified clicks/open-in-new-tab behavior work. There is no single-item rail or third navigation level.

| Navigation ID / label | Route | Main surface | Access |
|---|---|---|---|
| `contacts` / Contacts | `/contacts` | ResourceListPage; details `/contacts/:uid` | crm.read |
| `companies` / Companies | `/companies` | ResourceListPage; details `/companies/:uid` | crm.read |
| `deals` / Deals | `/deals` | Board/list mode; details `/deals/:uid` | crm.read |
| `tasks` / Tasks | `/tasks` | ResourceListPage with open/done and due-window controls | crm.read |
| `activity` / Activity | `/activity` | Read-only ResourceListPage or card presentation | crm.read |
| `data-transfer` / Data transfer | `/data-transfer` | Transfer list, wizard and durable progress detail | Existing import/export capability |
| `settings` / Settings | `/settings` | CRM vocabulary and pipeline settings only | crm.configure |

Default entry is Contacts. Do not render disabled planned destinations. Create/edit dialogs and tag management belong to their owning destination, not a new global work area. The task-focused user guide mirrors this exact navigation. Contacts, company and deal related sections live in controlled detail tabs.

## Three startup gates

From the first frame render `ApplicationStatusScreen variant="viewport"`. Before readiness, navigation and route content must be absent from the DOM, not merely hidden behind a loader.

1. Establish a validated iframe host context and apply its theme.
2. Establish usable delegated FastAPI transport/authentication for the configured CRM API release.
3. Call `/api/crm/v1/readiness/`, then obtain the safe bootstrap/settings needed by the visible routes.

Represent producer states truthfully as pending/active/complete/error. Do not invent percentages, use a timer as readiness or mark the app ready just because a token/context object appeared. App-owned readiness polling has bounded attempts/backoff and a terminal manual retry. The transport itself retains its SDK-owned retry behavior; these are separate boundaries, not nested retries of one failed fetch.

On context/session replacement, transport loss or terminal authentication change, abort obsolete startup and route requests, unmount the shell, clear user/workspace-scoped cached records and return to the same gate. Never show one user's CRM records while connecting another user's session. Protect unsaved data from cross-session disclosure; do not persist draft PII globally in localStorage.

Standalone rendering is a separately named local/test entrypoint only. A browser test may inject a documented fake parent, mock delegated transport and fake readiness endpoint; the production build must not silently fall back to a standalone bypass or accept an arbitrary query-string user identity.

## Delegated HTTP adapter

Read C06 and the installed `/embed` declarations. The documented call shape is:

```ts
const response = await iframeClient.fetchFastApi(
  { resourceReleaseUid: configuredFastApiReleaseUid, path: "/api/crm/v1/contacts/" },
  { method: "GET", signal },
);
```

The application supplies the trusted release UID and relative route; the SDK owns the credential exchange, runtime URL resolution and required authorization/release headers. Do not put platform tokens into Vite environment variables, localStorage, route state, logs or the resource definition. Do not manually parse credentials or create an independent auth client.

Configure an exact trusted parent-origin policy, the SDK client context listener and ready handshake in the order specified by the installed embed skill. A reported host user identity can select UI state but cannot authorize backend data access. Unsubscribe/dispose listeners and abort outstanding requests on unmount.

Wrap this transport in an application-owned typed HTTP client that parses CRM errors and JSON. Adapt it using `createHttpResourceAdapter` or the actual `ResourceAdapter` interface at the installed version. Do not invent argument names; inspect declarations and compile them. Forward AbortSignal throughout. Translate `pageIndex/pageSize` to `page_index/page_size`, encode semantic filters, normalize returned rows and preserve authoritative pageInfo.

Use dedicated `discover` requests without pagination/sort. The adapter must not fetch discovery again merely because the user clicked the next page. All caches include the current principal/workspace, resource and semantic query keys. Clear or invalidate relevant list/detail/board/activity keys after confirmed mutations.

Retry classification follows the embed skill: unauthorized reacquisition is bounded; permission/origin denial is terminal; a missing route is not cold start; supported transient runtime statuses use SDK policy. Unsafe POST/PATCH replay is not enabled until command idempotency is implemented and tested. A 409 is a business conflict shown to the user, not a request to repeat automatically with a new version.

## Collection and detail screens

Use `ResourceListPage` for contacts, companies, deal list mode, tasks, activity and transfers. Use its embedded mode for related collections. It already owns header/toolbar/search/filter/result-count/selection/pagination/loading/empty/error behavior. Do not rebuild those pieces in application CSS or wrap the view in an extra card.

Resource definitions contain stable identity, labels, locally trusted column renderers and normalized adapters. Endpoint paths, auth, query caches and router effects remain in application controllers. Use the columns in spec 04 and the backend's authorized discovery order. Generic backend columns require safe value paths and data types; never evaluate render code received from an API.

For mobile set the supported adaptive presentation and primary/secondary/tertiary column importance. Use SDK cells such as `ResourceIconLabelCell` and `ResourceStatusCell` where their installed contracts fit, with CRM-owned icons/labels/semantic tone. Enable activation through the SDK resource intent and transition lifecycle; do not insert an "opening" row into the table.

Use `ResourceDetailShell` for identified records, controlled summary models, headerActions and tabs. Use embedded resource lists for relations. No second breadcrumb/summary/tab styling system. The domain content inside a tab can be custom.

### Contacts

List searches names, company, title and typed email/phone methods. Detail has **Overview**, **Notes**, **Tasks**, **Deals** and **Activity**. Overview edits names, title, company, owner, status, tags and communication methods. Add-note and add-task actions are visible when permitted. The summary displays company, owner, last interaction and open-task count. Do not display an imported newsletter flag as verified marketing consent.

Create/edit forms support multiple typed email/phone fields with accessible add/remove controls. The company/owner/tag lookup uses the SDK ResourcePicker where applicable, backed by authorized lists. Owners are existing users only. Keep source metadata in a collapsed diagnostic section visible only where appropriate, not in normal editing controls.

### Companies

Detail has **Overview**, **Contacts**, **Deals** and **Activity**. Show archive state explicitly. Company archive does not warn that all contacts will be deleted, because the target deliberately does not implement that cascade. Contacts/deals linked to an archived company remain navigable under permissions.

### Deals

Offer Board and List as subdivisions of the same Deals route, preserving the selected pipeline and filters in URL state. Detail has **Overview**, **Notes**, **Contacts** and **Activity**. Amount is entered as a decimal string with explicit currency; never run parseFloat before sending it. Expected close is a date, not a local-time timestamp. Do not total different currencies as one amount.

### Tasks and notes

Tasks expose open/done state, due-window filters, owner, required contact, and explicit Complete/Reopen. A due date does not imply automatic email delivery; v1 reminders are visible in the task list/summary. Do not add background notifications without a separately specified channel.

Notes support plain text or safely rendered sanitized Markdown, explicit occurred_at and optional source links. The current author is server-assigned. Editing text does not automatically change occurred_at or contact status. Do not auto-load imported remote images/attachments.

## Kanban implementation

Atomic A11 is the drag-intent reference; its capped queries and multi-request write algorithm are not reused. Compose the specialized board inside an ApplicationPage/ApplicationPageStack without recreating global chrome. The SDK does not need an invented CRM Kanban component: the board is application-owned domain layout, using the SDK theme and common controls.

Fetch pipeline stages, board version, counts and per-currency totals from the board endpoint. Load cards in each stage through the declared paged stage endpoint. Show `loaded / total` and an explicit Load more control; never imply that 100 loaded cards are all cards. Empty stages remain visible as valid destinations.

A move expresses `{expected_version, expected_board_version, target_stage_uid, before_deal_uid}`. Null before UID means the global end of the destination stage, not the end of the current filtered page. Relative move targets must be visible/valid. A filtered board may move before a known card or to the explicitly labeled end; it cannot infer unseen intermediate positions.

Optimistic rendering captures a rollback snapshot. On success adopt returned versions and invalidate affected board/detail data; on conflict restore the prior local state, refetch and explain that the pipeline changed. Never optimistically delete contacts or mark an import complete.

Provide a keyboard-accessible **Move deal** dialog invoking the same endpoint. On narrow/coarse-pointer layouts, use a selected-stage vertical list or List mode rather than making horizontal dragging the only way to work. All drag handles have an equivalent non-drag action, visible focus and usable touch targets.

## Merge workflow

Launch from a contact detail, pick the other contact using ResourcePicker, and request a server preview. Clearly label the survivor and the record being merged. Show differing scalar fields, combined methods/tags, relation counts, historic-date decisions and any owner/status conflicts. The user chooses among allowlisted field resolutions; unchecked fields follow the documented survivor rule.

Confirm against the returned plan hash and both versions using a single idempotent command. A stale preview requires a fresh review. Disable duplicate submissions while retaining the command key for an ambiguous transport outcome. After success route to the survivor and invalidate both contacts, related companies/deals/tasks and activity. On failure do not remove the loser or leave a partly merged local cache.

## Data transfer workflow

The visible sequence is **Source → Mapping → Review → Run → Report**. The screens are application-owned business forms within SDK pages; transfers themselves use ResourceListPage and a detail shell where appropriate.

Source chooses an explicit profile, source account connection and file. Display accepted types and configured size limits before upload. Mapping exposes column preview, source-owner resolution, company/stage references, date/timezone/currency and unknown-field/update policy. It must never ask the user for platform tokens or new-user passwords.

Review shows proposed creates/updates/skips/conflicts, dependent blockers, warning acceptance and field-level errors. The button label distinguishes strict execution from explicitly importing valid rows only. A changed mapping invalidates the displayed plan immediately. An import with unknown stages cannot be presented as ready by picking an arbitrary first column.

Run shows durable server counts, status and cancellation state, not browser loop progress. Route by job UID so refresh resumes observation. Poll with cancellation and bounded backoff; stop on terminal status. The worker does the work regardless of whether this page remains open. Retry invokes a server-controlled same-plan retry, not a new upload.

Report shows committed/skipped/failed/blocked rows, omitted binary-attachment coverage, source preservation warnings, exact exported/imported entity coverage and a safe CSV error report. Display "Partially completed" when earlier rows committed and later rows failed. Never display a green full-success state solely because the HTTP request returned 202.

## Visual rules and accessibility

Use the existing Command Center typography, semantic variables, density and surface hierarchy. Default light appearance comes from the host; support host-driven dark/light changes. Do not introduce a parallel brand palette, copy Atomic hex colors, add literal fallbacks to SDK variables or invent `--ms-*` token names.

Import the SDK theme and component styles once at entry. If Tailwind is actually used, follow the pinned skill's style ordering rather than copying Atomic configuration. Standard page gutters/cards/headers/stacks/grids come from `/layout`; only board geometry, forms and specialized business layouts are application-owned.

Every route has exactly one ApplicationPage. ResourceListPage/ResourceDetailShell are not wrapped in ApplicationCard. Custom note/forms may use a standard card; intentional full-bleed content uses the documented option. Keep user-visible errors readable, preserve focus across dialogs, respect reduced motion and avoid hover-only affordances.

Use `useCommandCenterViewport` rather than ad hoc matchMedia. Test narrow inputs at 16px and coarse-pointer controls at least 24px, no horizontal page overflow, keyboard access to every mutation, descriptive labels and visible focus. SDK geometry assertions complement screenshots; neither theme-token auditing nor "looks good on desktop" is sufficient.

## User documentation and evidence

The shipped `/docs/` is task-focused end-user help, not this engineering pack. Initialize through C15, mirror the navigation IDs above in `documentation/navigation.json`, run docs:sync/docs:check, and build the application and guide in one artifact. Expected output includes `dist/index.html` and `dist/docs/index.html`.

Keep this handoff under `engineering/crm-handoff/` in the implementing repository, outside the served guide. Verify direct nested documentation URLs, app-to-help links, mobile and desktop, no missing same-origin assets, and labels matching the actual rendered UI. Do not publish architecture diagrams, API paths, internal source IDs or deployment tokens as help pages.

---

# 07 — Implementation sequence and code-assistant tickets

The sequence is dependency-based, not a speculative time estimate. Implement a thin end-to-end tracking slice before expanding migration UI. CRM-002 is a hard integrity gate: a compilation test alone cannot substitute for a live governed operation. CRM-015 is explicitly optional.

## Working conventions

Each ticket starts with its project skill and source IDs, changes a bounded set of files, adds tests and records evidence. Never check off a ticket because a mock returned the desired JSON. Add blockers with exact API/schema/runtime evidence. Do not rewrite unrelated platform SDK code while working on an application ticket.

Suggested implementation tree is in spec 01. Keep contract test fixtures, source-lock verification and architectural decisions in engineering documentation; ship only task-focused end-user material at /docs/.

## CRM-001 — Pin and prove the source baseline
Dependencies: none. Read: T01, M09, C01, A14.

1. Record all four Git commits, package versions and lockfile integrity.
2. Run source verification against actual Git objects; resolve any line-window mismatch by symbol.
3. Install SDK-owned skills; merge project skills without editing SDK namespaces.

Completion evidence: files changed; commands/tests actually run; output summary; unresolved integration gaps; exact implementation commit.

## CRM-002 — Prove governed atomic commands and runtime bindings
Dependencies: CRM-001. Read: M02, M03, M04, M05, M08.

1. Use disposable provider-scoped MetaTables. Prove gated DML CTE + final INSERT receipt, table-permission enforcement, rollback and once-only writes.
2. Prove runtime catalog binding in a fresh process with no class cache or DDL credential.
3. Prove JSONB, Decimal, date, timezone and UUID bindings. Record exact failing payload if unsupported.

Completion evidence: files changed; commands/tests actually run; output summary; unresolved integration gaps; exact implementation commit.

## CRM-003 — Connect existing identity, policy and directory
Dependencies: CRM-001. Read: M05, M06, C06.

1. Inject trusted workspace config; fail closed when policy/directory adapters are unavailable.
2. Test two users/two workspaces and forged ownership/scope; no new auth routes or users.
3. Expose safe bootstrap/principal/readiness shapes with current capability filtering.

Completion evidence: files changed; commands/tests actually run; output summary; unresolved integration gaps; exact implementation commit.

## CRM-004 — Author MetaTable provider and schema
Dependencies: CRM-002. Read: M03, M07, M08, A02.

1. Implement the 18-table dictionary with labels/descriptions, composite scoped FKs, explicit prefixed names and checks.
2. Generate migrations using the `metatables migrations` CLI, inspect generated revisions, apply/finalize in disposable environment.
3. Verify schema upgrade and active runtime bindings; never run migrations on HTTP startup.

Completion evidence: files changed; commands/tests actually run; output summary; unresolved integration gaps; exact implementation commit.

## CRM-005 — Implement contracts, errors and repository query layer
Dependencies: CRM-003, CRM-004. Read: M02, M04, M06, C02, C16, C17.

1. Implement CRM models and canonical schema loading/fixtures including transitive references.
2. Implement safe query compiler, consistent rows+count, separate discovery and error mapper.
3. Test pagination, empty last page, unauthorized scope, invalid sort/filter and secret redaction.

Completion evidence: files changed; commands/tests actually run; output summary; unresolved integration gaps; exact implementation commit.

## CRM-006 — Deliver contacts, companies and tags vertical slice
Dependencies: CRM-005. Read: A01, A02, A04, C08, C09.

1. Implement versioned create/edit/archive/restore and joins with atomic events/receipts.
2. Wire actual SDK list/detail/form screens through delegated transport.
3. Test contact name/method validation, original boolean false, company archive non-cascade and owner mapping.

Completion evidence: files changed; commands/tests actually run; output summary; unresolved integration gaps; exact implementation commit.

## CRM-007 — Deliver notes, tasks and activity
Dependencies: CRM-006. Read: A01, A03, A04.

1. Implement source-aware note timestamps, server authorship, task completion/reopen and scoped activity.
2. Test older imported note does not lower last_seen and editing text does not fake interaction time.
3. Render linked task/note screens and history; verify counts and archived parent badges.

Completion evidence: files changed; commands/tests actually run; output summary; unresolved integration gaps; exact implementation commit.

## CRM-008 — Deliver pipeline and deal commands
Dependencies: CRM-006. Read: A10, A11, A12, A13.

1. Implement pipeline/stage settings, board versions, decimal money, per-currency totals and all-row move command.
2. Test 250+ cards per stage, filtered board, same/cross-stage moves, create/archive/restore and stale versions.
3. Build list/board/detail and keyboard Move action without copying client-side multi-write algorithm.

Completion evidence: files changed; commands/tests actually run; output summary; unresolved integration gaps; exact implementation commit.

## CRM-009 — Deliver safe contact merge
Dependencies: CRM-007, CRM-008. Read: A05, A06, A07, A15.

1. Implement preview fingerprint, explicit field resolutions, association reparenting, redirects and source-map updates atomically.
2. Test 2,000+ tasks/notes, overlapping tags/deal links, self/cross-workspace merge, concurrent edits and failure rollback.
3. Complete preview/review/confirmation UI and cache invalidation; preserve false and historic authors.

Completion evidence: files changed; commands/tests actually run; output summary; unresolved integration gaps; exact implementation commit.

## CRM-010 — Implement staged adapters and sealed plans
Dependencies: CRM-007, CRM-008. Read: A08, A09, A10, A12.

1. Implement all five named input profiles, server staging and schema/date/boolean/money/reference validation.
2. Persist source identities and owner/stage mappings, raw-field warnings and deterministic plan hashes.
3. Run synthetic Atomic/generic/portable fixtures, duplicate IDs and values above JavaScript safe integer.

Completion evidence: files changed; commands/tests actually run; output summary; unresolved integration gaps; exact implementation commit.

## CRM-011 — Connect durable transfer execution
Dependencies: CRM-010, CRM-002. Read: M02, M06.

1. Integrate the existing deterministic platform worker API; no in-memory/background-only queue.
2. Implement lease epochs, cooperative cancellation, per-row atomic checkpoint/source map and reauthorization.
3. Kill/restart workers before/after commit and verify rerun creates no duplicates; report true partial states.

Completion evidence: files changed; commands/tests actually run; output summary; unresolved integration gaps; exact implementation commit.

## CRM-012 — Deliver consistent portable and CSV exports
Dependencies: CRM-011. Read: A02, A04.

1. Implement workspace export fence with expiry/ownership checks and durable staged output.
2. Prove writes are blocked while copying and expired fence invalidates incomplete export.
3. Validate normalized business round trip, transitive relationship closure and formula-safe CSV.

Completion evidence: files changed; commands/tests actually run; output summary; unresolved integration gaps; exact implementation commit.

## CRM-013 — Complete embedded shell and all transfer screens
Dependencies: CRM-006, CRM-011, CRM-012. Read: C05, C06, C07, C10, C13.

1. Verify first-frame three-gate startup and reconnect unmount; no child top bar or auth fallback.
2. Complete source/mapping/review/run/report and user-friendly errors with SDK surfaces.
3. Test refresh-to-resume, actor change, route cancellation and unsafe-method retry behavior.

Completion evidence: files changed; commands/tests actually run; output summary; unresolved integration gaps; exact implementation commit.

## CRM-014 — Ship documentation, accessibility and release evidence
Dependencies: CRM-009, CRM-013. Read: C11, C12, C15, M06.

1. Run canonical fixture/HTTP tests, theme audit, layout/shell browser verifiers and the full acceptance matrix.
2. Build end-user docs and app in one artifact; test nested routes and both themes.
3. Release exact tested commit only with user-authorized deployment; record image/resource/release and post-deploy tests.

Completion evidence: files changed; commands/tests actually run; output summary; unresolved integration gaps; exact implementation commit.

## CRM-015 — Optional Tau assistance, after the CRM works
Dependencies: CRM-014. Read: T01, T02, T03, T04, T05.

1. Add a separate thin Tau app only for a specifically requested assistant workflow.
2. Route tools through the same authorized CRM command services; no SQL/credential bypass.
3. Test confirmation, cancellation and tool-result safety; CRUD/import remain usable when Tau is off.

Completion evidence: files changed; commands/tests actually run; output summary; unresolved integration gaps; exact implementation commit.

## Acceptance boundaries

A successful basic tracking demo does not waive merge/import integrity. Conversely, a platform integration gap does not require building a replacement authentication service or replacing MetaTables with a private database. Preserve the agreed architecture and report the narrow failing capability.

The implementing assistant should begin with CRM-001/002/003 in a disposable environment and then deliver CRM-006 as the first visible vertical slice. The final release requires all non-optional tickets and their evidence.

---

# 08 — Verification and acceptance

The table is a required implementation test plan. Only local pack checks listed in verification/REPORT.md were executed while preparing this handoff. No item below is implicitly marked passed.

| ID | Area | Required assertion | Environment |
|---|---|---|---|
| SRC-01 | Source pins | All pinned Git objects and known blob SHAs resolve; package versions/exports match; line hints resolve to actual symbols. | checkout |
| CON-01 | Canonical contracts | All manifest-indexed valid fixtures accepted and invalid fixtures rejected with Draft 2020-12 plus format checking; transitive refs resolve. | checkout |
| CON-02 | HTTP boundary | Serialized responses, not just Pydantic instances, conform; route catalogue and OpenAPI agree; SDK runtime invariants also tested. | integration |
| AUTH-01 | Existing auth | Missing user state fails; existing human UID is used; process credentials/owner/release UID cannot substitute for caller. | integration |
| AUTH-02 | Workspace isolation | Wrong-workspace ID in read, FK, merge, export, discovery or bulk selection never leaks rows/counts or permits mutation. | integration |
| DB-01 | Atomic transport | DML CTE with final receipt INSERT executes once, write permissions enforced on every touched table, intentional constraint failure rolls back every table. | live-platform |
| DB-02 | Concurrency | Two commands with same epoch produce one successful gate; stale entity version is never silently retried into an overwrite. | live-platform |
| DB-03 | Unknown outcome | Disconnect after commit then replay same key returns original response; different payload same key conflicts; concurrent same key creates one entity/event. | live-platform |
| DB-04 | Migration/bindings | CLI creates/reserves/finalizes correct provider scope; a fresh API process resolves active physical bindings without direct registration or secrets. | live-platform |
| CRM-01 | Basic tracking | Create company/contact/tag/deal/task/note; relations and counts correct; archive does not cascade; patch omission differs from explicit null. | integration |
| CRM-02 | Author/time | Live note actor cannot be forged; false stays false; older note does not lower last_seen; task completion/reopen explicit; timezone date boundaries tested. | integration |
| CRM-03 | Board scale | 250+ cards per stage and filtered view; source/destination ordering correct, no hidden cap, decimal 4500.50 preserved, currencies not mixed. | integration |
| CRM-04 | Merge scale | 2,000+ tasks/notes and overlapping tags/deal links; all moved once; failure fully rolls back; old URL redirects only after authorization. | live-platform |
| IMP-01 | Profile boundaries | Atomic legacy JSON rejects unsupported deals claim; raw/CSV/portable profiles distinguish shapes; no imported users created. | unit+integration |
| IMP-02 | Data safety | Large numeric source ID retained as string; false/zero/null distinct; unknown fields reported; ambiguous dates/stages/owners block; no URL fetch. | unit+integration |
| IMP-03 | Replay/conflict | Identical file rerun adds zero records; changed source updates only eligible unmodified targets; local edits and repeated conflicting source IDs require review. | integration |
| IMP-04 | Worker durability | Restart before/after row commit; checkpoints/source IDs agree; expired worker fenced; revoked initiator stops; cancellation leaves accurate counts. | live-platform |
| EXP-01 | Consistency | Mutation gate blocks writes during fenced copy; expired/stolen fence aborts publication; output digest/counts verified. | live-platform |
| EXP-02 | Round trip | Portable export reimport matches supported normalized values/relationships after ID remap; unsafe spreadsheet formulas escaped in CSV reports. | integration |
| UI-01 | Startup shell | First frame status screen; nav/router absent until all three gates; reconnect/actor replacement clears cache and re-gates; depth one, no topbar. | browser |
| UI-02 | Transport | Invalid origin denied; bounded401 handling;403 terminal;404 not coldstart; no double retry; POST/PATCH replay uses same idempotency key only. | browser |
| UI-03 | SDK lifecycle | List/detail/picker loading, errors, empty, pagination, discovery cancellation, activation and bulk refresh use owning SDK surfaces. | browser |
| UI-04 | Responsive/a11y | SDK shell/layout assertions at required matrix, light/dark, coarse pointer, keyboard move, visible focus, no overflow, reduced motion. | browser |
| DOC-01 | Shipped help | App plus docs built together, navigation matches, all/nested docs links work directly, no engineering secrets/docs published. | browser |
| REL-01 | Release evidence | Exact tested commit/image/resource/release recorded, deployed contracts and actual embedded flow pass after authorized deployment. | deployed |

## Test fixtures and oracles

Fixtures in this pack are synthetic and safe to commit. Validate schema shape separately from semantic rules and live persistence. A schema-valid unknown stage UUID still fails referential authorization. A mock transaction returning success does not establish DB-01. Never use real client contacts or emails in public fixtures.

For migration normalization, compare canonical data after sorting stable arrays and remapping target IDs. Preserve original display values separately from matching keys. Do not use wall-clock-dependent tests without an injected clock. Test Europe/Vienna DST boundaries and explicit offsets, plus multiple currencies without invented FX.

For atomic operations, use separate database connections and barriers to create deterministic races; inject failure after each logical write phase. Confirm every table and event/receipt/source mapping is unchanged after a failed statement. Verify SQL is submitted once for writes.

## Browser matrix

Run the public shell verifier in startup and ready phase with depth one. Run the public layout verifier at its default matrix: 320×568, 375×812, 812×375, 768×1024 coarse pointer, and 1024×768, 1280×800 fine pointer. Configure hasTouch/isMobile where required. Test dark and light presets, loaded/loading/error/empty/dense/long-label states. Theme audit is a separate required check.

Keep API errors visible and actionable; test a stale form retains entered values, a failed board move restores position, stale merge preview requires review, and a page refresh observes the same import job.

## Release stop conditions

Do not release mutation features if governed all-or-nothing execution, caller policy, fresh-process binding, source-ID checkpoint atomicity or export-fence enforcement is unproven. Do not release the UI with a standalone production auth bypass, manual token handling, missing docs artifact or failed SDK geometry checks. Record the exact narrow blocker and the evidence needed to clear it.

---

# 09 — Tau PR #37 and the optional assistant lane

## What was actually reviewed

PR #37's merged snapshot is `9722b6f98686b09b8d82cc09870b75b5a30f91a6`. The patch changes release workflow/comments, release documentation and the package version/lock to 1.2.8. It is not the implementation of MetaTables. The handoff therefore pins that Tau runtime separately from `mainsequence` 8.1.21, which owns the inspected data and API contracts.

All four SDK skills were read: repository integration, project customization, local development and A2A runtime adapter (T02–T05). The separation they establish matters even when no agent is initially deployed.

## Keep the CRM independent

Contacts, deals, tasks, merge, imports and exports are deterministic application operations. They must work without a model provider, an AgentSession, a Tau process or a conversation transcript. Do not put migration checkpoints in an agent's working tree or ask an LLM to enforce referential integrity.

When an assistant is explicitly added later, create a separate thin runtime using the documented `ms_tau_sdk.create_app` integration. Keep business logic in the shared CRM service layer/API, not in a forked Tau router. The runtime can suggest a follow-up, explain a migration validation report or draft a mapping proposal; the same typed contracts and permissions govern execution.

## Coding skills versus runtime skills

`.agents/skills/mainsequence_crm_development/` in this pack teaches a **coding assistant** how to implement the application. `.agents/skills/ms_tau_sdk/` is SDK-owned coding guidance. `.tau/skills/` is an optional **runtime assistant** skill surface. These directories are not interchangeable.

Synchronize Tau's own skills with its documented CLI in the optional runtime repository. Preserve the project's existing AGENTS.md routing and markers. Do not overwrite SDK-owned files or transplant Atomic's own agent orchestrator as the application's agent runtime.

A runtime CRM skill must state its business task, authorized read tools, typed mutation tools, confirmation boundary and success/error interpretation. It must never embed bearer credentials, lease tokens, a fabricated user identity or a direct database connection. Before destructive or externally consequential mutations, follow the actual user authorization/confirmation requirements; an LLM proposal is not an approved import plan.

## A2A boundaries

The platform owns discovery, authorization, AgentSession/AgentTask lifecycle and caller-session proof validation. Tau owns catalog projection and translation between runtime events and the validated platform protocol. Use the projected canonical A2A tools when necessary; do not reimplement the protocol inside the CRM or infer authorization from rendered tool names.

Caller-session proof is private runtime metadata and must not enter model-visible arguments, logs or persisted CRM records. Local Tau mode is not a fabricated deployed AgentSession. A2A and model access may remain real network dependencies in local development; local does not mean offline.

## Optional acceptance

Add Tau only after the core release is verified. Test that tools call the same authorized services, unsafe writes require appropriate confirmation, cancellation is propagated, errors are safe, and CRM availability is unaffected when the runtime is disabled. This pack does not create an Agent, session, model credential or A2A deployment.

---

# 10 — Explicit integration gaps, risks and evidence required

This is a detailed implementation specification, not a claim that the inspected platform has already passed the application's integration tests. The following gaps are narrow, actionable and deliberately not filled with invented SDK APIs.

| Gap | Evidence needed | Until resolved |
|---|---|---|
| Governed DML CTE transaction shape | Live disposable-provider tests of permission-checked writes to every touched table, final INSERT receipt, rollback, operation classification and once-only execution | Do not release mutations relying on atomicity. Produce an exact platform capability handoff if rejected. |
| Runtime catalog binding in a fresh process | Verified existing deployment resolver or trusted finalized binding artifact; active status, authored name, schema and provider revision validation | Fail CRM readiness, not implicit .register() or a private class-binding call. |
| Existing policy/directory integration | Actual application/platform APIs mapping the proposed CRM capabilities to the authenticated human/workspace | Fail closed. Do not add a local User/Role system or assume everyone with a token is an admin. |
| Durable worker dispatch | Actual platform job runner contract and deployment evidence for a deterministic worker with persistent checkpoints | Stage/validate files may be developed; do not claim reliable accepted background execution. |
| Source-vs-npm package parity | Locked package integrity plus the required public exports/contracts/skills from the selected commit | Resolve drift explicitly; don't code to unreleased declarations. |
| Large-file/output storage and performance | Bounded 20 MiB/20k-row tests, timeout behavior, staging retention and output generation memory measurements | Enforce stated v1 limits and report unsupported sizes; no unbounded memory promises. |
| Binary attachments / live CRM connectors | A separate authorized object-store or source API contract, secrets boundary and migration tests | External-link metadata and exported-file migration only. |

The broad MetaTable skill contains some older shape-hash and migration wording that conflicts with the current dedicated migration reference and implementation. For the pinned version, the authored SQLAlchemy table name remains physical binding, the hash is an optional utility, direct platform-managed registration is guarded, and provider CLI migration owns schema lifecycle. Record that resolution; do not import stale snippets into generated application code.

A single-workspace mutation gate is an intentional initial concurrency tradeoff. It requires every CRM integration to use the governed command path. Unauthorized direct table writes are outside its concurrency proof. Load-test acceptable write throughput before production; do not advertise a throughput figure without measurements.

Strict import validation is not a whole-file transaction. Per-row durable commits and clear partial outcomes are part of the product contract. Portable JSON preserves the declared normalized business model, not every upstream plugin field, email body, audit event or binary file. Unknown raw fields expire under the documented retention policy unless exported to a preservation sidecar.

The source references are pinned and code-reading regions were inspected through GitHub. No entire-repository checkout was available in this preparation environment, so the provided source-verification script must run against actual checkouts to prove every blob/range. All four Tau skills and the listed frontend/backend skills were reviewed; this is not a claim of exhaustive review of every file in all four repositories.

A completed implementation reports each integration gate with commands, actual results, tested commit and environment. An unexecuted test remains unexecuted; do not promote "specified", "compiled" or "mocked" into "verified in Main Sequence".

---

# Pinned source map

All source links are immutable commit links. `A` = Atomic, `M` = Main Sequence SDK, `T` = Tau, `C` = Command Center. These are code reading hints, not instructions to copy whole frameworks.

| ID | Source and reviewed window | What to inspect | Port instruction |
|---|---|---|---|
| A01 | [src/components/atomic-crm/types.ts](https://github.com/marmelab/atomic-crm/blob/625c221d1f3adc442298d9a8cea3af02397dc125/src/components/atomic-crm/types.ts#L1-L177)<br>L1–L177 | Company, Contact, notes, Deal, Tag and Task type declarations. | Translate public IDs to UUIDs; sales_id to existing owner/author UID; do not port user/password models. |
| A02 | [supabase/schemas/01_tables.sql](https://github.com/marmelab/atomic-crm/blob/625c221d1f3adc442298d9a8cea3af02397dc125/supabase/schemas/01_tables.sql#L1-L130)<br>L1–L130; L140–L188 | Physical types, nullability and destructive FK cascades. | Use as evidence, not DDL to run. Amount is bigint here; target Decimal+currency is an intentional improvement. Archive instead of company cascades. |
| A03 | [supabase/schemas/02_functions.sql](https://github.com/marmelab/atomic-crm/blob/625c221d1f3adc442298d9a8cea3af02397dc125/supabase/schemas/02_functions.sql#L1-L175)<br>L1–L175; L175–L320 | Contact-note last_seen side effect; avatar network lookups; legacy SQL merge. | Port last_seen=max(existing,note time); omit database HTTP enrichment and all user triggers. |
| A04 | [supabase/schemas/03_views.sql](https://github.com/marmelab/atomic-crm/blob/625c221d1f3adc442298d9a8cea3af02397dc125/supabase/schemas/03_views.sql#L1-L72)<br>L1–L72; L74–L128 | Derived activity union, company counts and open-task counts. | Implement scoped SQL projections; activity is not an upstream immutable audit log. |
| A05 | [src/components/atomic-crm/providers/supabase/dataProvider.ts](https://github.com/marmelab/atomic-crm/blob/625c221d1f3adc442298d9a8cea3af02397dc125/src/components/atomic-crm/providers/supabase/dataProvider.ts#L1-L100)<br>L1–L100; L185–L260; L261–L430 | Summary routing, unarchive, merge dispatch, search, upload lifecycle. | Replace provider with Command Center adapter; move business rules to FastAPI; omit auth/user operations and arbitrary URL ingestion. |
| A06 | [supabase/functions/merge_contacts/index.ts](https://github.com/marmelab/atomic-crm/blob/625c221d1f3adc442298d9a8cea3af02397dc125/supabase/functions/merge_contacts/index.ts#L1-L80)<br>L1–L80; L82–L166 | Production mergeContactData and transactional mergeContacts. | Preserve atomicity and all associations; do not translate to independent HTTP writes. |
| A07 | [src/components/atomic-crm/providers/commons/mergeContacts.ts](https://github.com/marmelab/atomic-crm/blob/625c221d1f3adc442298d9a8cea3af02397dc125/src/components/atomic-crm/providers/commons/mergeContacts.ts#L1-L100)<br>L1–L100; L101–L177 | Demo/common merge, perPage 1000 and Promise.all. | Useful behavior reference only; not the production transaction authority. Remove truncation and partial-write behavior. |
| A08 | [src/components/atomic-crm/misc/useImportFromJson.ts](https://github.com/marmelab/atomic-crm/blob/625c221d1f3adc442298d9a8cea3af02397dc125/src/components/atomic-crm/misc/useImportFromJson.ts#L1-L320)<br>L1–L320; L321–L650; L651–L780 | Legacy JSON importer; TYPES, ID maps, streaming paths and failure lists. | Supported legacy keys are sales, companies, contacts, notes, tasks only. Map users, never create them. Add distinct portable format for deals/deal notes. |
| A09 | [src/components/atomic-crm/contacts/useContactImport.tsx](https://github.com/marmelab/atomic-crm/blob/625c221d1f3adc442298d9a8cea3af02397dc125/src/components/atomic-crm/contacts/useContactImport.tsx#L1-L30)<br>L1–L30; L55–L130 | ContactImportSchema, processBatch and comma-separated tags. | Preserve multiple typed methods; explicitly parse booleans/dates; retain unknown columns as source data. |
| A10 | [src/components/atomic-crm/dataImport/useDealImport.ts](https://github.com/marmelab/atomic-crm/blob/625c221d1f3adc442298d9a8cea3af02397dc125/src/components/atomic-crm/dataImport/useDealImport.ts#L1-L78)<br>L1–L78; L79–L129 | Deal CSV mapping, first-stage fallback, integer amount and appended indexes. | Reject unmapped stages; use decimal amount; preserve deterministic order with backend move commands. |
| A11 | [src/components/atomic-crm/deals/DealListContent.tsx](https://github.com/marmelab/atomic-crm/blob/625c221d1f3adc442298d9a8cea3af02397dc125/src/components/atomic-crm/deals/DealListContent.tsx#L1-L85)<br>L1–L85; L87–L230 | onDragEnd, updateDealStageLocal, updateDealStage. | Keep drag intent, not capped 100-row reordering or multiple client writes; custom board inside SDK page. |
| A12 | [src/components/atomic-crm/root/ConfigurationContext.tsx](https://github.com/marmelab/atomic-crm/blob/625c221d1f3adc442298d9a8cea3af02397dc125/src/components/atomic-crm/root/ConfigurationContext.tsx#L1-L30)<br>L1–L30 | Configuration vocabulary and global currency. | Migrate configured values, not only defaults; move application title/logos/theme to host. |
| A13 | [src/components/atomic-crm/root/defaultConfiguration.ts](https://github.com/marmelab/atomic-crm/blob/625c221d1f3adc442298d9a8cea3af02397dc125/src/components/atomic-crm/root/defaultConfiguration.ts#L1-L70)<br>L1–L70 | Default stage key in-negociation; USD, note statuses and task types. | Map legacy stage typo explicitly; preserve configured source currency instead of guessing it. |
| A14 | [LICENSE.md](https://github.com/marmelab/atomic-crm/blob/625c221d1f3adc442298d9a8cea3af02397dc125/LICENSE.md#L1-L20)<br>L1–L20 | MIT license notice. | Retain notice for copied/adapted portions; review third-party dependencies separately. |
| A15 | [supabase/migrations/20260115150819_snake_case_renaming.sql](https://github.com/marmelab/atomic-crm/blob/625c221d1f3adc442298d9a8cea3af02397dc125/supabase/migrations/20260115150819_snake_case_renaming.sql#L1-L42)<br>L1–L42; L133–L150 | Historical SQL merge differs from edge function on first_seen. | Production call site A05/A06 is behavior authority; target uses earliest first_seen deliberately. |
| M01 | [docs/knowledge/meta_tables/index.md](https://github.com/mainsequence-sdk/mainsequence-sdk/blob/44ccf4d0fa37d2c3830ba3bb0ec931e502807da0/docs/knowledge/meta_tables/index.md)<br>whole document / named symbol | MetaTable catalog boundary, authored names and SQLAlchemy contracts. | Mutable CRM data uses regular PlatformManagedMetaTable, not time-indexed producers. |
| M02 | [docs/knowledge/meta_tables/compiled_sql.md](https://github.com/mainsequence-sdk/mainsequence-sdk/blob/44ccf4d0fa37d2c3830ba3bb0ec931e502807da0/docs/knowledge/meta_tables/compiled_sql.md)<br>whole document / named symbol | compile_sqlalchemy_statement, build_operation and execute_operation. | One governed statement; all scoped tables; no invented transaction API. |
| M03 | [docs/knowledge/meta_tables/migrations.md](https://github.com/mainsequence-sdk/mainsequence-sdk/blob/44ccf4d0fa37d2c3830ba3bb0ec931e502807da0/docs/knowledge/meta_tables/migrations.md)<br>whole document / named symbol | Provider scaffold/reserve/Alembic/finalize lifecycle. | CLI owns provisioning; revision is not application-table provisioning; no migrations in HTTP startup. |
| M04 | [docs/knowledge/meta_tables/api.md](https://github.com/mainsequence-sdk/mainsequence-sdk/blob/44ccf4d0fa37d2c3830ba3bb0ec931e502807da0/docs/knowledge/meta_tables/api.md#L250-L385)<br>L250–L385 | Governed SQL response, pagination and DataSource capabilities. | Interpret rows/truncated/row_count correctly; runtime has no DB credential fallback. |
| M05 | [docs/knowledge/fastapi/index.md](https://github.com/mainsequence-sdk/mainsequence-sdk/blob/44ccf4d0fa37d2c3830ba3bb0ec931e502807da0/docs/knowledge/fastapi/index.md)<br>whole document / named symbol | request.state.user_uid is authenticated human; minimal user projection. | Consume injected state; no user_id, JWT parser, login or extra auth middleware. |
| M06 | [agent_scaffold/skills/application_surfaces/api_surfaces/SKILL.md](https://github.com/mainsequence-sdk/mainsequence-sdk/blob/44ccf4d0fa37d2c3830ba3bb0ec931e502807da0/agent_scaffold/skills/application_surfaces/api_surfaces/SKILL.md)<br>whole document / named symbol | Per-endpoint contract authority, tests and release lifecycle. | Select exact CC schema or explicitly application-owned route; test actual HTTP serialization. |
| M07 | [agent_scaffold/skills/data_publishing/meta_table_migrations/SKILL.md](https://github.com/mainsequence-sdk/mainsequence-sdk/blob/44ccf4d0fa37d2c3830ba3bb0ec931e502807da0/agent_scaffold/skills/data_publishing/meta_table_migrations/SKILL.md)<br>whole document / named symbol | Migration-first platform-managed/Alembic-managed models. | Use SDK CLI and provider model scope; never direct .register() or custom migration operation formats. |
| M08 | [mainsequence/meta_tables/sqlalchemy_contracts.py](https://github.com/mainsequence-sdk/mainsequence-sdk/blob/44ccf4d0fa37d2c3830ba3bb0ec931e502807da0/mainsequence/meta_tables/sqlalchemy_contracts.py#L60-L120)<br>L60–L120; L160–L305 | Guard against direct registration; optional fingerprint; binding getters. | Runtime registry holds verified catalog UID/name mapping separately; do not call private _bind_meta_table or mutate classes. |
| M09 | [pyproject.toml](https://github.com/mainsequence-sdk/mainsequence-sdk/blob/44ccf4d0fa37d2c3830ba3bb0ec931e502807da0/pyproject.toml#L1-L50)<br>L1–L50 | Version 8.1.21, Python >=3.13 and proprietary platform SDK license. | Pin dependency and lockfile; do not describe entire delivered stack as MIT. |
| M10 | [agent_scaffold/skills/data_publishing/meta_tables/SKILL.md](https://github.com/mainsequence-sdk/mainsequence-sdk/blob/44ccf4d0fa37d2c3830ba3bb0ec931e502807da0/agent_scaffold/skills/data_publishing/meta_tables/SKILL.md)<br>whole document / named symbol | MetaTable skill including descriptive metadata requirements and some stale migration/hash wording. | Read together with M03/M07/M08; resolve contradictions explicitly, not by copying stale examples. |
| T01 | [README.md](https://github.com/mainsequence-sdk/ms-tau-sdk/blob/9722b6f98686b09b8d82cc09870b75b5a30f91a6/README.md)<br>whole document / named symbol | Runtime package, CLI and skills synchronization. | Optional agent lane; not a MetaTable implementation or replacement for the mainsequence package. |
| T02 | [src/ms_tau_sdk/agent_skills/tau_repository_integration/SKILL.md](https://github.com/mainsequence-sdk/ms-tau-sdk/blob/9722b6f98686b09b8d82cc09870b75b5a30f91a6/src/ms_tau_sdk/agent_skills/tau_repository_integration/SKILL.md)<br>whole document / named symbol | Thin create_app integration; explicit skill sync. | Delegate to this SDK skill only for optional Tau work; preserve proof, authorization, cancellation and secret boundaries. |
| T03 | [src/ms_tau_sdk/agent_skills/tau_project_customization/SKILL.md](https://github.com/mainsequence-sdk/ms-tau-sdk/blob/9722b6f98686b09b8d82cc09870b75b5a30f91a6/src/ms_tau_sdk/agent_skills/tau_project_customization/SKILL.md)<br>whole document / named symbol | Runtime .tau skills versus coding-assistant .agents skills. | Delegate to this SDK skill only for optional Tau work; preserve proof, authorization, cancellation and secret boundaries. |
| T04 | [src/ms_tau_sdk/agent_skills/tau_local_development/SKILL.md](https://github.com/mainsequence-sdk/ms-tau-sdk/blob/9722b6f98686b09b8d82cc09870b75b5a30f91a6/src/ms_tau_sdk/agent_skills/tau_local_development/SKILL.md)<br>whole document / named symbol | Local runtime readiness and real provider/MCP access. | Delegate to this SDK skill only for optional Tau work; preserve proof, authorization, cancellation and secret boundaries. |
| T05 | [src/ms_tau_sdk/agent_skills/tau_a2a_runtime_adapter/SKILL.md](https://github.com/mainsequence-sdk/ms-tau-sdk/blob/9722b6f98686b09b8d82cc09870b75b5a30f91a6/src/ms_tau_sdk/agent_skills/tau_a2a_runtime_adapter/SKILL.md)<br>whole document / named symbol | Platform-owned A2A authorization and task lifecycle. | Delegate to this SDK skill only for optional Tau work; preserve proof, authorization, cancellation and secret boundaries. |
| C01 | [command-center-sdk/package.json](https://github.com/mainsequence-sdk/command-center-sdk/blob/1f6bd12100235409ec4163f196cdad411234612a/command-center-sdk/package.json#L1-L108)<br>L1–L108 | Package 0.4.1 and public exports. | Use explicit public imports, not repository internals. |
| C02 | [command-center-sdk/contracts/manifest.json](https://github.com/mainsequence-sdk/command-center-sdk/blob/1f6bd12100235409ec4163f196cdad411234612a/command-center-sdk/contracts/manifest.json)<br>whole document / named symbol | Schema IDs, roles and all indexed valid/invalid fixtures. | Load canonical files at this pin; never fork or silently widen them. |
| C03 | [command-center-sdk/agent_scaffold/README.md](https://github.com/mainsequence-sdk/command-center-sdk/blob/1f6bd12100235409ec4163f196cdad411234612a/command-center-sdk/agent_scaffold/README.md)<br>whole document / named symbol | Managed namespace pruning and install versus sync. | Project skills belong in .agents/skills/mainsequence_crm_development, outside SDK namespaces. |
| C04 | [command-center-sdk/docs/README.md](https://github.com/mainsequence-sdk/command-center-sdk/blob/1f6bd12100235409ec4163f196cdad411234612a/command-center-sdk/docs/README.md)<br>whole document / named symbol | Public component ownership and task-to-skill map. | Route frontend work through matching installed skill. |
| C05 | [command-center-sdk/agent_scaffold/skills/general/build-command-center-application/SKILL.md](https://github.com/mainsequence-sdk/command-center-sdk/blob/1f6bd12100235409ec4163f196cdad411234612a/command-center-sdk/agent_scaffold/skills/general/build-command-center-application/SKILL.md)<br>whole document / named symbol | general/build-command-center-application | Use the pinned/installed canonical skill; CRM additions belong in the separate project skill namespace. |
| C06 | [command-center-sdk/agent_scaffold/skills/embed/integrate-static-site-iframe/SKILL.md](https://github.com/mainsequence-sdk/command-center-sdk/blob/1f6bd12100235409ec4163f196cdad411234612a/command-center-sdk/agent_scaffold/skills/embed/integrate-static-site-iframe/SKILL.md)<br>whole document / named symbol | embed/integrate-static-site-iframe | Use the pinned/installed canonical skill; CRM additions belong in the separate project skill namespace. |
| C07 | [command-center-sdk/agent_scaffold/skills/navigation/compose-command-center-application-shell/SKILL.md](https://github.com/mainsequence-sdk/command-center-sdk/blob/1f6bd12100235409ec4163f196cdad411234612a/command-center-sdk/agent_scaffold/skills/navigation/compose-command-center-application-shell/SKILL.md)<br>whole document / named symbol | navigation/compose-command-center-application-shell | Use the pinned/installed canonical skill; CRM additions belong in the separate project skill namespace. |
| C08 | [command-center-sdk/agent_scaffold/skills/views/build-resource-list/SKILL.md](https://github.com/mainsequence-sdk/command-center-sdk/blob/1f6bd12100235409ec4163f196cdad411234612a/command-center-sdk/agent_scaffold/skills/views/build-resource-list/SKILL.md)<br>whole document / named symbol | views/build-resource-list | Use the pinned/installed canonical skill; CRM additions belong in the separate project skill namespace. |
| C09 | [command-center-sdk/agent_scaffold/skills/views/build-resource-detail/SKILL.md](https://github.com/mainsequence-sdk/command-center-sdk/blob/1f6bd12100235409ec4163f196cdad411234612a/command-center-sdk/agent_scaffold/skills/views/build-resource-detail/SKILL.md)<br>whole document / named symbol | views/build-resource-detail | Use the pinned/installed canonical skill; CRM additions belong in the separate project skill namespace. |
| C10 | [command-center-sdk/agent_scaffold/skills/resource/adapt-resource-backend/SKILL.md](https://github.com/mainsequence-sdk/command-center-sdk/blob/1f6bd12100235409ec4163f196cdad411234612a/command-center-sdk/agent_scaffold/skills/resource/adapt-resource-backend/SKILL.md)<br>whole document / named symbol | resource/adapt-resource-backend | Use the pinned/installed canonical skill; CRM additions belong in the separate project skill namespace. |
| C11 | [command-center-sdk/agent_scaffold/skills/layout/compose-command-center-page/SKILL.md](https://github.com/mainsequence-sdk/command-center-sdk/blob/1f6bd12100235409ec4163f196cdad411234612a/command-center-sdk/agent_scaffold/skills/layout/compose-command-center-page/SKILL.md)<br>whole document / named symbol | layout/compose-command-center-page | Use the pinned/installed canonical skill; CRM additions belong in the separate project skill namespace. |
| C12 | [command-center-sdk/agent_scaffold/skills/theme/theme-command-center-app/SKILL.md](https://github.com/mainsequence-sdk/command-center-sdk/blob/1f6bd12100235409ec4163f196cdad411234612a/command-center-sdk/agent_scaffold/skills/theme/theme-command-center-app/SKILL.md)<br>whole document / named symbol | theme/theme-command-center-app | Use the pinned/installed canonical skill; CRM additions belong in the separate project skill namespace. |
| C13 | [command-center-sdk/agent_scaffold/skills/feedback/build-application-loading-flow/SKILL.md](https://github.com/mainsequence-sdk/command-center-sdk/blob/1f6bd12100235409ec4163f196cdad411234612a/command-center-sdk/agent_scaffold/skills/feedback/build-application-loading-flow/SKILL.md)<br>whole document / named symbol | feedback/build-application-loading-flow | Use the pinned/installed canonical skill; CRM additions belong in the separate project skill namespace. |
| C14 | [command-center-sdk/agent_scaffold/skills/contracts/implement-bulk-actions-contract/SKILL.md](https://github.com/mainsequence-sdk/command-center-sdk/blob/1f6bd12100235409ec4163f196cdad411234612a/command-center-sdk/agent_scaffold/skills/contracts/implement-bulk-actions-contract/SKILL.md)<br>whole document / named symbol | contracts/implement-bulk-actions-contract | Use the pinned/installed canonical skill; CRM additions belong in the separate project skill namespace. |
| C15 | [command-center-sdk/agent_scaffold/skills/documentation/document-command-center-application/SKILL.md](https://github.com/mainsequence-sdk/command-center-sdk/blob/1f6bd12100235409ec4163f196cdad411234612a/command-center-sdk/agent_scaffold/skills/documentation/document-command-center-application/SKILL.md)<br>whole document / named symbol | documentation/document-command-center-application | Use the pinned/installed canonical skill; CRM additions belong in the separate project skill namespace. |
| C16 | [command-center-sdk/contracts/schemas/resource-collection-v1.schema.json](https://github.com/mainsequence-sdk/command-center-sdk/blob/1f6bd12100235409ec4163f196cdad411234612a/command-center-sdk/contracts/schemas/resource-collection-v1.schema.json)<br>whole document / named symbol | resource-collection-v1 | Canonical schema remains external. Validate fixture catalogue and application HTTP output against it. |
| C17 | [command-center-sdk/contracts/schemas/resource-discovery-v1.schema.json](https://github.com/mainsequence-sdk/command-center-sdk/blob/1f6bd12100235409ec4163f196cdad411234612a/command-center-sdk/contracts/schemas/resource-discovery-v1.schema.json)<br>whole document / named symbol | resource-discovery-v1 | Canonical schema remains external. Validate fixture catalogue and application HTTP output against it. |
| C18 | [command-center-sdk/contracts/schemas/bulk-action-execution-v1.schema.json](https://github.com/mainsequence-sdk/command-center-sdk/blob/1f6bd12100235409ec4163f196cdad411234612a/command-center-sdk/contracts/schemas/bulk-action-execution-v1.schema.json)<br>whole document / named symbol | bulk-action-execution-v1 | Canonical schema remains external. Validate fixture catalogue and application HTTP output against it. |
| C19 | [command-center-sdk/contracts/schemas/bulk-action-discovery-v1.schema.json](https://github.com/mainsequence-sdk/command-center-sdk/blob/1f6bd12100235409ec4163f196cdad411234612a/command-center-sdk/contracts/schemas/bulk-action-discovery-v1.schema.json)<br>whole document / named symbol | bulk-action-discovery-v1 | Canonical schema remains external. Validate fixture catalogue and application HTTP output against it. |
| C20 | [command-center-sdk/contracts/schemas/bulk-action-preflight-v1.schema.json](https://github.com/mainsequence-sdk/command-center-sdk/blob/1f6bd12100235409ec4163f196cdad411234612a/command-center-sdk/contracts/schemas/bulk-action-preflight-v1.schema.json)<br>whole document / named symbol | bulk-action-preflight-v1 | Canonical schema remains external. Validate fixture catalogue and application HTTP output against it. |

## Read these first for the backend
A01–A06, A08–A13, M01–M09, C02 and C16–C20. The production merge call path is A05 → A06; A07 is not a transaction reference.

## Read these first for the frontend
C01–C15, then A09–A13 for domain behavior. Reuse the Command Center shell/list/detail contracts; do not copy Atomic’s React Admin application shell.

## Evidence limits
The source files listed were inspected through GitHub. No Main Sequence deployment or PostgreSQL integration suite was run during this specification task. Blob IDs make later checkout validation deterministic. The verifier also checks line windows and prints symbol locations rather than trusting a moving branch.

---

# API route catalogue

Schemas marked `command-center.*` resolve through the pinned SDK manifest. CRM-owned `urn:mainsequence:crm:*` references resolve through this pack. Unless explicitly public, all routes use existing injected platform identity plus the capability shown.

| Method | Path | Permission | Request | Response / success |
|---|---|---|---|---|
| GET | `/healthz` | public liveness | `none` | `minimal process liveness` / 200 |
| GET | `/api/crm/v1/readiness/` | crm.read | `none` | `urn:mainsequence:crm:domain:v1#/$defs/Readiness` / 200 |
| GET | `/api/crm/v1/bootstrap/` | crm.read | `none` | `urn:mainsequence:crm:domain:v1#/$defs/Bootstrap` / 200 |
| GET | `/api/crm/v1/principals/` | crm.read | `none` | `command-center.resource_collection@v1` / 200 |
| GET | `/api/crm/v1/settings/` | crm.read | `none` | `urn:mainsequence:crm:domain:v1#/$defs/Settings` / 200 |
| PATCH | `/api/crm/v1/settings/` | crm.configure | `urn:mainsequence:crm:domain:v1#/$defs/SettingsPatch` | `urn:mainsequence:crm:domain:v1#/$defs/Settings` / 200 |
| GET | `/api/crm/v1/companies/` | crm.read | `none` | `command-center.resource_collection@v1` / 200 |
| GET | `/api/crm/v1/companies/discovery/` | crm.read | `none` | `command-center.resource_discovery@v1` / 200 |
| POST | `/api/crm/v1/companies/` | crm.create | `urn:mainsequence:crm:domain:v1#/$defs/CompanyCreate` | `urn:mainsequence:crm:domain:v1#/$defs/Company` / 201 |
| GET | `/api/crm/v1/companies/{uid}/` | crm.read | `none` | `urn:mainsequence:crm:domain:v1#/$defs/Company` / 200 |
| PATCH | `/api/crm/v1/companies/{uid}/` | crm.edit | `urn:mainsequence:crm:domain:v1#/$defs/CompanyPatch` | `urn:mainsequence:crm:domain:v1#/$defs/Company` / 200 |
| POST | `/api/crm/v1/companies/{uid}/archive/` | crm.archive | `urn:mainsequence:crm:domain:v1#/$defs/VersionCommand` | `urn:mainsequence:crm:domain:v1#/$defs/Company` / 200 |
| POST | `/api/crm/v1/companies/{uid}/restore/` | crm.archive | `urn:mainsequence:crm:domain:v1#/$defs/VersionCommand` | `urn:mainsequence:crm:domain:v1#/$defs/Company` / 200 |
| POST | `/api/crm/v1/companies/actions/archive/preflight/` | crm.archive | `command-center.bulk_action_execution@v1` | `command-center.bulk_action_preflight@v1` / 200 |
| POST | `/api/crm/v1/companies/actions/archive/` | crm.archive | `command-center.bulk_action_execution@v1` | `urn:mainsequence:crm:domain:v1#/$defs/BulkResult` / 200 |
| POST | `/api/crm/v1/companies/actions/restore/preflight/` | crm.archive | `command-center.bulk_action_execution@v1` | `command-center.bulk_action_preflight@v1` / 200 |
| POST | `/api/crm/v1/companies/actions/restore/` | crm.archive | `command-center.bulk_action_execution@v1` | `urn:mainsequence:crm:domain:v1#/$defs/BulkResult` / 200 |
| GET | `/api/crm/v1/contacts/` | crm.read | `none` | `command-center.resource_collection@v1` / 200 |
| GET | `/api/crm/v1/contacts/discovery/` | crm.read | `none` | `command-center.resource_discovery@v1` / 200 |
| POST | `/api/crm/v1/contacts/` | crm.create | `urn:mainsequence:crm:domain:v1#/$defs/ContactCreate` | `urn:mainsequence:crm:domain:v1#/$defs/Contact` / 201 |
| GET | `/api/crm/v1/contacts/{uid}/` | crm.read | `none` | `urn:mainsequence:crm:domain:v1#/$defs/Contact` / 200 |
| PATCH | `/api/crm/v1/contacts/{uid}/` | crm.edit | `urn:mainsequence:crm:domain:v1#/$defs/ContactPatch` | `urn:mainsequence:crm:domain:v1#/$defs/Contact` / 200 |
| POST | `/api/crm/v1/contacts/{uid}/archive/` | crm.archive | `urn:mainsequence:crm:domain:v1#/$defs/VersionCommand` | `urn:mainsequence:crm:domain:v1#/$defs/Contact` / 200 |
| POST | `/api/crm/v1/contacts/{uid}/restore/` | crm.archive | `urn:mainsequence:crm:domain:v1#/$defs/VersionCommand` | `urn:mainsequence:crm:domain:v1#/$defs/Contact` / 200 |
| POST | `/api/crm/v1/contacts/actions/archive/preflight/` | crm.archive | `command-center.bulk_action_execution@v1` | `command-center.bulk_action_preflight@v1` / 200 |
| POST | `/api/crm/v1/contacts/actions/archive/` | crm.archive | `command-center.bulk_action_execution@v1` | `urn:mainsequence:crm:domain:v1#/$defs/BulkResult` / 200 |
| POST | `/api/crm/v1/contacts/actions/restore/preflight/` | crm.archive | `command-center.bulk_action_execution@v1` | `command-center.bulk_action_preflight@v1` / 200 |
| POST | `/api/crm/v1/contacts/actions/restore/` | crm.archive | `command-center.bulk_action_execution@v1` | `urn:mainsequence:crm:domain:v1#/$defs/BulkResult` / 200 |
| GET | `/api/crm/v1/deals/` | crm.read | `none` | `command-center.resource_collection@v1` / 200 |
| GET | `/api/crm/v1/deals/discovery/` | crm.read | `none` | `command-center.resource_discovery@v1` / 200 |
| POST | `/api/crm/v1/deals/` | crm.create | `urn:mainsequence:crm:domain:v1#/$defs/DealCreate` | `urn:mainsequence:crm:domain:v1#/$defs/Deal` / 201 |
| GET | `/api/crm/v1/deals/{uid}/` | crm.read | `none` | `urn:mainsequence:crm:domain:v1#/$defs/Deal` / 200 |
| PATCH | `/api/crm/v1/deals/{uid}/` | crm.edit | `urn:mainsequence:crm:domain:v1#/$defs/DealPatch` | `urn:mainsequence:crm:domain:v1#/$defs/Deal` / 200 |
| POST | `/api/crm/v1/deals/{uid}/archive/` | crm.archive | `urn:mainsequence:crm:domain:v1#/$defs/VersionCommand` | `urn:mainsequence:crm:domain:v1#/$defs/Deal` / 200 |
| POST | `/api/crm/v1/deals/{uid}/restore/` | crm.archive | `urn:mainsequence:crm:domain:v1#/$defs/VersionCommand` | `urn:mainsequence:crm:domain:v1#/$defs/Deal` / 200 |
| POST | `/api/crm/v1/deals/actions/archive/preflight/` | crm.archive | `command-center.bulk_action_execution@v1` | `command-center.bulk_action_preflight@v1` / 200 |
| POST | `/api/crm/v1/deals/actions/archive/` | crm.archive | `command-center.bulk_action_execution@v1` | `urn:mainsequence:crm:domain:v1#/$defs/BulkResult` / 200 |
| POST | `/api/crm/v1/deals/actions/restore/preflight/` | crm.archive | `command-center.bulk_action_execution@v1` | `command-center.bulk_action_preflight@v1` / 200 |
| POST | `/api/crm/v1/deals/actions/restore/` | crm.archive | `command-center.bulk_action_execution@v1` | `urn:mainsequence:crm:domain:v1#/$defs/BulkResult` / 200 |
| GET | `/api/crm/v1/tasks/` | crm.read | `none` | `command-center.resource_collection@v1` / 200 |
| GET | `/api/crm/v1/tasks/discovery/` | crm.read | `none` | `command-center.resource_discovery@v1` / 200 |
| POST | `/api/crm/v1/tasks/` | crm.create | `urn:mainsequence:crm:domain:v1#/$defs/TaskCreate` | `urn:mainsequence:crm:domain:v1#/$defs/Task` / 201 |
| GET | `/api/crm/v1/tasks/{uid}/` | crm.read | `none` | `urn:mainsequence:crm:domain:v1#/$defs/Task` / 200 |
| PATCH | `/api/crm/v1/tasks/{uid}/` | crm.edit | `urn:mainsequence:crm:domain:v1#/$defs/TaskPatch` | `urn:mainsequence:crm:domain:v1#/$defs/Task` / 200 |
| POST | `/api/crm/v1/tasks/{uid}/archive/` | crm.archive | `urn:mainsequence:crm:domain:v1#/$defs/VersionCommand` | `urn:mainsequence:crm:domain:v1#/$defs/Task` / 200 |
| POST | `/api/crm/v1/tasks/{uid}/restore/` | crm.archive | `urn:mainsequence:crm:domain:v1#/$defs/VersionCommand` | `urn:mainsequence:crm:domain:v1#/$defs/Task` / 200 |
| POST | `/api/crm/v1/tasks/actions/archive/preflight/` | crm.archive | `command-center.bulk_action_execution@v1` | `command-center.bulk_action_preflight@v1` / 200 |
| POST | `/api/crm/v1/tasks/actions/archive/` | crm.archive | `command-center.bulk_action_execution@v1` | `urn:mainsequence:crm:domain:v1#/$defs/BulkResult` / 200 |
| GET | `/api/crm/v1/notes/` | crm.read | `none` | `command-center.resource_collection@v1` / 200 |
| GET | `/api/crm/v1/notes/discovery/` | crm.read | `none` | `command-center.resource_discovery@v1` / 200 |
| POST | `/api/crm/v1/notes/` | crm.create | `urn:mainsequence:crm:domain:v1#/$defs/NoteCreate` | `urn:mainsequence:crm:domain:v1#/$defs/Note` / 201 |
| GET | `/api/crm/v1/notes/{uid}/` | crm.read | `none` | `urn:mainsequence:crm:domain:v1#/$defs/Note` / 200 |
| PATCH | `/api/crm/v1/notes/{uid}/` | crm.edit | `urn:mainsequence:crm:domain:v1#/$defs/NotePatch` | `urn:mainsequence:crm:domain:v1#/$defs/Note` / 200 |
| POST | `/api/crm/v1/notes/{uid}/archive/` | crm.archive | `urn:mainsequence:crm:domain:v1#/$defs/VersionCommand` | `urn:mainsequence:crm:domain:v1#/$defs/Note` / 200 |
| POST | `/api/crm/v1/notes/{uid}/restore/` | crm.archive | `urn:mainsequence:crm:domain:v1#/$defs/VersionCommand` | `urn:mainsequence:crm:domain:v1#/$defs/Note` / 200 |
| POST | `/api/crm/v1/notes/actions/archive/preflight/` | crm.archive | `command-center.bulk_action_execution@v1` | `command-center.bulk_action_preflight@v1` / 200 |
| POST | `/api/crm/v1/notes/actions/archive/` | crm.archive | `command-center.bulk_action_execution@v1` | `urn:mainsequence:crm:domain:v1#/$defs/BulkResult` / 200 |
| GET | `/api/crm/v1/tags/` | crm.read | `none` | `command-center.resource_collection@v1` / 200 |
| GET | `/api/crm/v1/tags/discovery/` | crm.read | `none` | `command-center.resource_discovery@v1` / 200 |
| POST | `/api/crm/v1/tags/` | crm.create | `urn:mainsequence:crm:domain:v1#/$defs/TagCreate` | `urn:mainsequence:crm:domain:v1#/$defs/Tag` / 201 |
| GET | `/api/crm/v1/tags/{uid}/` | crm.read | `none` | `urn:mainsequence:crm:domain:v1#/$defs/Tag` / 200 |
| PATCH | `/api/crm/v1/tags/{uid}/` | crm.edit | `urn:mainsequence:crm:domain:v1#/$defs/TagPatch` | `urn:mainsequence:crm:domain:v1#/$defs/Tag` / 200 |
| POST | `/api/crm/v1/tags/{uid}/archive/` | crm.archive | `urn:mainsequence:crm:domain:v1#/$defs/VersionCommand` | `urn:mainsequence:crm:domain:v1#/$defs/Tag` / 200 |
| POST | `/api/crm/v1/tags/{uid}/restore/` | crm.archive | `urn:mainsequence:crm:domain:v1#/$defs/VersionCommand` | `urn:mainsequence:crm:domain:v1#/$defs/Tag` / 200 |
| POST | `/api/crm/v1/tags/actions/archive/preflight/` | crm.archive | `command-center.bulk_action_execution@v1` | `command-center.bulk_action_preflight@v1` / 200 |
| POST | `/api/crm/v1/tags/actions/archive/` | crm.archive | `command-center.bulk_action_execution@v1` | `urn:mainsequence:crm:domain:v1#/$defs/BulkResult` / 200 |
| POST | `/api/crm/v1/tags/actions/restore/preflight/` | crm.archive | `command-center.bulk_action_execution@v1` | `command-center.bulk_action_preflight@v1` / 200 |
| POST | `/api/crm/v1/tags/actions/restore/` | crm.archive | `command-center.bulk_action_execution@v1` | `urn:mainsequence:crm:domain:v1#/$defs/BulkResult` / 200 |
| POST | `/api/crm/v1/tasks/{uid}/complete/` | crm.edit | `urn:mainsequence:crm:domain:v1#/$defs/VersionCommand` | `urn:mainsequence:crm:domain:v1#/$defs/Task` / 200 |
| POST | `/api/crm/v1/tasks/{uid}/reopen/` | crm.edit | `urn:mainsequence:crm:domain:v1#/$defs/VersionCommand` | `urn:mainsequence:crm:domain:v1#/$defs/Task` / 200 |
| POST | `/api/crm/v1/contacts/{uid}/merge/preview/` | crm.merge | `urn:mainsequence:crm:domain:v1#/$defs/MergePreviewRequest` | `urn:mainsequence:crm:domain:v1#/$defs/MergePreview` / 200 |
| POST | `/api/crm/v1/contacts/{uid}/merge/` | crm.merge | `urn:mainsequence:crm:domain:v1#/$defs/MergeExecuteRequest` | `urn:mainsequence:crm:domain:v1#/$defs/MergeResult` / 200 |
| GET | `/api/crm/v1/pipelines/` | crm.read | `none` | `command-center.resource_collection@v1` / 200 |
| GET | `/api/crm/v1/pipelines/{uid}/board/` | crm.read | `none` | `urn:mainsequence:crm:domain:v1#/$defs/Board` / 200 |
| GET | `/api/crm/v1/pipelines/{uid}/stages/{stage_uid}/cards/` | crm.read | `none` | `urn:mainsequence:crm:domain:v1#/$defs/BoardColumn` / 200 |
| POST | `/api/crm/v1/deals/{uid}/move/` | crm.edit | `urn:mainsequence:crm:domain:v1#/$defs/MoveDeal` | `urn:mainsequence:crm:domain:v1#/$defs/MoveResult` / 200 |
| POST | `/api/crm/v1/stages/` | crm.configure | `urn:mainsequence:crm:domain:v1#/$defs/StageCreateCommand` | `urn:mainsequence:crm:domain:v1#/$defs/Stage` / 201 |
| PATCH | `/api/crm/v1/stages/{uid}/` | crm.configure | `urn:mainsequence:crm:domain:v1#/$defs/StagePatchCommand` | `urn:mainsequence:crm:domain:v1#/$defs/Stage` / 200 |
| POST | `/api/crm/v1/pipelines/{uid}/reorder-stages/` | crm.configure | `urn:mainsequence:crm:domain:v1#/$defs/ReorderStages` | `urn:mainsequence:crm:domain:v1#/$defs/Board` / 200 |
| GET | `/api/crm/v1/activity/` | crm.read | `none` | `command-center.resource_collection@v1` / 200 |
| GET | `/api/crm/v1/activity/discovery/` | crm.read | `none` | `command-center.resource_discovery@v1` / 200 |
| GET | `/api/crm/v1/source-connections/` | crm.transfer.import | `none` | `command-center.resource_collection@v1` / 200 |
| POST | `/api/crm/v1/source-connections/` | crm.transfer.import | `urn:mainsequence:crm:domain:v1#/$defs/SourceConnectionCreate` | `urn:mainsequence:crm:domain:v1#/$defs/SourceConnection` / 201 |
| GET | `/api/crm/v1/transfers/` | crm.read | `none` | `command-center.resource_collection@v1` / 200 |
| GET | `/api/crm/v1/transfers/discovery/` | crm.read | `none` | `command-center.resource_discovery@v1` / 200 |
| POST | `/api/crm/v1/imports/` | crm.transfer.import | `urn:mainsequence:crm:domain:v1#/$defs/CreateImport` | `urn:mainsequence:crm:domain:v1#/$defs/TransferSummary` / 201 |
| POST | `/api/crm/v1/imports/{uid}/file/` | crm.transfer.import | `multipart/form-data: file` | `urn:mainsequence:crm:domain:v1#/$defs/TransferSummary` / 200 |
| PUT | `/api/crm/v1/imports/{uid}/mapping/` | crm.transfer.import | `urn:mainsequence:crm:import-mapping:v1` | `urn:mainsequence:crm:domain:v1#/$defs/TransferSummary` / 200 |
| POST | `/api/crm/v1/imports/{uid}/validate/` | crm.transfer.import | `none` | `urn:mainsequence:crm:domain:v1#/$defs/TransferPlan` / 200 |
| GET | `/api/crm/v1/imports/{uid}/plan/` | crm.transfer.import | `none` | `urn:mainsequence:crm:domain:v1#/$defs/TransferPlan` / 200 |
| POST | `/api/crm/v1/imports/{uid}/commit/` | crm.transfer.import | `urn:mainsequence:crm:domain:v1#/$defs/ImportCommitRequest` | `urn:mainsequence:crm:domain:v1#/$defs/TransferSummary` / 202 |
| GET | `/api/crm/v1/transfers/{uid}/` | crm.read | `none` | `urn:mainsequence:crm:domain:v1#/$defs/TransferSummary` / 200 |
| GET | `/api/crm/v1/transfers/{uid}/issues/` | crm.read | `none` | `command-center.resource_collection@v1` / 200 |
| GET | `/api/crm/v1/transfers/{uid}/errors.csv` | crm.read | `none` | `text/csv safe-formula-escaped error report` / 200 |
| POST | `/api/crm/v1/transfers/{uid}/cancel/` | crm.read | `none` | `urn:mainsequence:crm:domain:v1#/$defs/TransferSummary` / 202 |
| POST | `/api/crm/v1/transfers/{uid}/retry/` | crm.read | `none` | `urn:mainsequence:crm:domain:v1#/$defs/TransferSummary` / 202 |
| POST | `/api/crm/v1/exports/` | crm.transfer.export | `urn:mainsequence:crm:domain:v1#/$defs/CreateExport` | `urn:mainsequence:crm:domain:v1#/$defs/TransferSummary` / 202 |
| GET | `/api/crm/v1/exports/{uid}/download/` | crm.transfer.export | `none` | `application/json portable file OR text/csv` / 200 |
