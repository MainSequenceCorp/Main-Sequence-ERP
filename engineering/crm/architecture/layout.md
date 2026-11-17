# CRM domain layout

CRM is the currently implemented ERP domain. Existing business behavior and public
URLs are preserved. Future domains can use parallel folders when implemented.

| Material | Owner |
| --- | --- |
| Business source | `src/erp/crm/` |
| Tests and fixtures | `tests/erp/crm/` |
| User or API documentation | `docs/crm/` |
| Maintainer guidance | `engineering/crm/` |
| Instructions and agent definition | `.agents/domains/crm/` |
| Project development skills | `.agents/skills/domains/crm/development/` |
| Domain scripts | `scripts/erp/crm/` |

SDK-managed skill namespaces and repository build/deployment manifests retain
their tool-owned locations. File ownership and original paths are recorded in
[file-moves.json](file-moves.json).

The root Vite entry composes `src/app/App.tsx`, existing platform adapters and CRM.
Guide tooling lives in `documentation/crm/` and `scripts/erp/crm/docs/`; it reads
`docs/crm/` and emits the same `dist/docs/` help URLs. `assets/erp/crm/public/` is
Vite's public directory, so emitted icon and manifest URLs remain stable.

Run `npm test`, `npm run docs:check`, `npm run build` and the CRM browser suites
from the repository root with Node 24. Local development uses
`node scripts/erp/crm/dev-stack.mjs`.
