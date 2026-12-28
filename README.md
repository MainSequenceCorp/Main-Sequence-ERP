# Main Sequence ERP frontend

One static site contains ERP, its [user guide](docs/index.md) and
[section tutorials](engineering/architecture/erp-tutorials-adr.md).
Business Directory and Settings always appear. Administrators activate optional modules under
**Settings → Modules**, and each user can customize their menu under
**Settings → User Preferences**. [Module settings and local setup](engineering/architecture/module-activation-plan.md)

- [Shared application decision](engineering/application/single-erp-site.md)
- [CRM maintainer guide](engineering/crm/README.md)
- [Business Directory maintainer guide](engineering/base/README.md)
- [Expansion plan](engineering/architecture/erp-expansion-plan.md)

In Codex, choose **Launch full ERP locally** from the project actions and open
`http://127.0.0.1:38644/`. See [local launch setup and ports](engineering/crm/overview.md#run-locally).
`npm run build` produces
one `dist/` artifact with all included modules and their user guides. The existing
`.mainsequence/workflows/crm-site.yaml` owns the one static-site resource.
Platform deployment requires explicit user approval.

Choose **Documentation** at the bottom of the ERP menu for the shared guide
at `/docs/`. Choose **Tutorials** for guided walkthroughs at `/tutorials`,
including Banking and Google Workspace. `npm run docs:dev` previews the guide.
`npm run docs:check` validates the module pages and shared navigation.
