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
