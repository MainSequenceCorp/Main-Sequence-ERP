# Main Sequence ERP frontend

One static site contains CRM, Business Directory and Administration in the main left navigation.
ERP Base is the architectural backend module; its screens are organized into Business Directory and Administration.

- [Shared application decision](engineering/application/single-erp-site.md)
- [CRM maintainer guide](engineering/crm/README.md)
- [Business Directory maintainer guide](engineering/base/README.md)
- [Expansion plan](engineering/architecture/erp-expansion-plan.md)

Run `npm run dev` for the shared local site on port 5175. `npm run build` produces
one `dist/` artifact with both modules and their user guides. The existing
`.mainsequence/workflows/crm-site.yaml` owns the one static-site resource.
Platform deployment requires explicit user approval.
