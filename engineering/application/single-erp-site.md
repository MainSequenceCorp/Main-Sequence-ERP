# One ERP static site

Decision: 17 November 2026, updated at the user's request before implementation.

The existing root Vite application is the single Main Sequence ERP static site.
CRM, Business Directory, Catalog and Settings are entries in its primary left navigation. Existing
CRM work areas remain in CRM's contextual navigation, with their URLs preserved.
Catalog contains products/services, categories and units. Future modules register another primary entry and their own contextual routes.
The architectural Base module supplies both Business Directory and Settings.
Directory contains people, organizations, affiliations and addresses, with a
Personal section for the requester's own preferences. Settings contains
operating companies, numbering, shared defaults and reference data (geography,
languages and currencies). These are frontend navigation groups; Base retains
one API, model owner and migration provider. Existing backend permissions govern
read and write access. Existing resource URLs and internal navigation IDs are preserved. The visible
Settings name replaces Administration; `administration` remains its stable ID.

The SDK's depth-two navigation shell owns the left application menu, submenus
and mobile drawer. Clicking an entry opens its submenu without
changing the current page. Only a submenu destination changes the route. There
is no separate module selector or application transition. One host iframe session
supplies theme, locale and delegated transport. First entry verifies host context
and ERP module settings before opening the requested backend and mounting navigation.
Business Directory and the existing Base Settings destinations are permanent.
The other modules appear according to activation, existing access permissions and
the person's saved sidebar choices. [Module activation companion](../architecture/module-activation-plan.md)

Later destinations load inside the shared shell, keeping navigation available.
Identity or delegated transport failure returns to the full startup gate.
Module readiness is evaluated separately, so a failing optional module leaves
unrelated routes usable while the shared API responds. Identity changes clear
all module sessions, and page navigation cancels obsolete initialization.
The CRM assistant keeps its own runtime.

The root build produces one `dist` artifact with module-owned views and user
guides. Existing route paths, module identifiers and migration ownership are
preserved. The `crm-site` workflow binds `VITE_ERP_FASTAPI_RELEASE_UID` to the
existing `crm` resource in the site's Environment. That release serves all
ERP business routes and Settings. Local requests use `ERP_LOCAL_API_ORIGIN`
(default `http://127.0.0.1:38641`). Connectors and Tau use their own targets.
See the [deployment guideline](../architecture/erp-expansion-plan.md#required-module-deployment-guideline).

Verify one browser origin, all submenu expansions, direct URLs, back/forward,
startup and failed-readiness gates, mobile navigation, existing CRM routes,
Business Directory and Catalog flows, docs links, typecheck, combined build and theme audit.
Local MetaTables SQLite is the only allowed mutation/test persistence target.

The global Documentation link uses the SDK rail footer application slot and a
native `/docs/` anchor. It opens the shared ERP help landing. In a one-module
build it appears as a destination in the
existing one-level panel. Ordinary clicks honor the shared dirty-navigation guard
before loading the documentation page; modified clicks retain native behavior.

## Documentation composition

`documentation/erp/docusaurus.config.mjs` is the only Docusaurus site configuration.
It builds all authored `docs/` content into `dist/docs/`. Every page uses the same
sidebar: **General → Overview**, then **Modules → CRM, Business Directory, Catalog,
Settings**. The global help landing belongs to `docs/index.md`; module pages remain
under `docs/crm`, `docs/base` and `docs/catalog`. Settings projects Base's
configuration guides into its own group without duplicating pages or ownership.

Module manifests and generated sidebar fragments remain under `documentation/<module>`.
`documentation/erp/navigation.json` determines the shared group order and Base
page placement; `sidebars.mjs` composes those module fragments. Explicit page
slugs preserve existing feature Help URLs. `/docs/crm/` is now the CRM overview,
and `/docs/` introduces the whole ERP. Module overview pages use the section
contract; the global overview uses the home contract.

`npm run docs:sync` regenerates module and global summaries. `npm run docs:check`
checks module contracts, complete shared sidebar coverage and unique slugs.
`npm run build:docs` builds the entire guide, including when invoked through a
legacy module build alias. `npm run docs:dev` serves that same guide composition.
Do not run its dev server and build concurrently because generated files are shared.

`tests/application/documentation.browser.mjs` checks every built guide, the shared
navigation on desktop and mobile, both themes, cross-module links and the app's
Documentation link, including unsaved-draft protection. It uses the built preview
on 4175 and local app on 5175 by default; its ERP_TEST_ARTIFACT_ORIGIN and
ERP_TEST_APP_ORIGIN overrides must refer to local servers. It saves no records.

### Local verification — 17 November 2026

After the shared documentation change, `npm run docs:check`, all nine existing
unit test files, the root TypeScript/Vite/Docusaurus build, the SDK theme audit
and `git diff --check` passed. The documentation browser check passed all 45
built pages at 375 and 1280 pixels in light and dark themes, including sidebar
order, links between modules, the Settings group, footer keyboard activation,
native new-tab behavior and unsaved-draft cancel/discard handling. Screenshots
confirmed the complete mobile drawer and desktop sidebar.

The existing shared-module navigation check and both Base and Catalog Help
round-trip checks also passed against the local app and built artifact. These
checks saved no records. This verifies local behavior only; no hosted deployment,
workflow reconciliation, push or release tag was performed.

Marketing now contributes Mailings and Subscribers to the same navigation/artifact.
Its independently gated transport and three guides retain General/Modules ordering.
The 63-guide browser run and existing submenu/history/mobile checks pass; backend
release remains separate and unapproved. See ../marketing/README.md for evidence.

Inventory contributes Movements, Stock balances, Stock items and Locations to the
same artifact, with independent readiness/transport and five guides. The 68-guide
General/Modules navigation checks pass; Finance-owned valuation entries are reviewed
in Inventory detail through the owner read contract. See ../inventory/README.md.
