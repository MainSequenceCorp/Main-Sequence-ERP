# ERP User Preferences and module activation

The module activation plan is now ADR 0001, **User Preferences and ERP module
activation**, in the companion API repository at
`engineering/architecture/adr/0001-user-preferences-and-module-activation.md`.
That ADR owns the backend contracts, storage, authorization and delivery gates.
The feature is implemented and verified locally.

- **Settings → User Preferences** saves each person's module visibility choices
  for the current Organization Environment. A hidden module still supports
  authorized direct links. Business Directory and Settings stay visible if the
  person hides every optional module.
- **Settings → Modules** lets an administrator activate approved deployed modules
  for the Environment. Inactive modules are removed from navigation and denied
  at their business endpoints. Each module checks the caller's existing
  permissions for the requested action. The API previews required additions,
  blocked prerequisites, dependent removals and affected workflows before the
  administrator confirms the complete set.
- ERP bootstrap supplies activation, actor access and personal preferences.
  The shared frontend uses these to build the menu, guard routes and choose a
  start page. Base continues to own its existing language and timezone contract.

The API ADR includes the dependency graph and model links for all 14 business
modules. Base always supplies Business Directory and its Settings destinations.
Base is absent from the activation and personal visibility choices. Enabling
Manufacturing requires Catalog and Inventory in addition to the required Base.
Finance can activate independently of Sales, and its order-to-invoice
workflow becomes available when Sales is active and the source and permission
checks pass.

The work belongs to the [shared ERP site](../application/single-erp-site.md).
Run the shared ERP API on loopback port 38641 using the reviewed source and
provisioned modules. The API repository's
`engineering/architecture/user-preferences-operations.md` documents setup.
Vite uses `ERP_LOCAL_API_ORIGIN` locally and `VITE_ERP_FASTAPI_RELEASE_UID`
for delegated hosted access.
