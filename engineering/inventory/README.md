# Inventory companion frontend — step 10

The one ERP site gains Movements, Stock balances, Stock items and Locations through
independent Inventory readiness/transport. The API repository owns the source review,
API ADR, six models/migrations and physical stock rules; Finance owns its valuation
extension and Sales its attachment plan. Five guides join the shared artifact and
General/Modules sidebar. Actual browser flow passes stock/location creation, physical receipt/completion,
Finance balanced posting and full return, stock reconciliation, Sales full-line
fulfillment and source link, archive/restore, stale reload and original-UUID recovery
with one creation POST after a dropped committed response. Unsaved draft navigation
is guarded. Independent transport, keyboard choice, six SDK viewports and both themes
pass; tablet screenshot reviewed. Startup failure/retry and all four Help links pass.
All 68 built guides pass shared General/Modules navigation on desktop/mobile/light/dark.
Existing submenu/history/mobile checks, nine frontend unit files, TypeScript, docs
validation, theme audit and combined Vite/Docusaurus build pass.

Backend acceptance: six tests pass on actual Local SQLite; full ERP regression
536 tests passed. No platform migration, push, tag or deployment. Purchasing is next in the authorized local sequence. Runtime is loopback 38731; frontend config uses
VITE_INVENTORY_ENABLED, future VITE_INVENTORY_FASTAPI_RELEASE_UID and local proxy
INVENTORY_LOCAL_API_ORIGIN. Hosted integration remains unapproved/unverified.

Reproduce with npm run docs:check, npm test, npm run build and the SDK theme audit.
Run tests/erp/inventory/browser/startup.browser.mjs and both tests/application suites
against the local app/artifact. The API repository's tests.erp.inventory.run_browser
runner owns mutation fixtures. Its engineering/inventory/verification.md records
backend/runtime/cleanup/metadata evidence and the Finance extension. Stock is bounded
to flat locations, full movements and fixed costs; no OpenERP parity is claimed.
