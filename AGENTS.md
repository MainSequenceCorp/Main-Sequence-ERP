# Repository instructions

## Read across repositories, change only the assigned repository

This file governs agents assigned to `MainSequenceCorp/Main-Sequence-ERP`.
Before work, verify the assigned root with `git rev-parse --show-toplevel`
and the binding with
`git remote get-url origin`. Stop on a mismatch.

**Read-only cross-repository inspection is allowed.** For diagnosis, design
and review, you may enter existing checkouts or use authorized remote source
tools to search, read and compare relevant code, tests, documentation,
configuration and Git history. Inspection requires no GitHub issue or
additional approval. Identify the repository and revision when reporting
findings. Distinguish local edits from released and running behavior.

Keep all changes, builds, tests, commits and release work in this frontend.
Never clone, modify, run, build, test, commit, push or deploy another project.
This includes indirect actions through linked paths, worktrees, scripts,
shared launchers, remote tools or delegation. Use published interfaces for
integration. Reading source alone cannot verify a deployment.

**Coordinate work owned elsewhere through GitHub issues only.** Consume
published contracts, released packages and authorized APIs. For work owned
elsewhere, search for an existing issue or, when authorized, file one from
here. Link `owner/repository#number` to the local issue with redacted evidence,
the required contract and acceptance tests. If filing is unavailable, keep a
draft and report the blocker. Mark the dependent part blocked and continue
independent local work. Never bypass the dependency or assign a second agent
to implement it. The owning repository's agent handles its ADR, implementation,
tests, release and issue closure. Resume dependent work when the published
interface is available and verified here. Resolve and close only local issues.

## Development workflow

For development, investigation, issue creation or architectural review in
Main-Sequence-ERP, use [develop-erp-frontend](.agents/skills/domains/erp/development/develop-erp-frontend/SKILL.md).
Follow its evidence and ownership rules and the [engineering issue template](.github/ISSUE_TEMPLATE/engineering-change.md).
Write or amend an ADR before implementing an architectural change.

### ADR scope and traceability

Write for the developer implementing or reconstructing the change. Cover only
the decision and work in scope. Omit tours of other modules, unrelated roadmaps
and generic feature summaries. Mention a dependency only at the exact handoff
the change requires. Link its contract instead of describing its internals.

Distinguish proposed, implemented and verified behavior. Identify affected
paths and symbols. For each new or changed model specify its purpose, fields,
types, nullability, identity, scope, relationships, constraints, lifecycle
and migration impact. Trace a concrete example through the operations, writes,
permissions, failure and retry paths, and observable results. Include testable
acceptance cases. As work lands, record the actual changes, revisions, checks
and outstanding gaps in the ADR. Never describe a proposal as shipped.

### Development and release boundaries

Module development, mutation tests and first deployments must use verified
MetaTables local mode (ready SQLite runtime and expected local DataSource).
Platform deployment requires explicit user approval after local verification.
Do not push commits/tags or reconcile workflows that can deploy before approval.
Local commits do not authorize deployment. Follow the module sequence and gates
in [the ERP expansion plan](engineering/architecture/erp-expansion-plan.md).

Base work under `src/erp/base/`, `api/erp/base/`, `tests/erp/base/`,
`docs/base/`, `documentation/base/`, `engineering/base/`, and
Base configuration/scripts/jobs must read [.agents/domains/base/AGENTS.md](.agents/domains/base/AGENTS.md)
before editing. This includes Base module registration and build composition.

Maintain each business domain independently. CRM work in `src/erp/crm/`,
`api/erp/crm/`, `src/agents/crm/`, `api/agents/crm/`, `tests/erp/crm/`,
`docs/crm/`, `documentation/crm/`, `engineering/crm/`, `scripts/erp/crm/`,
`config/erp/crm/`, `jobs/erp/crm/`, domain assets, and CRM agent resources
must read [.agents/domains/crm/AGENTS.md](.agents/domains/crm/AGENTS.md) before editing.
This also applies when changing the root composition, toolchain or workflows for CRM.

Follow [Build ERP forms](.agents/skills/domains/erp/development/build-erp-forms/SKILL.md)
for every new or changed ERP form, record picker, or display-name contract for
a selectable record in this checkout. Report changes to embedded connector
forms or API projections through issues in the respective owner repositories.

Project-owned skills live under `.agents/skills/domains/`. Installed SDK skill
namespaces remain managed by their installers. Preserve injected identity,
existing public contracts and the repository's deployment resource identities.

For every ERP model or project ontology change, follow
[Maintain the ERP relationship map](.agents/skills/domains/erp/development/maintain-erp-relationship-map/SKILL.md).
Update the shared React map alongside changes to business concepts, roles,
relationships, or their meaning. Handle changes originating in the API through
a linked frontend issue using the published contract.

The frontend is one ERP static site and root build. Business Directory is the
user-facing Base module; CRM and installed modules belong in the main left
navigation. Keep module-owned views and guides inside this shared artifact,
with one shared backend deployment and module-owned models and migration providers.
The [deployment guideline](engineering/architecture/erp-expansion-plan.md#required-module-deployment-guideline)
supersedes older per-module release instructions.
