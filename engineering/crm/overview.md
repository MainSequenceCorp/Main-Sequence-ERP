# Main Sequence CRM static site

For source ownership, implementation skills and validation commands, see
[frontend maintenance](README.md). The task-focused user guide lives
under `docs/crm/`; backend contracts and delivery evidence live in the sibling CRM
API repository's MkDocs documentation.

## Run locally from VS Code

Open this folder in VS Code, select the sole **CRM local: Vite + API + Tau**
launch entry, and press F5. It starts the sibling FastAPI project on
`127.0.0.1:38641`, Tau local mode on `127.0.0.1:38642`, the user guide on
`127.0.0.1:38643`, and Vite on `127.0.0.1:38644`. Vite forwards `/api/` and
`/extensions/` to FastAPI, `/tau/` to Tau, and `/docs/` to the guide server.
The launcher checks that these ports are free, refreshes the saved Main Sequence
sign-in with the API repository's SDK, and gives the API, Tau, and Vite platform
proxy the same user session. A failed or slow bootstrap and platform-proxy probes
report warnings without stopping the local CRM services. The frontend URL is
printed before the bootstrap probe completes. A bootstrap failure is not reported
as a ready stack. Stopping the launch stops all four processes; failed startup
prerequisites and actual child-process crashes still stop the launch.

Open `http://127.0.0.1:38644/contacts` directly for local development. This
top-level Vite page calls `/api/crm/v1/` through the same-origin proxy. It does
not need a FastAPI release UID or a browser token. The launcher runs
`api.erp.crm.local:app`, which checks the local Main Sequence sign-in and supplies
the server-verified identity. Sign in through the SDK CLI in the sibling API
repository before launching the CRM. Tau uses Sentinel's local provider/model
selection, `deemachine-ollama` and `qwen3.8:27b`, with its CRM tool exclusions.
Like Sentinel, the launcher sets Tau's `SSL_CERT_FILE` to the trusted
`~/.config/deepmachine/ca-bundle.pem` so model requests verify the provider's
certificate. It fails at startup if that file is missing or unreadable. Set
`CRM_LOCAL_TAU_CA_BUNDLE` to another trusted PEM bundle path if your local
certificate is stored elsewhere; restart the full stack after changing it.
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
cd /Users/jose/mainsequence-dev/main-sequence-workbench/projects/main-sequence-crm-5f1b0619-9997-449c-b986-36990ae49e14
~/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node scripts/erp/crm/dev-stack.mjs
```

Set `CRM_LOCAL_API_PORT`, `CRM_LOCAL_TAU_PORT`, `CRM_LOCAL_GUIDE_PORT`, or
`CRM_LOCAL_SITE_PORT` only if you also need to move a dedicated port. The
launcher passes the matching origins to Vite. The browser never receives the
Main Sequence token. The launcher obtains a fresh SDK access token before
starting, and the local Vite proxy renews it when it nears expiry. This uses
the CLI sign-in stored on this machine; if renewal fails, sign in to Main
Sequence again and restart the stack.

Before the first launch, run `uv sync --locked` in the sibling API repository
and `npm ci` here. The launcher needs Main Sequence SDK 9 in that environment
for `mainsequence refresh-token` and `mainsequence auth token`; sign in once with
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
value for `VITE_CRM_FASTAPI_RELEASE_UID` in `.env.local`, then open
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

The approved people-and-relationships icon is used by the application navigation,
browser favicon, Apple touch icon, web manifest, and user guide. The source is
`assets/erp/crm/public/crm-people-icon-512.png`: a transparent, single-frame 512×512 PNG under
512 KiB.

The deployment workflow's `spec.navigation_link.icon_mask_path` points to that
same source. Main Sequence sanitizes it to a monochrome alpha mask, and Command
Center renders it in the current theme color. The fallback is `app-window`.
The workflow-managed entry is enabled for the explicitly listed user; it is not
organization-wide. Its deployed icon comes from the exact workflow commit.

## CRM API binding

The workflow names the CRM API instead of pinning its release UID:

```yaml
build_environment:
  VITE_CRM_FASTAPI_RELEASE_UID:
    resource_release:
      repository: MainSequenceCRMAPI
      key: crm
```

Main Sequence resolves that name to the API's release UID in this site's
Environment at every build, and rebuilds the site when the API is re-created, so
no UID has to be copied here after an API recreation; the sibling API's
`scripts.bind_crm_frontend` would pin one again and is not needed for this file.
A recreated API still has a new public URL, so re-register its Google callback
URI. If the name matches no `crm` FastAPI release, or more than one, in the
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
