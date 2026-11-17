# One ERP static site

Decision: 17 November 2026, updated at the user's request before implementation.

The existing root Vite application is the single Main Sequence ERP static site.
CRM, Business Directory, Catalog and Administration are entries in its primary left navigation. Existing
CRM work areas remain in CRM's contextual navigation, with their URLs preserved.
Catalog contains products/services, categories and units. Future modules register another primary entry and their own contextual routes.
The architectural Base module supplies both Business Directory and Administration.
Directory contains people, organizations, affiliations and addresses, with a
Personal section for the requester's own preferences. Administration contains
operating companies, numbering, shared defaults and reference data (geography,
languages and currencies). These are frontend navigation groups; Base retains
one API, model owner and migration provider. Existing backend permissions govern
read and write access. Existing resource URLs are preserved.

The SDK's depth-two navigation shell owns the left application menu, submenus
and mobile drawer. Clicking an entry opens its submenu without
changing the current page. Only a submenu destination changes the route. There
is no separate module selector or application transition. One host iframe session
supplies theme, locale and delegated transport. First entry verifies host context
and the requested backend before mounting navigation. Later destinations load
inside the shared shell, keeping navigation available. Identity or delegated
transport failure returns to the full startup gate.
Business Directory and Catalog must work when the CRM API is offline. Catalog
also works without the Base API. Identity changes clear all module sessions; page navigation cancels obsolete initialization. Existing
CRM assistant behavior remains within CRM and is not extended to other modules.

Base owns its views under src/erp/base, but has no separate HTML entrypoint,
Vite root, static-site resource or production release. Root npm build produces
one dist artifact with CRM, Business Directory, Catalog and Administration routes
and all three module guides. Catalog owns src/erp/catalog and /docs/catalog.
Base guide URLs move beneath /docs/directory; existing CRM URLs remain stable.
Internal API paths, migration ownership and domain identifiers remain unchanged.

The existing crm-site workflow/resource identity is retained. A future approved
release binds the Base API in the same Environment with VITE_BASE_FASTAPI_RELEASE_UID.
Catalog independently uses VITE_CATALOG_FASTAPI_RELEASE_UID in the same Environment.
Hosted builds expose only explicitly bound modules; local development verifies
CRM, Base and Catalog through their separate loopback APIs. VITE_CATALOG_ENABLED=false
omits Catalog navigation even when a binding exists. No new workflow is activated,
no push/tag is authorized, and no platform deployment is performed by this change.
Backend workflows and migrations remain module-specific. The frontend has one
ERP release and rebuilds its one artifact when included frontend code changes.

Verify one browser origin, all submenu expansions, direct URLs, back/forward,
startup and failed-readiness gates, mobile navigation, existing CRM routes,
Business Directory and Catalog flows, docs links, typecheck, combined build and theme audit.
Local MetaTables SQLite is the only allowed mutation/test persistence target.
