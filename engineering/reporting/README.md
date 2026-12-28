# Reporting and automation — step 14 frontend

Companion to the API repository's engineering/reporting source review and ADR 0001.
The backend owns Definition, Run, RunStep, Schedule and AuditEvent, with independent
metadata/migration revision 0001. This frontend owns forms, navigation, progress and
recovery feedback; it never reads MetaTables or writes business owner models directly.

Saved reports, Report runs and Schedules appear after Website and commerce and before
Settings in the one ERP left rail. Clicking the module expands its submenu; destinations
open in the same application. No module switcher or second site. The three resource
screens use SDK lists/details/controls/pickers and normalized backend contracts. Reports
retain exact server-formatted money, capture times, source row identity and source links.
Current-source checks do not alter saved results. CSV is produced by the authorized API.

Reporting checks its own readiness and capabilities through the
[shared ERP transport](../application/single-erp-site.md). Vite proxies
`/api/reporting` and `/api/commerce` to `ERP_LOCAL_API_ORIGIN`, falling back to
`CRM_LOCAL_API_ORIGIN` and then `http://127.0.0.1:38641`. This shared target
supersedes the separate ports in [issue #1](https://github.com/MainSequenceCorp/Main-Sequence-ERP/issues/1).
Vite ignores `COMMERCE_LOCAL_API_ORIGIN` and `REPORTING_LOCAL_API_ORIGIN`.
Run `node --test tests/application/erp-local-proxy.test.ts` with Node 24 to
check both routes without starting any services.

The local worker is a separate API-repository process. Its recent successful heartbeat is
shown truthfully. Runs poll progress while queued/running. Schedule detail offers explicit
refresh and latest-run navigation. Failed/expired work requires explicit recovery.

New records and queued runs retain their original request UUID through uncertain outcomes.
Conflicts require reload; dirty forms guard internal/external navigation. Creator privacy,
owner permissions, lease/version fences and source limits are enforced by the backend.
The result has a rolling capture window, not a simultaneous accounting snapshot. Commercial
figures stay grouped by company/currency; operations counts stay grouped by source/status.

Four authored guides live under docs/reporting and their module navigation manifest under
documentation/reporting. Shared documentation composition is General → Overview, then
Modules in application order, Settings last. The help landing's ordered table includes
all current modules. Same ERP artifact contains /docs and feature Help/footer Documentation.

Run npm run docs:check, npm test, npm run build and the SDK theme audit. Browser runner:
API `.venv/bin/python -m tests.erp.reporting.run_browser --frontend <this-checkout>` with
verified local source variables, Node 24 and bundled Playwright. Startup/Help checks are
in tests/erp/reporting/browser/startup.browser.mjs; shared docs and submenu checks are in
tests/application. Backend operational instructions/evidence are in docs/reporting/delivery.md
and engineering/reporting/verification.md of the paired API checkout.

Local cycle complete, 17 November 2026. Seven focused backend checks and the full
564-test ERP regression pass. The real browser flow verifies exact commercial totals,
CSV, current-source checks, owner row/invoice navigation, failed-step retry, interrupted
claim recovery, cancellation, uncertain create/queue reconciliation with one POST, stale
reload and dirty navigation. A separate real worker completed a due scheduled run,
reported its heartbeat and stopped future work after pause. Six SDK viewports and both
themes pass; tablet/mobile screenshots were inspected. Startup failure/Retry and three
Help links pass. All 82 built guides pass desktop/mobile/both themes, shared ordering,
module links, footer, keyboard/new-tab and dirty navigation checks. Existing ERP submenu,
history/reload and mobile behavior pass. Nine frontend unit files, TypeScript, ten-file
theme audit, docs validation and combined build pass. No push, tag, platform
migration or deployment. Hosted worker identity and release selection remain unverified
and require separate design/explicit approval. No new Agents or MCP.

Paired API implementation commit: `3a30fb3` (independent Reporting provider revision 0001).
The frontend implementation revision is recorded with both repositories in the API verification record after this local commit.
