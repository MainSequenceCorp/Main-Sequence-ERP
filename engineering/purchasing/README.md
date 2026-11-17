# Purchasing companion frontend — step 11

Purchase orders joins the single ERP application after Inventory and before Settings.
Its own readiness, API transport, strict payloads, editor, receipt/bill controls and
navigation live under src/erp/purchasing. Two user guides are composed through the
shared General/Modules sidebar. Finance's companion editor preserves the Purchasing
source lock and links back; Inventory shows the originating purchase order.

The API repository owns the OpenERP mapping, ADR, four models/own revision 0001,
Finance's additive revision 0002 and public owner integration plans. Its
engineering/purchasing/verification.md records the detailed acceptance evidence.

Actual browser workflow passes draft → RFQ ready → confirmation → service acceptance
and physical Inventory completion → Finance draft bill → source links → closing.
Quantity/price source locks pass. Purchasing transport is independent; six SDK
viewports and both themes, stale reload, original-UUID uncertain-creation recovery
(one POST), dirty navigation, startup/retry and feature Help pass. All 70 built guides
retain shared navigation on desktop/mobile/light/dark. Shared submenu/history/mobile,
nine unit files, TypeScript, docs checks, theme audit and combined build pass.

Local port 38741 through /api/purchasing; PURCHASING_LOCAL_API_ORIGIN controls the
local proxy. VITE_PURCHASING_ENABLED and future approved VITE_PURCHASING_FASTAPI_RELEASE_UID
control inclusion/transport. No platform deployment or tag/push is approved.
The bounded release excludes partial receipts/bills, backorders and automatic credits.

Reproduce with npm test, npm run docs:check, npm run build, SDK theme audit, the
API repository's tests.erp.purchasing.run_browser fixture runner, module startup
browser check and tests/application suites. Full backend ERP regression passes 543 tests (41 warnings); the new module tests
use actual Local SQLite, with legacy CRM compatibility tests on local PostgreSQL. Manufacturing is the next authorized stage.
