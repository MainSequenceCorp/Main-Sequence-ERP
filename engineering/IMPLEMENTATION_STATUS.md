# CRM frontend implementation status

The Vite frontend implements the Command Center embedded root, delegated FastAPI transport, local direct API transport, route navigation, CRM resource views, board, merge, transfer screens, and task-focused help. The Command Center SDK is pinned to `0.4.1`, the current npm `latest` release checked on 2026-09-22. The paired API pins `mainsequence==8.1.21`, the current PyPI release checked on the same date.

## Verified locally

- A clean `npm ci` passed with Node 24. The installed dependencies include Command Center SDK 0.4.1, Vite 8.3.0, and the SDK initializer's exact Docusaurus 3.10.2 tooling.
- `npm run docs:check` passed for eight end-user guide pages, and `npm run build` passed. The combined artifact includes `dist/index.html`, `dist/docs/index.html`, and seven nested Docusaurus guide pages.
- The built `/docs/` and `/docs/contacts/` pages loaded in a browser. The nested page also survived a direct reload, and the browser reported no page errors.
- The sole VS Code launch configuration in `.vscode/launch.json` runs `scripts/dev-stack.mjs`, which supervises `api.crm.local:app`, Tau local mode, the guide, and Vite on dedicated loopback ports 38641–38644. The launcher refreshes the SDK sign-in and shares that process-only session with API, Tau, and the Vite platform proxy. The script was run directly: API bootstrap, Tau `/health` and `/ready`, Vite `/contacts`, Vite-proxied API bootstrap, Tau health, guide, and Main Sequence `/users/me/` all returned HTTP 200. The F5 workflow itself has not been exercised in VS Code.
- Top-level Vite development uses same-origin `fetch('/api/crm/v1/...')` through its `/api` proxy, with no FastAPI release UID or browser-supplied identity headers. The deployed build still requires the Command Center host and delegated SDK FastAPI transport. A browser smoke with mocked ready responses showed no navigation before readiness and one contact row afterward. A mocked 401 showed the unavailable gate with no navigation. Neither run had page errors. The observed readiness URL was Vite's `/api/crm/v1/readiness/`, and its requests had no Authorization or X-User-Uid headers.
- The local CRM API bootstrap returned HTTP 200 through Vite on port 38644 with Google Workspace enabled. The current bootstrap did not enable the managed-Agent Assistant; Tau local mode is independently healthy and reachable through `/tau/`, but is not a registered platform Agent.
- `node node_modules/@dev-mainsequence/command-center-sdk/cli/command-center-sdk.mjs theme audit --path src` passed.
- Browser smoke through `test-harness.html` with mocked delegated transport: a 503 readiness response showed an unavailable gate and no navigation; a ready response plus bootstrap, discovery, and collection showed no navigation before readiness and then one contact row. Both runs had no browser page errors.
- The Command Center SDK documentation initializer completed with `--skip-install`; the following clean npm install supplied its dependencies. The root build uses the official same-artifact Docusaurus command.

## Integration boundaries

- API bootstrap and the local SDK user check passed during the launcher smoke test. CRM CRUD mutations and the embedded managed-Agent chat flow were not part of this launch check.
- The project CRM skills were installed under `.agents/skills/mainsequence_crm_development/` after a workspace permission escalation. The SDK-owned Command Center skills remain at `.agents/skills/command-center/`.
- CRM forms, merge, board, and transfer screens compile but cannot be exercised against the actual backend until the protected routes exist. Large board/merge/import failure tests remain open.
- Import summary contracts do not expose uploaded profile/source connection details; the mapping screen requires explicit re-entry. A richer guided mapping flow needs a read endpoint with authorized source fields and choices.

The application does not mount navigation or resource routes while readiness fails. No deployment was performed.
