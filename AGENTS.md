# Repository instructions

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
