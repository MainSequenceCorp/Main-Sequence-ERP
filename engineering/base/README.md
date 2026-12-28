# Business Directory and Settings frontend

Business Directory and Settings present the architectural ERP Base
backend. It runs inside the **one Main Sequence ERP static site**, alongside CRM.
The [shared-site decision](../application/single-erp-site.md) defines the shell
and release boundary; [verification](verification.md) records current evidence.
CRM extraction was implemented in step 2; see the
[CRM Base adoption record](../crm/base-adoption.md).

## Ownership and navigation

See the [merchant and supplier decision](merchant-supplier-adr.md) for the
distinction between a scoped assignment and merging duplicate organizations.

The shared `src/app/App.tsx` owns one host connection, theme/locale, submenu
expansion, navigation shell and startup gate. CRM, Business Directory, Catalog and
Settings are the main left-navigation entries. Clicking one opens its submenu without
changing the page; only clicking a destination changes the route. CRM's existing work areas remain contextual
sections within CRM, with all established URLs preserved. Future modules add
an entry through their own navigation definition and views.

`src/erp/base/navigation.tsx` defines both navigation groups. Business Directory
contains separate People and Business entities lists, affiliations and addresses. Settings contains User Preferences,
operating companies, number sequences, shared defaults, countries, subdivisions,
languages and currencies. User Preferences displays the Base language and time
zone form alongside ERP menu choices. Bookmarks for `/directory/preferences`
and its record routes open `/user-preferences`.
`Workspace.tsx` renders lists and `Editor.tsx` renders record management. Their
routes use `/directory/<resource>/<uid?>`. The People and Business entities
routes scope the shared Party collection by type and set the type in their
create forms. Existing Party detail URLs resolve to the corresponding
directory route. Internal API routes remain
`/api/base/v1/`. The backend owns models, migrations, validation, permissions,
concurrency, audit and reference data. The frontend owns presentation and drafts.

There is no separate Base HTML/Vite entrypoint, static-site resource or frontend
release. The root `npm run build` creates one `dist/` artifact with the app,
one help site at `/docs/`, the CRM overview at `/docs/crm/`, and Business Directory
at `/docs/directory/`. The shared documentation sidebar puts General before
Modules and groups Base's reference/configuration pages under Settings.
Module-owned sources and navigation manifests remain in independent folders;
the one Docusaurus site configuration lives under `documentation/erp`.

## Local development

Use Node 24 and the shared ERP API on verified local MetaTables SQLite. Vite
sends Base and CRM requests to the same loopback listener, port 38641 by default.
Run `npm run dev` for the site at `http://127.0.0.1:5175/`. Override the API
origin with `ERP_LOCAL_API_ORIGIN`.
Use `CHOKIDAR_USEPOLLING=1` if the machine's watcher limit is exhausted.

The selected module initializes only its own API. Direct navigation to
`/directory/countries` works without CRM being available. An identity change
clears both module sessions; navigating between pages cancels obsolete initialization.
On first entry, navigation and business content wait for the requested API.
Subsequent destination loading stays within the shared shell; navigation remains
available. Identity or delegated transport loss returns to the full startup gate.
SDK controls, existing verified SDK sign-in and the public iframe protocol are
reused; there is no second login or standalone production identity path.

Run `npm run docs:check`, `npm test`, and `npm run build`. Serve the built
`dist/` directory on loopback 3015 for local Help links, for example
`python3 -m http.server 3015 --bind 127.0.0.1 --directory dist`.
`ERP_LOCAL_GUIDE_ORIGIN` overrides this target. `npm run preview` serves the
production artifact on port 4175; a direct production app link requires
Command Center. Never run a Docusaurus dev server and build for the same guide
at once because they share generated files.

Browser checks, using Playwright and local Chrome, are:

- `tests/application/modules.browser.mjs`: one origin, both modules, independent
  readiness, preserved CRM sections, history/reload and mobile navigation.
- `tests/erp/base/browser/base.browser.mjs`: actual local object management,
  conflicts, archive/restore and six SDK viewports with real theme presets.
- `tests/erp/base/browser/relationships.browser.mjs`: relationship pickers,
  operating companies, number allocation and currency rounding.
- `tests/erp/base/browser/docs.browser.mjs`: built guide and application links.
- `tests/application/documentation.browser.mjs`: shared General/Modules sidebar,
  all built guides and the app's Documentation link.

`BASE_TEST_CHROME` overrides the default `/opt/google/chrome/chrome`; use the
local tool runtime's Playwright installation when the project does not have it.
Python fixtures delete only their own local records; browser fixtures remain
archived. No platform writes or deployment are authorized.

## Hosted release boundary

The existing `.mainsequence/workflows/crm-site.yaml` retains the one site identity.
The site uses `VITE_ERP_FASTAPI_RELEASE_UID` for the shared API in the intended
Environment. Modules retain their models and migration histories and ship
through the common ERP API release. Pushes to `main` deploy the frontend artifact.

Prepare the backend binding and validate the shared site declaration before
requesting platform approval. Local checks do not authorize a triggering push,
tag, workflow reconciliation, hosted migration or deployment. Backend-only
compatible changes do not force an ERP frontend release. Frontend changes to any
included module rebuild the shared artifact.

Business Directory currently uses English labels and SDK message fallbacks.
Number-allocation retry IDs survive retries while the editor stays mounted;
the API result is durable, but the browser does not persist that handle across
navigation. These navigation and documentation changes introduce no Agent/MCP feature.
