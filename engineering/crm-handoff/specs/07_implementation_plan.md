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
