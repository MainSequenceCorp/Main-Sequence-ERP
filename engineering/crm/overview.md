# Main Sequence CRM static site

For source ownership, implementation skills and validation commands, see
[frontend maintenance](README.md). The task-focused user guide lives
under `docs/crm/`; backend contracts and delivery evidence live in the sibling CRM
API repository's MkDocs documentation.

## Run locally

In the Codex project toolbar, choose **Launch full ERP locally**. It starts the
ERP frontend, shared API, Banking and Google Workspace APIs and sites, and the
local Tau assistant. In VS Code, select **ERP local: Vite + API + Tau** and press
F5. Both use the same stack launcher. Open
`http://127.0.0.1:38644/` once it prints the frontend URL. The default loopback
ports are `38641` for the ERP API, `38642` for Tau, `38643` for the user guide and
`38644` for the ERP frontend. Vite forwards `/api/` and `/extensions/` to FastAPI,
`/tau/` to Tau, and `/docs/` to the guide server.
The launcher reuses the configured MetaTables local runtime or starts it on
`127.0.0.1:38645`. It requires ready SQLite and the configured DataSource UID
before applying provisioned ERP and connector migrations. Startup then uses
that same database for ERP and both connectors.

The launcher reads `config/erp/local-checkouts.json` for the sibling connector
checkouts and their local deployment identities. It starts both the API and
configuration site for each connector. Banking defaults to API port `38793`
and site port `38796`. Google Workspace defaults to API port `38801` and site
port `38795`. Once both sites and ERP are ready, the launcher registers each
connector through ERP's catalog.

Use `ERP_LOCAL_API_PORT`, `ERP_LOCAL_BANKING_PORT`, or
`ERP_LOCAL_GOOGLE_CONNECTOR_PORT` in `.local/erp/dev-stack.env` to change the API
ports. Give each service a distinct port. The launcher passes the configured
origins to the Vite proxies and reuses the local credentials for the same scope
on restart.

Open **Settings → Connectors**, turn **Banking** or **Google Workspace** on,
then select **Configure**. New connectors start off. Restarting the local stack
preserves the saved switch settings.

Choose the company for each new bank account in **Settings → Connectors →
Banking → Configure**. Banking lists active operating companies from Business
Directory. For Google provider access, provision the
approved local OAuth client for the generated installation and its registered
loopback callback, then restart. Without a client, GoogleConnector serves its
manifest and reports setup required for provider access.
The launcher checks that these ports are free, refreshes the saved Main Sequence
sign-in with the API repository's SDK, and gives the API, Tau, and Vite platform
proxy the same user session. Slow or unsuccessful bootstrap and platform probes
report warnings in the launch terminal while ERP remains available.

On Linux with a systemd user session, the Codex action starts a user service.
Clicking the action again shows logs from the running stack. The local settings
file supplies launch overrides. **Stop local ERP** stops the service. Ctrl+C
closes the log view. Other Codex launches run in the foreground and stop with
Ctrl+C. VS Code uses the debugger's Stop control.

### Check Banking at startup

The full operator launcher prints the resolved ERP API checkout, Git revision
and clean or dirty state before starting services. Missing Git metadata is
reported as unverified. The default is the workbench's ERP API sibling.
To select a different local checkout, set `ERP_LOCAL_API_CHECKOUT` to an
absolute path or a path relative to the frontend root in
`.local/erp/dev-stack.env`. The API, migrations, Tau and Vite sign-in renewal
use that same selection. A terminal environment override takes precedence.
Stop an existing service first. Reopening its log does not restart the API.

After registration the launcher reads the serving API's ERP bootstrap,
connector catalog and, when needed, Finance readiness and `/openapi.json`.
It checks POST operations under
`/api/finance/v1/bank-movements/{movement_uid}/reconciliation/`.

| Enabled workflow | Required suffixes |
| --- | --- |
| Banking with accessible Finance | `vendor-directory/`, `vendor-assignment/`, `vendor-candidates/`, `vendor-settlement/` |
| Saved debits with Banking off and `finance.post` | `vendor-candidates/`, `vendor-settlement/` |

Excluded, unprovisioned, inactive or inaccessible Finance skips discovery.
Hiding Finance in the menu still allows direct access. Banking off without
posting access skips the route check. Discovery uses only GET requests.

Starting Vite directly with `npm run dev` runs the same diagnostic for an
`http://127.0.0.1:<port>` proxy target. It uses `ERP_LOCAL_API_ORIGIN`, then
`CRM_LOCAL_API_ORIGIN`, defaulting to `http://127.0.0.1:38641`. It does not
start an API or probe remote targets. The full launcher supplies its selected
API origin and checks once before starting Vite.

Missing methods are listed individually. An unreadable contract reports
**unverified**. Both cases leave the frontend available and suppress the
full stack ready message. Compare the logged checkout and port with the
intended API build, select a compatible revision in the operator launch
settings and restart. Recheck after switching Banking on or changing access.

For frontend-only work, use Node 24 and the following commands. The first
runs isolated HTTP tests. The second runs the same check against an already
running local ERP API using the configured port, defaulting to `38641`.
An optional numeric port selects a different loopback API.

```sh
node --test tests/application/erp-banking-readiness.test.ts
node scripts/erp/crm/check-banking.mjs
```

The check exits with 0 for compatible or skipped, 1 for missing or unverified
and 2 for invalid usage. It never starts other projects, signs in, registers
connectors or runs migrations. Agents use this check or the fixtures and
stay in the frontend repository. The full launcher below is for operators.
See the [compatibility record](../architecture/connector-compatibility.md)
for the limits of route discovery and release evidence.

### Operator setup and sign-in

Open `http://127.0.0.1:38644/contacts` directly for local development. This
top-level Vite page calls `/api/crm/v1/` through the same-origin proxy. It does
not need a FastAPI release UID or a browser token. The launcher runs
`api.erp.local:create_app`, which checks the pinned SQLite DataSource and
supplies the server-verified identity. Configure the local policy as described
in the API repository's `engineering/architecture/user-preferences-operations.md`
and sign in through its SDK CLI. Set `ERP_USER_PREFERENCES_DATA_SOURCE_UID`
and `ERP_USER_PREFERENCES_PROVISIONED_MODULES` in the launch environment or in
the ignored `.local/erp/dev-stack.env`. For a dedicated ERP test database, set
`METATABLES_LOCAL_STORAGE_DIR` and `ERP_LOCAL_METATABLES_CONFIGURATION` to the
absolute paths to its directory and MetaTables configuration file. Initialize
and provision that runtime before launching.

Set `TAU_LOCAL_PROVIDER` and `TAU_LOCAL_MODEL` in the same launch settings to
use a different signed-in model provider. Tau defaults to Sentinel's provider/model
selection, `deemachine-ollama` and `qwen3.8:27b`, with its CRM tool exclusions.
For that provider, the launcher sets Tau's `SSL_CERT_FILE` to the trusted
`~/.config/deepmachine/ca-bundle.pem` so model requests verify the provider's
certificate. It fails at startup if that file is missing or unreadable. Set
`CRM_LOCAL_TAU_CA_BUNDLE` to use another trusted PEM bundle path for your provider.
The API loads optional module activation from its persisted `config/crm.yaml`;
both Solution Selling and Google Workspace are active there.
`/tau/health` and `/tau/ready` on Vite expose its local health checks. The
readiness screen reports any remaining policy, catalog, or storage setup needed
by the API. Bootstrap selects local Tau when it is ready, with no platform
Agent UID. The Assistant then talks to it through `/tau`, which Vite forwards with the
Command Center SDK's `localAgentProxy()`, using Command Center AI's local Agent source.
The startup screen uses the same session, API connection, and readiness stages
locally and when embedded; only the transport selected behind those stages differs.
In local mode, the launcher's bootstrap probe has a 100-second deadline and the
browser request has a 110-second deadline. A failed bootstrap shows its HTTP
status, public backend error code/message and failed readiness checks. If no
complete response arrives, the screen says so instead of inventing a backend
cause. The frontend stays available: resolve the reported problem and select
**Retry** without restarting Vite. API output remains visible in the launch
terminal for failures that cannot return a response.

To start the same stack from a terminal, run:

```bash
~/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node scripts/erp/crm/dev-stack.mjs
```

Set `ERP_LOCAL_API_PORT`, `CRM_LOCAL_TAU_PORT`, `CRM_LOCAL_GUIDE_PORT`,
`CRM_LOCAL_SITE_PORT`, or `ERP_LOCAL_METATABLES_PORT` to move a dedicated port. The
launcher passes the matching origins to Vite. The browser never receives the
Main Sequence token. The launcher obtains a fresh SDK access token before
starting, and the local Vite proxy renews it when it nears expiry. This uses
the CLI sign-in stored on this machine; if renewal fails, sign in to Main
Sequence again and restart the stack.

Before the first launch, run `uv sync --locked` in the sibling ERP API and both
connector repositories. Run `npm ci` here and in both connector repositories.
The launcher uses Main Sequence SDK 9 from the ERP API environment to refresh
the saved session and obtain a local access token. Sign in once with
`mainsequence login`. The configuration uses that API repository's `.venv` and
the local Node 24 runtime at
`~/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node`.
If your Node 24 installation is elsewhere, change `runtimeExecutable` in
`.vscode/launch.json`. The single Node debug session supervises the stack;
it does not attach Python breakpoints inside API or Tau.

This registered frontend CodeRepository retains Python project metadata with no
runtime dependencies. The deployed Vite application builds and checks with npm;
local API and Tau run in the sibling API environment. Publish reviewed changes with Git to the attached
branch. Its push webhook applies the deployment workflow; the workflow's
automatic redeployment policy currently deploys every branch push.

The production frontend is embedded in Command Center and uses its delegated
FastAPI transport. For a local iframe protocol test, set
`VITE_COMMAND_CENTER_PARENT_ORIGIN=http://127.0.0.1:38644` and a local test
value for `VITE_ERP_FASTAPI_RELEASE_UID` in `.env.local`, then open
`http://127.0.0.1:38644/test-harness.html`. That harness only tests the embed
protocol; normal local development uses the direct Vite page above.

The repository's `.mainsequence/workflows/crm-site.yaml` is its only deployment
workflow. It declares automatic Static Site deployment through the explicit
`execution.steps.deploy_site` step. Keep future frontend deployment targets in
this file. The backend's branch-scoped validator accepted workflow API 2.3.0
with no errors or warnings on 2026-10-09; this was validation only, not a rollout.
The sibling API project keeps its API, assistant and migration Job together in
its own `crm-api.yaml`, with both runtimes gated on the migration step.

## CRM application icon

The ERP sidebar uses a themed contact-card outline for CRM. The approved
people-and-relationships icon is used by the browser favicon, Apple touch icon,
web manifest, and user guide. The source is
`assets/erp/crm/public/crm-people-icon-512.png`: a transparent, single-frame 512×512 PNG under
512 KiB.

The deployment workflow's `spec.navigation_link.icon_mask_path` points to that
same source. Main Sequence sanitizes it to a monochrome alpha mask, and Command
Center renders it in the current theme color. The fallback is `app-window`.
The workflow-managed entry is enabled for the explicitly listed user; it is not
organization-wide. Its deployed icon comes from the exact workflow commit.

## Shared ERP API binding

The workflow resolves the shared ERP API through the existing `crm` resource:

```yaml
build_environment:
  VITE_ERP_FASTAPI_RELEASE_UID:
    resource_release:
      repository: MainSequenceCRMAPI
      key: crm
```

Main Sequence resolves that name to the API's release UID in this site's
Environment at every build, and rebuilds the site when the API is re-created, so
no UID has to be copied here after an API recreation; the sibling API's
`scripts.bind_crm_frontend` would pin one again and is not needed for this file.
GoogleConnector owns the registered Google callback. If the name matches no
`crm` FastAPI release, or more than one, in the
Environment, the site build fails with `invalid_configuration` and the active
version keeps serving. A valid binding does not prove browser startup, assistant
authorization or a saved CRM write; verify those separately.

The workflow sets no parent origin. The platform sets `VITE_COMMAND_CENTER_ORIGIN`
in every Vite build to the Command Center origin that embeds the site
(`http://localhost:5173` on the local development platform) and refuses it in a
workflow; the application trusts that value, loopback included. The iframe still
requires the Command Center SDK handshake. `VITE_COMMAND_CENTER_PARENT_ORIGIN`
and `VITE_ALLOW_LOOPBACK_PARENT` remain only for a local host harness in
`.env.local`.

## Assistant frontend contract

The assistant UI is driven by the single CRM bootstrap response, which also
contains readiness and active extension flags. In local mode the assistant
object is:

```json
{
  "assistant": {
    "enabled": true,
    "runtime": {"mode": "local", "base_path": "/tau"},
    "agent_uid": null,
    "environment_uid": null,
    "display_name": "CRM assistant"
  }
}
```

In a managed release, the API resolves the Agent Card name against the current
branch Environment and returns `runtime.mode: "platform"` with real Agent and
Environment UUIDs. If neither runtime is available, bootstrap returns
`enabled: false` and hides Assistant navigation.
The frontend does not read an assistant-specific environment variable, choose
an Agent, or expose a platform credential.

The local launcher supplies `MAINSEQUENCE_ENDPOINT` and a short-lived
`MAINSEQUENCE_ACCESS_TOKEN` to Vite from the saved Main Sequence session, using
`mainsequence auth token` from the sibling API repository's environment. Main
Sequence SDK 9 keeps that session in the operating system credential store, not
in the API repository's `.env`; the launcher's `mainsequence refresh-token`
renews it and removes credential entries an earlier SDK left in that `.env`.
The API and Tau start without token variables and load the same session. The
SDK's `/__mainsequence__` development proxy attaches that token on the server
side; never use a `VITE_` variable or browser storage for it. The local CRM API
and this platform proxy resolve the same signed-in user.
Deployed chat uses the Command Center iframe's
`sendPlatformRequest` bridge. Its host must allow the AI package's platform
routes, and the Agent runtime must allow the site's browser origin for direct
streaming. Neither host policy nor runtime CORS is changed by this repository.
