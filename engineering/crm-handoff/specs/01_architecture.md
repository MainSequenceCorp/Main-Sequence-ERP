# 01 — Architecture and application boundaries

## Runtime topology

```text
Existing Main Sequence Command Center
  └─ embedded static release: Vite / React / TypeScript
       ├─ Command Center iframe client + host theme/context
       ├─ SDK navigation / lists / details / layout / feedback
       └─ delegated fetchFastApi(ResourceRelease UID, relative path)
            └─ Main Sequence FastAPI release
                 ├─ platform-injected request identity
                 ├─ existing authorization + directory adapters
                 ├─ typed CRM commands and query services
                 ├─ MetaTable registry + governed SQL gateway
                 └─ platform-managed relational MetaTables

Existing platform job execution
  └─ bounded deterministic transfer worker
       └─ same policy, commands and MetaTable gateway

Optional separate Tau release
  └─ thin SDK create_app + project .tau extensions
       └─ same authorized CRM service/API boundary
```

Sources: M01–M09 for backend boundaries; C05–C13 for embedding and frontend lifecycle; T01–T05 for Tau.

## Proposed repository layout

Use one Git root so package installers and coding assistants agree on the project root. Python and npm have independent lockfiles. Keep engineering docs separate from the served user guide.

```text
AGENTS.md
pyproject.toml                 # Python application + dependencies; uv.lock committed
uv.lock
package.json                   # Vite application + CC SDK; npm lock committed
package-lock.json
index.html
vite.config.ts
tsconfig.json
src/                           # Vite frontend, never Python
  app/{bootstrap,navigation,routes,readiness}.tsx
  transport/fastapi.ts
  resources/{contacts,companies,deals,tasks,notes,tags,activity,transfers}/
  features/{pipeline,merge,transfer,settings}/
  contracts/                   # generated/maintained CRM wire types, not copied CC schemas
api/crm/main.py                 # FastAPI ASGI entry point; thin factory wiring
python/mainsequence_crm/
  application.py
  config.py
  identity.py
  policy.py
  directory.py
  api/{dependencies,errors,routes}/
  schemas/
  services/{contacts,companies,deals,tasks,notes,transfers,settings}.py
  db/{base,models,registry,gateway,queries,mutations}.py
  migrations/{__init__,env}.py
  migrations/versions/         # created through Main Sequence migration CLI
  portability/{profiles,normalize,plan,apply,export}.py
  workers/transfers.py
jobs/run_transfer_jobs.py
contracts/                     # CRM-owned schemas + external contract bindings
fixtures/
tests/{unit,contracts,postgres,mainsequence,e2e}/
specs/                         # engineering docs; do not serve
 docs/                         # actual app user help; created by official docs initializer
 documentation/                # user-guide navigation/build configuration
.agents/skills/mainsequence_crm_development/# application-owned coding skills from this pack
.agents/skills/mainsequence/    # SDK/platform-owned; never hand-edit
.agents/skills/metatables/      # MetaTables client-owned; never hand-edit
.agents/skills/command-center/  # npm SDK-owned; never hand-edit
.agents/skills/ms_tau_sdk/      # optional SDK-owned
```

Python packaging uses a src-layout under `python/`; declare package discovery accordingly. Vite uses root `index.html` and `src/`. Do not put a second application router or runtime server in the Python package. Run the documentation initializer at the same Git/npm root; its build-time documentation toolchain is not a second production business backend.

## Dependency policy

Pin the reviewed platform packages first: `mainsequence>=9.0.2,<10` with its MetaTables client `mainsequence-metatable>=0.1.6,<0.2` (imported as `metatables`), Command Center SDK `0.4.1`; add `ms-tau-sdk==1.2.8` only for the optional agent lane. Resolve FastAPI, React, Vite, TypeScript and test dependencies into lockfiles against those packages' actual compatibility declarations. Do not invent unverified version ranges or promise an untested combination. Source commit and package version must agree; a checkout at a newer main does not silently supersede this contract baseline. The M-series source pins still record the `mainsequence` 8.1.21 MetaTables implementation; for MetaTables, follow the current client contract described in `02_metatables_and_integrity.md`.

Use Python 3.13 or a later version explicitly tested by the target SDKs. `uv sync --locked` and `npm ci` are the normal repeatable install paths after lockfiles exist. The Python API must not install the npm package to discover schemas; it reads the pinned language-neutral contract checkout/bundle through the validation script.

## Identity and authorization

FastAPI dependencies consume only `request.state.user_uid` and, for display, `request.state.user.username`. Missing injected state on a protected request fails closed. No auth header parsing, local/deployed mode switching, self-issued JWTs, copied Supabase users, password reset endpoints, or `User.get_logged_user()` calls in routes.

Application services receive an immutable `ActorContext` containing the authenticated user UID, trusted workspace UID, request/command UID and the verified policy decision. The UID from an iframe initialize message is not authentication. No request may set its own workspace, role, author or audit actor.

The **existing authorization integration** must answer read, create, edit, archive, merge, transfer and configuration permissions. The names in `contracts/capabilities.json` are application capabilities, not a new identity/role store. Map them to the user's existing policy once. Never ship a default `allow_all` adapter. The directory integration returns selectable existing user UUIDs and safe display labels; owner assignment is checked server-side. Imports may preserve an unresolved historic author label, but may not silently create users or falsely attribute their actions to the importer.

Workspace isolation is enforced in SQL even after policy allows a request. Every relation uses `(workspace_uid, referenced_uid)` against a unique pair on the parent. A UUID that belongs elsewhere is treated as not found. Permission-filtered lists, counts, discovery and detail must agree.

## Runtime MetaTable registry

Migration and runtime are different processes. Do not assume class caches populated during `migrations upgrade` survive into an API process. At successful finalization, an application-owned catalog-refresh hook can produce a deployment binding artifact using **only** `context.metatable_models` and `context.registered_metatables` (M03/M07). The exact serialization of that hook's SDK objects is validated against the installed package in ticket B02; this pack does not invent an SDK export function.

The application's `RegistryPort` consumes a trusted binding artifact or existing platform deployment resolver. It returns, per logical table: MetaTable UID, canonical DataSource UID, physical name/schema, provider registry UID and active lifecycle state. These are operational metadata, not browser parameters. Verify the table's authored name and schema match the expected model, all tables belong to the correct provider/workspace deployment, and all are active. Fail readiness on missing/ambiguous/stale bindings. Do not call `.register()`, `prepare_for_alembic()`, or private `_bind_meta_table()` to repair runtime startup.

The gateway holds this mapping independently of SQLAlchemy class caches. Compile using the authored SQLAlchemy tables only after validating their physical names against the resolved catalog. Send each statement with the binding's DataSource; the engine enforces the caller's permissions on every table a join, subquery or DML CTE touches, so build no declared table scope. No raw SQL endpoint is exposed to the browser.

## Execution and cancellation

`mainsequence` exposes synchronous network operations. Do not block the ASGI event loop: use synchronous FastAPI route dependencies/endpoints where appropriate or a bounded thread offload around the SDK call. Request cancellation stops frontend state updates and queued work; it cannot guarantee an already-submitted database command was cancelled. Command idempotency is therefore mandatory for retryable mutations.

Transient reads may retry within a bounded gateway policy. A timed-out write has an **unknown outcome**, not an automatic failure: look up its command receipt under the same idempotency key before any retry. Never regenerate a key for an uncertain outcome. Audit payloads, API errors and logs must omit credentials and SQL bind values containing personal content.

## Configuration

Required trusted inputs: existing platform policy/directory integration, workspace UID, active MetaTable bindings, selected FastAPI release UID for the static application, exact allowed parent origin(s), and default workspace currency/timezone. Browser-build configuration contains no token or database URI. Operational limits are configuration with tested defaults: list pages 25/max100, discovered explicit actions max200, staging upload max20 MiB, max20,000 rows per initial transfer, max128 KiB normalized row, and worker batch max200. These are proposed v1 limits, not observed platform limits; revise only with measured capacity and matching UI copy.
