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
