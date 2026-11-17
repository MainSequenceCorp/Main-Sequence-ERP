# Manufacturing companion frontend

The independent API's ADR and source review live in the sibling API repository under
engineering/manufacturing/. This companion adds Bills of materials and Production
orders beneath Manufacturing in the shared ERP rail; no site or module switcher.

API /api/manufacturing/v1 uses its own readiness, capability grants and delegated
transport. Local proxy 38751; VITE_MANUFACTURING_ENABLED and future approved
VITE_MANUFACTURING_FASTAPI_RELEASE_UID. SDK resource list/detail, controls and pickers;
no custom layout CSS. Frozen records display snapshots. Ordered work fields remain
on the page. Pending writes, dirty navigation, stale reload and original UUID lookup
protect uncertain mutations; no automatic retry of writes.

Three module-owned user guides join General → Modules after Purchasing and before
Settings in the single built /docs/ artifact. Feature Help and footer Documentation
remain distinct. See the API repository verification record for local runtime,
transaction, browser and build evidence. Platform deployment is awaiting approval.

Local cycle completed: 550 ERP tests, actual full production/Finance browser flow,
six viewport layouts/both themes, startup/uncertain/stale/dirty recovery, 73 built
guides, shared navigation, nine frontend unit files, typecheck, theme audit and
combined build passed. Backend commit is recorded in Git; no push or platform release.
