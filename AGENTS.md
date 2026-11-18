# Repository instructions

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

Project-owned skills live in `.agents/skills/domains/crm/development/` and,
where present, `.agents/skills/domains/crm/usage/`. Installed SDK skill
namespaces remain managed by their installers. Preserve injected identity,
existing public contracts and the repository's deployment resource identities.

The frontend is one ERP static site and root build. Business Directory is the
user-facing Base module; CRM and installed modules belong in the main left
navigation. Keep module-owned views and guides inside this shared artifact,
with one shared backend deployment and module-owned models and migration providers.
The [deployment guideline](engineering/architecture/erp-expansion-plan.md#required-module-deployment-guideline)
supersedes older per-module release instructions.
