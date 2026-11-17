# ERP Base frontend

This is the companion frontend for expansion step 1. It manages the Base API's
people/organizations, affiliations, addresses, operating companies, countries,
subdivisions, languages, currencies, defaults, personal preferences and numbering.
CRM extraction remains step 2. See the [expansion plan](../architecture/erp-expansion-plan.md)
and [local verification record](verification.md).

The authoritative backend decision is `engineering/base/adr/0001-base-api-foundation.md`
in the sibling API repository. Storage models, migrations, validation, permissions,
concurrency and audit belong there. This repository owns navigation, resource
views, forms, pickers, draft/conflict feedback, formatting and user guidance.

## Independent build and contract

| Material | Location |
| --- | --- |
| Base-only HTML and entrypoint | `apps/base/` |
| Shell, API adapter and editor | `src/erp/base/` |
| Build configuration | `config/erp/base/vite.config.ts`, `tsconfig.base.json` |
| User guide and its build/navigation | `docs/base/`, `documentation/base/`, `scripts/erp/base/docs/` |
| Real local browser integration checks | `tests/erp/base/browser/` |

Base builds to `dist/base/`, with its guide at `dist/base/docs/`. This artifact
does not import CRM application code. The existing default CRM build remains a
separate artifact. A future release needs its own Base workflow and tag selector;
no active deployment declarations have been added here.

The public API prefix is `/api/base/v1/`. The pinned Command Center SDK supplies
the navigation shell, resource lists/details, pickers, form controls, feedback,
theme tokens and resource contracts. Input JSON schemas and capability flags
come from Base's `catalog/`; the backend remains authoritative. Read-only access,
configuration access and number allocation are distinct capabilities. Typed
reference pickers resolve records through the owning API and support search.

Updates use the saved version. On conflict, saving stops until the user reloads
and reviews the saved record. Number allocation retains its request UUID for
retry on the current screen. Navigating away loses that in-memory retry handle;
the API's allocation remains durable. No cross-module business data is stored
in browser persistence. Guide pages explain archival and recovery.

## Local work

Start the API repository's verified MetaTables local SQLite service, run its
Base setup, and start `api.erp.base.local:create_app` on loopback port 38651.
Then use Node 24 in this repository:

```bash
npm run dev:base
```

Open `http://127.0.0.1:5175/`. This development-only direct mode uses the
loopback API and existing server-side SDK sign-in; credentials are not placed
in the browser. If the machine has exhausted file watchers, set
`CHOKIDAR_USEPOLLING=1` for Vite.

```bash
npm run docs:base:check
npm run build:base
```

The full build includes the 12-page guide. For local Help integration, serve the
built `dist/base/` directory on loopback port 3015, for example with
`python3 -m http.server 3015 --bind 127.0.0.1 --directory dist/base`.
Vite proxies `/docs/` to that server; Back to application returns to Vite.
Alternatively use `npm run docs:base:dev` while writing guide pages. Do not run
the guide development server and guide build together: Docusaurus uses one
generated configuration directory per site. The built artifact can be inspected
with `npx vite preview --config config/erp/base/vite.config.ts` on port 4175.

Browser checks require Playwright and a local Chrome installation. Resolve
Playwright from the local tool runtime if it is not installed in this repository;
`BASE_TEST_CHROME` can override `/opt/google/chrome/chrome`. With the API, Vite,
built-guide server and preview server running:

```bash
node tests/erp/base/browser/base.browser.mjs
node tests/erp/base/browser/relationships.browser.mjs
node tests/erp/base/browser/docs.browser.mjs
npx command-center-sdk theme audit --path src/erp/base
```

## Hosted integration boundary

Production direct-open access shows an unavailable screen. Hosted use requires
the existing Command Center iframe protocol, validated host context and delegated
FastAPI credentials, then successful Base readiness and catalog responses. Build
configuration will need `VITE_COMMAND_CENTER_ORIGIN` and
`VITE_BASE_FASTAPI_RELEASE_UID` from the approved release. No identity is inferred
from arbitrary URL parameters or browser-supplied user headers.

The shell remains unmounted until readiness. Startup is bounded to 30 seconds
after context, with a 20-second host handshake deadline. Replaced identity or a
lost connection unmounts the app; manual retry re-establishes readiness. API
requests time out after 30 seconds, and mutations are not automatically retried.
SDK controls receive the host locale and real SDK theme preset; untranslated
labels currently fall back to English. Selecting a language definition does not
create a translation catalog.

First deployment and tests are local. Platform deployment and final hosted
integration require explicit user approval after local evidence and a concrete
release plan. Do not push, tag or reconcile a deploying workflow before that
approval. No Agent/MCP work and no CRM extraction are part of this module.
