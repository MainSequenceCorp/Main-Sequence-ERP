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
