# One ERP static site

Decision: 17 November 2026, updated at the user's request before implementation.

The existing root Vite application is the single Main Sequence ERP static site.
CRM, Business Directory and Administration are entries in its primary left navigation. Existing
CRM work areas remain in CRM's contextual navigation, with their URLs preserved.
Future modules register another primary entry and their own contextual routes.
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
Business Directory must work when the CRM API is offline. Identity changes clear
both module sessions; page navigation cancels obsolete initialization. Existing
CRM assistant behavior remains within CRM and is not extended to other modules.

Base owns its views under src/erp/base, but has no separate HTML entrypoint,
Vite root, static-site resource or production release. Root npm build produces
one dist artifact with CRM, Business Directory and Administration routes and
both user guides.
Base guide URLs move beneath /docs/directory; existing CRM URLs remain stable.
Internal API paths, migration ownership and domain identifiers remain unchanged.

The existing crm-site workflow/resource identity is retained. A future approved
release binds the Base API in the same Environment with VITE_BASE_FASTAPI_RELEASE_UID.
Until that binding exists, hosted builds expose CRM only; local development can
verify both through their separate loopback APIs. No new workflow is activated,
no push/tag is authorized, and no platform deployment is performed by this change.
Backend workflows and migrations remain module-specific. The frontend has one
ERP release and rebuilds its one artifact when included frontend code changes.

Verify one browser origin, both submenu expansions, direct URLs, back/forward,
startup and failed-readiness gates, mobile navigation, existing CRM routes,
Business Directory flows, docs links, typecheck, combined build and theme audit.
Local MetaTables SQLite is the only allowed mutation/test persistence target.
