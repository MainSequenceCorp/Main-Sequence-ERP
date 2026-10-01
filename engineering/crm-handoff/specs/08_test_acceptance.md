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
