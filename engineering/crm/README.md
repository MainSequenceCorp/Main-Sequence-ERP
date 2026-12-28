# CRM frontend maintenance

The frontend is an implemented Vite/React Command Center application. Maintain
it against the current source, tests, installed package contracts and
documentation. Start local development with the instructions in
[README.md](./overview.md).

## Source ownership

| Area | Maintained source |
| --- | --- |
| Startup, transport and navigation | `src/app/App.tsx`, `src/erp/crm/api.ts`, `src/erp/crm/api-error.ts`, `src/erp/crm/navigation.tsx`, `src/erp/crm/routes.ts` |
| Resource views and forms | `src/erp/crm/Resources.tsx`, `src/erp/crm/records/`, `src/erp/crm/models.ts` |
| Fixed Markdown Prompts | `src/erp/crm/prompts/` (lazy-loaded Markdown-only editor) |
| Outreach Sequences designer, step prompts, participants | `src/erp/crm/campaigns/` (lazy-loaded; SVG canvas plus keyboard outline, no graph dependency) |
| Pipeline, merge and transfers | `src/erp/crm/Pages.tsx`, `src/erp/crm/TransferPages.tsx` |
| Assistant | `src/erp/crm/assistant/Assistant.tsx`, `src/erp/crm/assistant/assistant-config.ts` |
| End-user guide | `docs/crm/`, `documentation/crm/navigation.json` |
| Local stack and deployment | `scripts/erp/crm/dev-stack.mjs`, `scripts/erp/crm/bootstrap-probe.mjs`, `.mainsequence/workflows/crm-site.yaml` |
| Project implementation skills | `.agents/skills/domains/crm/development/` |
| CRM MCP usage skills | `.agents/skills/domains/crm/usage/`, kept identical to the API usage pack |

The sibling CRM API repository owns the Python models, shared business services,
mounted HTTP and MCP routes, MetaTables, migrations, and API/assistant workflow.
Read its affected concept and API pages before changing a frontend contract.
Its `docs/crm/api/route-index.md` documents mounted routes, and
`docs/crm/delivery/verification.md` records dated local and deployed evidence.
Unimplemented endpoints and unverified runtime behavior remain explicit gaps.

The [email history and Gmail integration gap analysis](proposals/gmail-email-integration-gap-analysis.md)
compares current Tasks, Notes, Interactions and Google intake with proposed
stored-email capture and ongoing synchronization. It is an implementation
proposal, not a statement of delivered behavior.

## Skills and dependencies

The [CRM domain restructuring plan](architecture/restructuring-plan.md) assigns
all existing CRM material to its domain: source, agents, `.agents` guidance/skills,
tests and fixtures, both documentation trees, configuration, scripts, jobs and
assets. It is a plan, not the current source layout. New ERP modules, deployed
agents and cross-module workflows are outside scope.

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

### Language integration

See [the tutorial decision](../architecture/erp-tutorials-adr.md) for SDK compatibility.
`src/platform/localization/localization.ts` owns one i18next
instance and the bundled SDK message catalogs in `src/platform/localization/locales/` for `en`, `es`, `de`,
`fr`, and `it`. The stable `CrmLocalizationProvider` connects that instance to the
SDK's public localization provider. The existing iframe client's validated
`onContext` callback applies every locale update; it does not create another client,
change route keys, restart bootstrap, clear credentials, or persist a preference.
Exact/base-language resolution falls back to English for unsupported or older hosts;
standalone development starts in English. Catalogs load synchronously from the bundle.

This covers SDK-owned controls and accessibility messages. CRM feature text,
server-authored resource/action labels and errors, Assistant UI, date/number formatting,
and the English Docusaurus guide are separate localization work. Confirmation words
and business records are interpolated as supplied, without translation.

`npm test` includes catalog/placeholder, fallback, numeric plural, and rapid-change
checks. `node tests/erp/crm/browser/localization.browser.mjs` uses a cross-origin SDK host, the actual
CRM, and a disposable read-only API. It checks initial/live language, regional and
unsupported fallback, legacy context, pagination and unsaved-draft preservation,
iframe/handshake/credential/bootstrap counts, and the SDK viewport matrix in both
themes. Use the bundled Playwright runtime through `NODE_PATH` when needed.
Set `CRM_TEST_CHROME=/opt/google/chrome/chrome` to use an installed Chrome browser
instead of downloading Playwright's Chromium; the startup and artifact suites
accept the same override.

Verified on 2026-11-10 against the working tree based on
`d276bb781445199ae10dec817c3a7975493fa0b4`, with Node 24.19.0. The SDK status
command reported declared, locked, installed, wanted, and latest all at 0.5.19.
The dependency sync completed `npm install --package-lock-only` and `npm ci`;
no unrelated installed package versions were upgraded.

| Check | Result |
| --- | --- |
| `npm test` | Exit 0; 32 tests passed |
| `npm run docs:check` | Exit 0; 27 pages validated |
| `npm run build` | Exit 0; TypeScript, Vite, and Docusaurus; both application and `dist/docs` produced |
| `command-center-sdk theme audit --path src` | Exit 0; 5 CSS files |
| `node tests/erp/crm/browser/localization.browser.mjs` | Exit 0; five languages, fallback, keyboard pagination, unsaved draft, stable lifecycle counts, six viewports in both themes, computed control colors match theme tokens |
| `node tests/erp/crm/browser/bootstrap.browser.mjs` | Exit 0; deadlines, error gate, keyboard Retry and recovery; 20 isolated GET requests |
| `node tests/erp/crm/documentation/docs-artifact.browser.mjs` | Exit 0; packaged app gate, help home and 26 guide links, mobile/desktop light/dark and return link |

All browser runs used bundled Playwright through `NODE_PATH` and
`CRM_TEST_CHROME=/opt/google/chrome/chrome`. This is local fixture and production-artifact
evidence; no deployment, live host preference persistence, or live CRM integration was verified.

Files for this change: `package.json`, `package-lock.json`, `src/main.tsx`,
`src/app/App.tsx`, `src/platform/localization/localization.ts`, `src/platform/localization/LocalizationProvider.tsx`,
`src/platform/localization/locales/{de,es,fr,it}.json`, `tests/erp/crm/unit/localization.test.ts`,
`tests/erp/crm/support/localization-host.ts`, `tests/erp/crm/browser/localization.browser.mjs`,
`tests/erp/crm/browser/bootstrap.browser.mjs`, `docs/crm/index.md`, and this maintenance guide.
The package workflows also refreshed SDK-managed guidance; pre-existing email work
was retained.

### Application checks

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
Run the API repository's local contract tests and strict documentation checks
before pushing API changes.

Bootstrap failure is a diagnostic result, not a launcher lifecycle exception.
`scripts/erp/crm/bootstrap-probe.mjs` returns a non-ready result for HTTP errors,
network failures, malformed responses and its 100-second deadline. The launcher
keeps API, Tau, guide and Vite running and prints the frontend URL before probing.
Failed prerequisites and actual child-process crashes remain fatal. The browser
retains the startup gate and Retry action until bootstrap succeeds. Both paths
use `src/erp/crm/api-error.ts` to extract only public error/readiness fields; never print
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

`node tests/erp/crm/browser/bootstrap.browser.mjs` runs Chromium against an owned Vite proxy and
a disposable loopback HTTP backend. It checks a real elapsed probe deadline,
HTTP 503 details, frontend availability, keyboard Retry recovery and light/dark
mobile/desktop startup shells. It shortens the browser deadline in test code
only. No ordinary API, sign-in, production data or provider is used. This does
not run the full authenticated four-process launcher or a live hosted SDK
transport. The focused unit cases are included in `npm test`.

The Prompt browser suite is `node tests/erp/crm/browser/prompts.browser.mjs` (requires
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

After the combined build, `node tests/erp/crm/documentation/docs-artifact.browser.mjs` checks the
application and every generated guide route from an owned loopback static
server serving only `dist/`, including direct Prompt help and return links.
The built application is checked at its required-host gate, not against a live
Command Center session. External browser requests are blocked.

Keep maintainer material here and task-focused help in the served `docs/crm/` tree.
Retained Atomic licensing material is under `engineering/legal/`.

The Outreach Sequences browser suite is `node tests/erp/crm/browser/campaigns.browser.mjs`, using the same
isolated loopback fixture approach. It creates a sequence, adds two steps with
the keyboard outline, connects outcomes, validates, saves against the expected
version, enrolls a contact, creates the next task, prepares the briefing,
submits an outcome and checks the SDK layout matrix. The designer's canvas is
application-owned inline SVG (no graph library); every edit is also reachable
through the outline's selects and the step editor form. The API's
`tests/test_campaign_postgres.py` proves the governed SQL; the browser suite
proves the screens against a fixture only.

On 2026-10-24 the Campaigns module landed (branch `campaigns`, paired with the
API's `campaigns` branch): `src/erp/crm/campaigns/` adds the campaign list, settings
form, SVG designer with keyboard outline and step editor, step prompt pages,
participant list/enrollment and the task workbench (briefing, outcome, wait,
block, report, reconcile) plus the `docs/crm/campaigns/` guide. The workstation
used for that work had Node 22 without TypeScript support and no Playwright
browsers, so `npm test` (26 passing), `npm run docs:check` and the combined
`npm run build` were executed in a `node:24` Docker container and the browser
suites in `mcr.microsoft.com/playwright:v1.52.0-noble` (its Node 22 needs
`--experimental-strip-types` for `tests/erp/crm/browser/bootstrap.browser.mjs`, which imports a
`.ts` module); `tsc -b`, the Vite
build and the theme audit also passed on the host. The first push of that work
was not published because `.mainsequence/workflows/crm-site.yaml` still declared
`api_version: 2.3.0`, which the platform now rejects (`unsupported_version`);
after moving it to `3.0.0` the static-site deployment run published the build.
Validate the file with the branch's `validate-workflow` action before a push.
No hosted Command Center session was exercised from this workstation.

The Prompter browser suite is `node tests/erp/crm/browser/prompters.browser.mjs`, using the same
isolated loopback fixture approach. It checks optional subject creation/removal,
independent limits, Unicode counts, legacy records, edited-draft validation,
current-rule changes, delayed/error responses, and the SDK layout matrix in
light/dark mode. It neither contacts nor writes to a live CRM.

Email capture lives in `src/erp/crm/emails/`. Import saves only the reviewed message IDs and explicit Lead association after shared-audience confirmation; new source conversations start with sync off. The selected thread reader polls only its enrolled thread while visible; there is no unattended mailbox worker. API migrations `0014` and `0015` must precede the frontend rollout.

The [selected email implementation report](verification/email-integration-verification.md)
records source scope, executed checks and remaining rollout evidence.

The Leads search placeholder states its scope: Contact name, email or Company.
`tests/erp/crm/browser/leads-search.browser.mjs` verifies the actual search box sends each query,
removes unrelated rows, shows no matches for a transposed name, and restores
the list when cleared. Every API response is an isolated fixture; the API's
`tests/test_lead_search.py` separately executes the actual governed search SQL
on disposable PostgreSQL, covering identity search, hidden-note false matches,
literal wildcard characters, archive exclusion, filters and pagination totals.
The [Lead search verification](verification/lead-search-verification.md) separates the live
reproduction from the local correction and its rollout status.

See the [implemented domain layout](architecture/layout.md) and its file move inventory.
