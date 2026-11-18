# Main Sequence ERP frontend

One static site contains CRM, Business Directory, Catalog and Settings in the main left navigation.
ERP Base is the architectural backend module; its screens are organized into Business Directory and Settings.
Those two entries always appear. Administrators activate optional modules under
**Settings → Modules**, and each user can customize their menu under
**Settings → User Preferences**. [Module settings and local setup](engineering/architecture/module-activation-plan.md)

- [Shared application decision](engineering/application/single-erp-site.md)
- [CRM maintainer guide](engineering/crm/README.md)
- [Business Directory maintainer guide](engineering/base/README.md)
- [Expansion plan](engineering/architecture/erp-expansion-plan.md)

Start the shared API using the [local setup](engineering/architecture/module-activation-plan.md),
then run `npm run dev` for the local site on port 5175. `npm run build` produces
one `dist/` artifact with all included modules and their user guides. The existing
`.mainsequence/workflows/crm-site.yaml` owns the one static-site resource.
Platform deployment requires explicit user approval.

Open **Documentation** at the bottom of the left menu for the shared help site.
Its sidebar starts with **General**, followed by **Modules**: CRM, Business
Directory, Catalog and Settings. `npm run docs:dev` previews the complete guide;
`npm run docs:check` validates its module pages and shared navigation.
