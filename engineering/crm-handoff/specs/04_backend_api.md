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
