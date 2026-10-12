# Project-owned coding skills

Install outside SDK-managed folders. Each skill includes YAML frontmatter, task-specific workflow, exact source/spec routing and agents/openai.yaml. These are coding-assistant skills, not autonomous runtime tool permissions.

| Skill | Scope |
|---|---|
| [build-mainsequence-crm-metatables](.agents/skills/mainsequence_crm_development/build-mainsequence-crm-metatables/SKILL.md) | CRM MetaTables backend |
| [build-mainsequence-crm-api](.agents/skills/mainsequence_crm_development/build-mainsequence-crm-api/SKILL.md) | CRM FastAPI contracts |
| [build-mainsequence-crm-portability](.agents/skills/mainsequence_crm_development/build-mainsequence-crm-portability/SKILL.md) | CRM import and export |
| [build-mainsequence-crm-frontend-shell](.agents/skills/mainsequence_crm_development/build-mainsequence-crm-frontend-shell/SKILL.md) | CRM embedded frontend shell |
| [build-mainsequence-crm-frontend-resources](.agents/skills/mainsequence_crm_development/build-mainsequence-crm-frontend-resources/SKILL.md) | CRM resource screens |
| [build-mainsequence-crm-frontend-pipeline](.agents/skills/mainsequence_crm_development/build-mainsequence-crm-frontend-pipeline/SKILL.md) | CRM pipeline and merge UI |
| [build-mainsequence-crm-frontend-transfers](.agents/skills/mainsequence_crm_development/build-mainsequence-crm-frontend-transfers/SKILL.md) | CRM migration frontend |
| [verify-mainsequence-crm-frontend](.agents/skills/mainsequence_crm_development/verify-mainsequence-crm-frontend/SKILL.md) | CRM frontend verification |
| [integrate-mainsequence-crm-tau](.agents/skills/mainsequence_crm_development/integrate-mainsequence-crm-tau/SKILL.md) | CRM optional Tau integration |

The five frontend-focused skills cover shell/transport, resources, pipeline/merge, transfer UI and verification/docs. The two backend skills and portability skill own Python implementation. Tau is separate and optional.

See [installation and handoff instructions](START_HERE.md). Existing SDK skills remain authoritative for their published APIs and lifecycle; project skills add CRM behavior only.
