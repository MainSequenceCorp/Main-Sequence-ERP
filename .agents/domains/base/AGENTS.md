# ERP Base module

Follow the [repository scope rules](../../../AGENTS.md). Read-only inspection of other repositories is allowed. Keep changes and execution in the frontend. Read `engineering/base/README.md`, its local verification record
and the published Base contract. Obtain any missing API decision or change
through a linked GitHub issue. Step 1 is local-only; CRM extraction
is step 2 and requires a separate ADR and authorization after Base's gates close.

Keep Base services, API, models, metadata, migrations, tests, guide, scripts and
module configuration under Base-owned paths. Only the Base provider owns Base
tables and revisions. Never modify applied revisions or import CRM business code.
Frontend types and view state never own persistence or migration definitions.

Use the installed MetaTables and Command Center SDK skills for the relevant work.
Reuse existing verified platform identity and public SDK contracts. Do not add
Agents, MCP tools or an application user/role database to this API module.

Before migration, test writes or first deployment, verify actual MetaTables local
mode, ready SQLite initialization and the expected local DataSource. Never fall
back to a hosted source. Use a frontend-only launcher and real SDK sign-in with an authorized service.
Never launch other checkouts or claim a mocked sign-in as integration evidence. Keep fixtures local and scoped.

Run the relevant local checks and record limitations. Platform deployment, hosted
migrations and any triggering push, tag or workflow reconciliation require the
user's explicit approval after local evidence is available. Local commits are
permitted. Do not add active Base workflows or start the next module before those
gates are satisfied. Preserve unrelated work from parallel sessions.

The user-facing module is Business Directory inside the one ERP static site.
Use the shared root entrypoint, navigation shell, Vite build and site resource.
Do not create a separate Base website or frontend workflow. Keep its views and
guide module-owned; backend services and migrations remain independently released.
