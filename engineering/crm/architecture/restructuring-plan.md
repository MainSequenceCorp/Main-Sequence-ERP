# CRM domain restructuring plan

Status: relocation implemented locally, 2026-11-17. See [the implemented layout](layout.md)
and [verification evidence](../verification/domain-relocation.md).
The following records the agreed scope and compatibility decisions.
This supersedes the earlier source-focused plan, including its instruction to
leave the existing documentation and project-owned skill directories ungrouped.

## Scope and ownership rule

Relocate the existing CRM as one complete domain across both repositories:
business code, agent implementation and definitions, instructions, skills, tests,
fixtures, documentation, configuration, jobs, scripts and assets. Preserve existing
behavior, data, published URLs and deployed identity. Keep the frontend and API in
their current separate repositories.

Every existing application-owned file must have an owner in the move inventory:
CRM, genuinely domain-neutral infrastructure, or a documented compatibility shim.
A generic filename such as `test_application.py`, `bootstrap`, `config` or `docs`
does not make CRM-specific content shared. Keep CRM-owned material together.

Only the CRM domain is populated. This is not an implementation of Finance, Sales,
new agents, cross-domain workflows, a generic plugin system or new business tools.
The naming convention permits future domain agents without claiming that directory
names alone create agents, isolate their tools or enable multiple deployments.

## Complete domain map

Paths apply in the repository that owns the relevant files; the frontend does
not acquire a Python runtime or a second copy of the API agent.

| Responsibility | Target owner/path |
| --- | --- |
| CRM business code and frontend features | `src/erp/crm/` |
| CRM API and MCP adapters | `api/erp/crm/` in the API repository |
| CRM agent implementation | `src/agents/crm/` in the API repository |
| CRM agent runtime entrypoint | `api/agents/crm/` in the API repository |
| Domain instructions and agent definition | `.agents/domains/crm/` |
| Project-owned development skills | `.agents/skills/domains/crm/development/` in each repository |
| Existing frontend CRM business-usage skill mirror | `.agents/skills/domains/crm/usage/` |
| Runtime instructions authored for the CRM agent | `.tau/domains/crm/SYSTEM.md` in the API repository |
| Existing runtime/business skill pack | `.tau/skills/crm/` in the API repository |
| All CRM tests, including agent and documentation tests | `tests/erp/crm/` |
| CRM test fixtures, mocks and snapshots | `tests/erp/crm/fixtures/`, `support/`, `snapshots/` as needed |
| Frontend CRM user-guide sources | `docs/crm/` |
| API CRM concepts, reference, decisions and delivery docs | `docs/crm/` in the API repository |
| CRM guide build configuration/navigation/static files | `documentation/crm/` in the frontend |
| CRM maintainer documentation and dated evidence | `engineering/crm/` |
| CRM configuration | `config/erp/crm/` |
| CRM jobs | `jobs/erp/crm/` |
| CRM scripts, launch helpers and verification | `scripts/erp/crm/` |
| CRM UI/agent assets | `assets/erp/crm/`, including `assets/erp/crm/agent/` |

Root manifests, dependency locks, package build configuration and actual shared
application/platform infrastructure remain at their appropriate root/shared paths.
SDK-managed `.agents/skills/` namespaces remain exactly where their installers own
them. The existing platform workflow declarations remain in their mandated root
location and keep their current resource keys.

## 1. Source code

Frontend target:

```text
src/
  main.tsx
  app/
    App.tsx                         # Existing application composition/startup
  platform/
    command-center/
      iframe-session.ts
    localization/                   # Only existing domain-neutral locale support
  erp/
    crm/
      api.ts
      api-error.ts
      models.ts
      routes.ts
      navigation.tsx
      Resources.tsx
      Pages.tsx
      TransferPages.tsx
      styles.css                    # CRM-specific styles
      records/                      # Current crm-records/
      interactions/
      solution-selling/
      campaigns/
      emails/
      prompts/
      google-workspace/
      assistant/
        Assistant.tsx
        assistant-config.ts
```

Move existing feature directories wholesale. Root CRM API/model/route/resource
files move under `src/erp/crm/`; root assistant files move into its `assistant/`.
Keep CRM URL allowlists, resource normalization and Prompt-specific mappings in
CRM's `api.ts`. Preserve lazy imports and style import ordering. Move a rule or
stylesheet into `platform` only if its existing responsibility is domain-neutral.
Keep the current startup/reconnect logic; do not introduce a module registry.

API target:

```text
src/
  erp/
    crm/
      models/ contracts/ services/ repositories/
      metatables/ platform/ portability/
      solution_selling/ campaigns/ google_workspace/ emails/
      config.py
  agents/
    crm/
      discovery.py                  # Current src/crm/assistant_runtime.py
      local_mcp.py                  # Current api/tau/local_mcp.py
  crm/
    migrations/                     # Explicit historical compatibility location
api/
  erp/crm/                          # Current api/crm/ implementation
  agents/crm/main.py                # Current api/tau/main.py
  crm/                              # Required legacy import/entrypoint facades
  tau/                              # Required legacy agent entrypoint facades
```

Move CRM-specific platform adapters with CRM. Keep REST and MCP on the same
business services. Required old entrypoints re-export the same application object;
they must not construct duplicate runtimes. Audit `Path(__file__).parents[...]`,
package resources, dynamic imports and subprocess entrypoints at the new depth.

Preserve `/api/crm/v1/`, `/extensions/...`, `/mcp`, tool names, payloads, permissions,
caller verification, version fences and retry behavior. Maintain current browser
routes and the existing agent binding. No database changes are part of this move.

## 2. .agents and domain agents

`.agents` is explicitly part of the relocation:

```text
AGENTS.md                           # Repository rules and domain-routing index
.agents/
  domains/
    crm/
      AGENTS.md                     # CRM-specific guidance across all CRM paths
      agent_card.json               # API only: authored existing CRM Agent Card
  skills/
    domains/
      crm/
        development/                # Move mainsequence_crm_development here
          <existing-skill>/SKILL.md
        usage/                      # Frontend only: move mainsequence_crm here
          crm-core/
          crm-deals/
          crm-campaigns/
          solution-selling/
    command-center/                 # Managed; preserve installed location
    command-center-ai/              # Managed; preserve installed location
    mainsequence/                   # Where installed; managed
    ms-command-center/              # Where installed; managed
    metatables/                     # Managed
    ms_tau_sdk/                     # API; managed
  agent_card.json                   # API only: canonical deployed-card projection
```

Move repository-owned development skills in both checkouts, including references
and any `agents/openai.yaml` files inside each skill. Move the frontend usage pack
as a group. Preserve skill names, internal relative references and tool allocation;
update physical-path references to source/test/documentation locations. Verify
skill discovery at the new nesting and remove obsolete authored duplicates.

Move CRM-specific repository guidance into `.agents/domains/crm/AGENTS.md`. Root
`AGENTS.md` explicitly routes work on CRM source, tests, docs, scripts and agent
files to that guidance. Keep root platform-managed scaffold sections intact.
A nested instruction file outside a source directory is not automatically applied:
update explicit routing/context loading and verify the effective instructions.
Where scoped source `AGENTS.md` files are needed, make them short pointers rather
than independently authored copies of domain policy.

The API's existing Agent Card becomes domain-owned under `.agents/domains/crm/`.
The platform currently indexes the exact root `.agents/agent_card.json` path at the
committed revision. Retain that root file as a deterministic, tracked projection
of the CRM card, checked byte-for-byte before publication. Root generation must
happen before commit/indexing, not only inside a deployment image. Preserve the
card's identity and contents. The frontend currently has no Agent Card; do not
create a second agent there.

This minimal projection is part of path compatibility, not a new agent-management
framework. Keep one authored source and reject a stale root projection. Do not
claim the platform discovers cards from arbitrary domain subdirectories.

### Runtime files and source ownership

```text
.tau/
  domains/crm/
    SYSTEM.md                       # Authored existing CRM runtime instructions
  skills/crm/
    crm-core/
    crm-deals/
    crm-campaigns/
    solution-selling/
  SYSTEM.md                         # Required canonical projection of CRM prompt
  extensions/crm.py                 # Thin required loader of CRM-owned adapter
src/agents/crm/                      # Agent implementation, not business services
api/agents/crm/main.py               # Same existing Tau create_app entrypoint
```

Move the existing system prompt to the domain-owned path and retain an identical
canonical root projection. Keep the runtime workspace unchanged so local history
continues using the same workspace identity. The `.tau/extensions/crm.py` loader
imports the relocated adapter; it contains no duplicate business implementation.

Move existing `.tau/skills/` contents under `.tau/skills/crm/`, preserving their
internal layout. Point the API skills publisher at the CRM pack root so resource
identifiers and `skill://` paths remain stable; verify this against actual
publication, digests and permission checks. Keep the six mirrored CRM business
skills aligned with the frontend usage pack, and retain the API-only workflow
skill in the runtime pack. Development skills and runtime business skills remain
separate responsibilities even though both now have explicit domain ownership.

Preserve current instructions, effective tools, provider/model settings, requester
permissions, tool exclusions, sessions and Agent identity. Test these properties;
a directory boundary is not a security boundary. Adding another domain later must
bind only its selected runtime resources, not indiscriminately load all domain
packs into every agent.

Current deployment constraint: the installed platform guidance permits at most
one Harness Agent per CodeRepositoryBranch. The folder structure supports domain
ownership, but concurrent deployed domain agents need a separately supported
repository/runtime arrangement. This CRM-only move neither adds agents nor changes
that platform contract.

## 3. Tests, fixtures and verification are domain-owned

Both repositories use the domain as the primary test boundary:

```text
tests/
  erp/
    crm/
      unit/
      integration/                  # API/contract/storage as applicable
      browser/                      # Frontend suites
      agent/                        # Existing runtime/MCP/skill tests as applicable
      documentation/                # Guide and API documentation tests
      fixtures/
      support/                      # Fixture servers and harnesses
      snapshots/                    # Only if existing snapshots are present
      conftest.py                   # API CRM-specific fixtures
```

All current tests that depend on CRM records, routes, config, agent behavior or
CRM documentation move here, including files presently called `test_application`,
`test_structure`, `test_catalog`, `test_deployment_workflow`, `bootstrap`,
`localization` or `docs-artifact`. Share tests only when their actual assertions
are domain-neutral; do not create empty shared suites for symmetry.

Examples:

| Current file/group | Destination |
| --- | --- |
| Frontend `tests/*.test.ts` | `tests/erp/crm/unit/`, grouped further only when useful |
| Frontend CRM `*.browser.mjs` | `tests/erp/crm/browser/` |
| `tests/erp/crm/documentation/docs-artifact.browser.mjs` | `tests/erp/crm/documentation/` |
| Fixture servers, prompt API fixture, localization host, CRM test harness | `tests/erp/crm/support/` |
| API CRM model/service/SQL/HTTP tests | `tests/erp/crm/unit/` or `integration/` according to their existing execution |
| `test_tau_runtime.py`, MCP/skill publication and coverage tests | `tests/erp/crm/agent/` |
| `test_documentation.py` | `tests/erp/crm/documentation/` |
| CRM fixtures in root `tests/conftest.py` | `tests/erp/crm/conftest.py` |

Move suite discovery, fixtures and commands together. Replace the frontend's
root-only `tests/*.test.ts` selection with discovery of the moved suites, and
verify every previous case remains collected. Update pytest fixture scope, test
helpers, snapshot references, browser subprocess paths and HTML entrypoints.
Keep the existing assertions; structural checks should enforce new ownership while
preserving authored-model, API-schema and persistence invariants.

## 4. All existing documentation becomes CRM documentation

### Frontend user guide

Move the complete current authored guide from `docs/` into `docs/crm/`:

```text
docs/crm/
  index.md
  contacts/ companies/ deals/ tasks/ interactions/ activity/
  emails/ prompts/ assistant/ settings/ data-transfer/
  campaigns/ solution-selling/ google-workspace/
  SUMMARY.md                        # Generated for this CRM guide
documentation/crm/
  docusaurus.config.mjs
  navigation.json
  sidebars.mjs                      # Generated
  static/
  package.json                      # Existing toolchain scope marker, if required
```

The current guide is CRM-specific. Do not leave its pages in an apparently global
ERP guide, and do not rewrite them as if other modules already exist. The source
move does not add a CRM sidebar level or change visible labels.

Configure Docusaurus to use `docs/crm` as its document root. Document IDs such as
`contacts/index` remain relative to that root; keep `baseUrl: /docs/` and the current
route base. Thus source `docs/crm/contacts/index.md` continues serving its existing
`/docs/contacts/` URL. Account for explicit slugs and verify every prior URL.

Update `documentation/crm/navigation.json`, navigation generation, validation,
link checking and all path-bearing diagnostics to use the CRM source root. The
schema-v2 hierarchy still mirrors the visible CRM menu relative to that root.
Generate `docs/crm/SUMMARY.md` and `documentation/crm/sidebars.mjs`; do not hand-edit
derived files. Update the Docusaurus CLI working directory, package-root lookup,
static asset paths, output-directory calculation and toolchain validator together.
Continue producing the guide at `dist/docs/` in the same application artifact.
Retain a thin root build entrypoint only if an existing tool requires it.

### API documentation

Move the whole current MkDocs content tree under `docs/crm/`, retaining its internal
structure first:

```text
docs/crm/
  index.md
  concepts/
  api/
  delivery/
  crm_core/adrs/
  campaigns_module/
  solution_selling_module/
  google_workspace_module/
```

These names may be simplified later; this change is a move with compatibility.
Set the existing MkDocs configuration's `docs_dir` to `docs/crm`. Relative nav
entries and published paths can then remain unchanged. Update source-path links,
README links and `test_documentation.py`'s route-index path. Preserve ADR history,
dated evidence and implemented-versus-planned status. Run strict MkDocs and verify
API documentation still matches OpenAPI.

### Maintainer documentation and root entrypoints

Move current CRM maintainer guidance and reports into `engineering/crm/`:

```text
engineering/crm/
  README.md
  architecture/restructuring-plan.md
  agents/
  verification/
  proposals/
  legal/
```

The existing email/lead verification reports go under `verification`; the email
integration proposal goes under `proposals`; retained CRM reuse/license notices
remain available under `legal`. Root `README.md`, root `AGENTS.md` and
`engineering/README.md` become concise repository entrypoints and links to the
owning domain, while preserving platform-required sections. They do not retain a
second authored CRM manual. Add small forwarding documents for previously linked
maintainer paths where necessary. Root dependency/package metadata remains root.

## 5. Configuration, scripts, jobs and assets

| Existing material | Domain target and compatibility handling |
| --- | --- |
| API `config/crm.yaml` | `config/erp/crm/settings.yaml`; update loader/package data and preserve values |
| CRM local launcher/bootstrap probes | `scripts/erp/crm/`; keep existing npm/VS Code commands pointing to the moved implementation |
| Frontend guide sync/validation scripts | `scripts/erp/crm/docs/`; genuinely generic parsing helpers may be shared if already independent |
| API CRM configuration/binding/verification scripts | `scripts/erp/crm/`; local-agent check under `scripts/erp/crm/agent/` |
| API `jobs/migrate_crm.py` | `jobs/erp/crm/migrate.py`; retain a thin legacy wrapper for the current workflow |
| Current CRM icons and guide assets | CRM-owned assets/documentation directories; preserve emitted public URLs |
| API `assets/agents/sequence/` and `assets/agents/rolo/` | `assets/erp/crm/agent/` with each existing asset set preserved |
| CRM diagnostic/test evidence | Domain-specific output paths; retain prior evidence and update consumers |

Preserve root public asset paths referenced by HTML, web manifests and workflow
icons through deterministic copies or deliberate updated references. Do not change
icons, branding, resource keys or visual behavior. A domain-owned file and a built
public output have different roles; there must be one authored asset source.

The existing `.mainsequence/workflows/crm-site.yaml` and `crm-api.yaml` remain the
repositories' canonical workflow files. They keep their existing resource names,
identity and deployment dependencies. Update source-path references only when
required by the move, or keep a thin legacy entrypoint; do not invent per-domain
workflow discovery that the platform does not support. Apply the same principle
to `.vscode` entrypoints, `.githooks/pre-push`, root npm scripts and packaging files.

## 6. Required compatibility exceptions

These exceptions are explicit consumers, not places to leave arbitrary CRM code:

| Required path | Owner and treatment |
| --- | --- |
| API `.agents/agent_card.json` | CRM-owned, tracked projection of the domain card before platform indexing |
| API `.tau/SYSTEM.md` | CRM-owned, checked projection of the domain prompt; same runtime workspace |
| API `.tau/extensions/crm.py` | Thin loader into the CRM agent implementation |
| `src/crm/migrations/` and `src.crm.migrations:migration` | Historical CRM migration resources/provider, retained to preserve installed history |
| Existing API/Tau/job import entrypoints | Thin compatibility exports only where callers still require them |
| Root manifests, workflow files and editor/hook entrypoints | Repository composition/tool-owned locations pointing to CRM-owned material |
| Installed SDK skill namespaces | Package-owned; do not relocate or hand-edit |

Preserve migration revision IDs, table/catalog identities, namespace, version
registry and historical resource references. The old migration provider must use
the relocated authoritative model definitions exactly once. Do not regenerate
models/tables or rewrite historical revisions. Verify packaged resources and fresh
process binding, plus fresh/upgrade behavior using disposable SQLite/PostgreSQL.
There is no hosted migration or business-data transformation in this restructuring.

## 7. Implementation sequence

| Step | Work | Required evidence |
| --- | --- | --- |
| 1 | Inventory every tracked and relevant untracked application-owned file in both repositories; assign CRM/shared/compatibility ownership | No omitted files; user changes preserved; baseline suite/routes/tools/docs/agent resources recorded |
| 2 | Relocate frontend CRM and its test fixtures/imports/entrypoints | Existing unit/browser behavior, startup, localization, typecheck, build and theme audit |
| 3 | Relocate API CRM, configuration, scripts/jobs and required facades; move related tests | Same schemas/routes/MCP contracts, permissions and governed SQL; packaged migration resources and fresh/upgrade checks |
| 4 | Relocate `.agents` domain guidance/development/usage packs and existing CRM agent adapters/runtime resources | Skill discovery and publication parity; checked card/prompt projections; unchanged tools/identity/history |
| 5 | Move both documentation trees, builder/navigation/static files, maintainer material and assets into CRM ownership | Same published guide/API URLs, resolved links, generated navigation, strict docs builds and docs tests |
| 6 | Complete script, test-discovery, instruction and reference updates; audit all residual old paths | Every old path has a documented consumer; no duplicate authored domain material; all prior tests collected |
| 7 | Verify the assembled CRM and write domain-owned evidence | Existing CRM behavior only; actual local-agent gate with restart/history and read-back; separate verification categories |

Move the necessary tests/docs with their source step; later steps consolidate and
verify completeness. Separate reviewable moves from any behavioral bugfix. Capture
pre-existing failures rather than attributing them to relocation or weakening tests.
Do not commit, push, deploy or mutate live CRM data as part of producing this plan.

## Acceptance checklist

- CRM source, agents, `.agents` guidance/skills, runtime resources, tests, fixtures,
  all current documentation, scripts/jobs/config and assets have explicit CRM owners.
- No CRM-specific tests or docs remain presented as generic ERP/shared content.
- Only documented toolchain, SDK-managed and compatibility entries remain outside
  the domain directories; each points to one authoritative domain implementation.
- Old and new imports/entrypoints resolve as intended; moved tests are all collected.
- Browser/API URLs, payloads, MCP tools, permissions, version checks, data identities,
  migration history, agent identity and local session history match the baseline.
- Card/prompt projections are synchronized before indexing or launch; agent resource
  discovery is tested rather than assumed from directory nesting.
- Frontend guide and API documentation sources are both under `docs/crm/`; their
  current published routes, labels and content remain valid.
- No new business module, deployed agent, cross-module behavior or database schema
  is introduced.
- Typecheck, unit/contracts, build, theme, browser, docs and live integration results
  are reported separately. The existing actual local-agent pre-push gate still applies.

## Inspected evidence

Frontend references: [application root](../../../src/app/App.tsx),
[API client](../../../src/erp/crm/api.ts),
[current documentation configuration](../../../documentation/crm/docusaurus.config.mjs),
[navigation generator](../../../scripts/erp/crm/docs/sync-docs-navigation.mjs),
[documentation validator](../../../scripts/erp/crm/docs/validate-docs.mjs), and
[maintenance guide](../README.md). Update these references during implementation.

The sibling API repository owns the current root Agent Card, Tau runtime, business
models, migrations and MkDocs documentation. Inspect its `AGENTS.md`,
`src/crm/migrations/__init__.py`, `src/crm/config.py`,
`src/crm/assistant_runtime.py`, `api/crm/mcp_server.py`, `api/tau/`,
`.tau/`, `tests/test_structure.py`, `tests/test_tau_runtime.py`,
`tests/test_crm_skill_pack.py`, `tests/test_mcp_skills.py`,
`tests/test_documentation.py`, and `scripts/verify_local_agent.py` at implementation.

The canonical Agent Card path and one-Harness-Agent-per-branch constraint come from
[installed agent integration guidance](../../../.agents/skills/ms-command-center/agents/code_repository_to_agent/SKILL.md).
The installed CRM, Command Center, Tau and MetaTables guidance governs behavior;
the domain grouping and source locations in this plan follow the user's requested
repository organization. This does not change or fork SDK contracts.
