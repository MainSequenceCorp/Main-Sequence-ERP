# CRM frontend maintenance

The frontend is an implemented Vite/React Command Center application. Maintain
it against the current source, tests, installed package contracts and
documentation. Start local development with the instructions in
[README.md](../README.md).

## Source ownership

| Area | Maintained source |
| --- | --- |
| Startup, transport and navigation | `src/App.tsx`, `src/api.ts`, `src/api-error.ts`, `src/navigation.tsx`, `src/routes.ts` |
| Resource views and forms | `src/Resources.tsx`, `src/crm-records/`, `src/models.ts` |
| Fixed Markdown Prompts | `src/prompts/` (lazy-loaded Markdown-only editor) |
| Campaigns designer, step prompts, participants | `src/campaigns/` (lazy-loaded; SVG canvas plus keyboard outline, no graph dependency) |
| Pipeline, merge and transfers | `src/Pages.tsx`, `src/TransferPages.tsx` |
| Assistant | `src/Assistant.tsx`, `src/assistant-config.ts` |
| End-user guide | `docs/`, `documentation/navigation.json` |
| Local stack and deployment | `scripts/dev-stack.mjs`, `scripts/bootstrap-probe.mjs`, `.mainsequence/workflows/crm-site.yaml` |
| Project implementation skills | `.agents/skills/mainsequence_crm_development/` |
| CRM MCP usage skills | `.agents/skills/mainsequence_crm/`, kept identical to the API usage pack |

The sibling CRM API repository owns the Python models, shared business services,
mounted HTTP and MCP routes, MetaTables, migrations, and API/assistant workflow.
Read its affected concept and API pages before changing a frontend contract.
Its `docs/api/route-index.md` documents mounted routes, and
`docs/delivery/verification.md` records dated local and deployed evidence.
Unimplemented endpoints and unverified runtime behavior remain explicit gaps.

## Skills and dependencies

Use the relevant project development skill and installed Command Center skills
under `.agents/skills/command-center/`. Command Center AI guidance lives under
`.agents/skills/command-center-ai/`. SDK-managed directories are updated only
through their owning package workflows; project CRM guidance stays outside
those namespaces.

Use the installed Main Sequence, MetaTables and Tau guidance in the API
checkout for backend changes. The frontend builds with npm. Its Python manifest
contains repository metadata with no runtime dependencies; the local launcher
uses the API checkout's Python environment.

## Verification

Run from this repository root with the Node version declared in `package.json`:

```bash
npm test
npm run docs:check
npm run build
npx command-center-sdk theme audit --path src
```

The combined build must contain `dist/index.html` and `dist/docs/index.html`.
Shell, layout, accessibility and runtime changes also need the relevant browser
checks from the project verification skill. A build or mocked transport test
does not establish deployed API authorization, persistence or agent behavior.
Run the API repository's local-agent pre-push gate before pushing API changes.

Bootstrap failure is a diagnostic result, not a launcher lifecycle exception.
`scripts/bootstrap-probe.mjs` returns a non-ready result for HTTP errors,
network failures, malformed responses and its 100-second deadline. The launcher
keeps API, Tau, guide and Vite running and prints the frontend URL before probing.
Failed prerequisites and actual child-process crashes remain fatal. The browser
retains the startup gate and Retry action until bootstrap succeeds. Both paths
use `src/api-error.ts` to extract only public error/readiness fields; never print
a raw backend response or traceback in the frontend.

Hosted credential and WebSocket-ticket waits are bounded at 125 seconds, above
Command Center's 120-second resolver deadline. The SDK rejects unmatched late
replies; CRM logs that SDK diagnostic without accepting the payload or destroying
an established session. Only the six known unmatched response/error diagnostics
are non-fatal. Other protocol errors and terminal transport/authentication
states still unmount CRM, mark the transport stage failed and abort bootstrap.
A concurrent successful bootstrap cannot reopen a blocked session. Retry clears
cached credentials and requires a new successful bootstrap; a changed user also
clears the prior screen before readiness is re-established. No origin, source,
channel, target or credential checks are bypassed.

`node tests/bootstrap.browser.mjs` runs Chromium against an owned Vite proxy and
a disposable loopback HTTP backend. It checks a real elapsed probe deadline,
HTTP 503 details, frontend availability, keyboard Retry recovery and light/dark
mobile/desktop startup shells. It shortens the browser deadline in test code
only. No ordinary API, sign-in, production data or provider is used. This does
not run the full authenticated four-process launcher or a live hosted SDK
transport. The focused unit cases are included in `npm test`.

The Prompt browser suite is `node tests/prompts.browser.mjs` (requires
Playwright; the bundled runtime can be selected through `NODE_PATH`). It owns
a loopback Vite process and intercepts every CRM API request with an isolated
in-memory fixture. Its fallback API proxy points to an unreachable port and
browser requests outside the test origin are blocked. It does not verify
hosted persistence. API Prompt tests execute actual compiled CRM SQL against
a disposable private PostgreSQL cluster and separate temporary SQLite files;
never substitute the ordinary developer API or a production DataSource.

The Prompts Status picker uses the SDK's string option values `active` and
`archived`. The CRM adapter maps these to the API's boolean `archived` filter
for both discovery and collection reads. The isolated browser fixture rejects
string archive filters, matching the API's strict validation; an empty result
must not conceal a malformed filter.
On 2026-10-16 the adapter mapping and both Status views were verified against a
private read-only HTTP fixture containing one active and one archived record.
The 23 unit tests, typecheck, combined build and theme audit passed. The full
Prompt browser suite was not rerun for this filter correction.

After the combined build, `node tests/docs-artifact.browser.mjs` checks the
application and every generated guide route from an owned loopback static
server serving only `dist/`, including direct Prompt help and return links.
The built application is checked at its required-host gate, not against a live
Command Center session. External browser requests are blocked.

Keep maintainer material here and task-focused help in the served `docs/` tree.
Retained Atomic licensing material is under `engineering/legal/`.

The Campaigns browser suite is `node tests/campaigns.browser.mjs`, using the same
isolated loopback fixture approach. It creates a campaign, adds two steps with
the keyboard outline, connects outcomes, validates, saves against the expected
version, enrolls a contact, creates the next task, prepares the briefing,
submits an outcome and checks the SDK layout matrix. The designer's canvas is
application-owned inline SVG (no graph library); every edit is also reachable
through the outline's selects and the step editor form. The API's
`tests/test_campaign_postgres.py` proves the governed SQL; the browser suite
proves the screens against a fixture only.

On 2026-10-24 the Campaigns module landed (branch `campaigns`, paired with the
API's `campaigns` branch): `src/campaigns/` adds the campaign list, settings
form, SVG designer with keyboard outline and step editor, step prompt pages,
participant list/enrollment and the task workbench (briefing, outcome, wait,
block, report, reconcile) plus the `docs/campaigns/` guide. The workstation
used for that work had Node 22 without TypeScript support and no Playwright
browsers, so `npm test` (26 passing), `npm run docs:check` and the combined
`npm run build` were executed in a `node:24` Docker container and the browser
suites in `mcr.microsoft.com/playwright:v1.52.0-noble` (its Node 22 needs
`--experimental-strip-types` for `tests/bootstrap.browser.mjs`, which imports a
`.ts` module); `tsc -b`, the Vite
build and the theme audit also passed on the host. The first push of that work
was not published because `.mainsequence/workflows/crm-site.yaml` still declared
`api_version: 2.3.0`, which the platform now rejects (`unsupported_version`);
after moving it to `3.0.0` the static-site deployment run published the build.
Validate the file with the branch's `validate-workflow` action before a push.
No hosted Command Center session was exercised from this workstation.

The Prompter browser suite is `node tests/prompters.browser.mjs`, using the same
isolated loopback fixture approach. It checks optional subject creation/removal,
independent limits, Unicode counts, legacy records, edited-draft validation,
current-rule changes, delayed/error responses, and the SDK layout matrix in
light/dark mode. It neither contacts nor writes to a live CRM.

Email capture lives in `src/emails/`. The Lead conversation section saves explicitly
reviewed historical messages and an explicit Lead link after shared-audience
confirmation. Owner-selected future sync is separate; checks run only while
the reader is open, or on explicit refresh. API migrations `0014` and `0015`
must finish before this frontend rolls out. See
[email integration verification](email-integration-verification.md).
