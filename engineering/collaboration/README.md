# Collaboration companion frontend

Step 8 implements Shared discussions and Project discussions in the one ERP site.
It uses an independent Collaboration API transport/readiness gate and SDK shell,
resource list, detail, controls and project picker. Backend flags reflect current
discussion and owner access. Text is rendered plainly; unsaved draft navigation,
version conflicts and uncertain request reconciliation are explicit.

The API repository owns its source review, API ADR, four storage models and migration
provider, policy tests and local launcher. This repository owns UI state and three
user guides, composed through the shared General → Modules sidebar.

Local integration is verified. The paired API records 522 passing ERP tests plus
an additional concurrent post/close test. This frontend passes nine unit files,
TypeScript, theme audit, docs validation and combined Vite/Docusaurus build.

Real browser workflows cover audience confirmation, author edits/revision history,
retraction, lifecycle, plain text, unsaved drafts, stale reload, keyboard project
selection, linked delivery navigation and exactly-once recovery after both creation
and message response loss. Independent transport, six SDK viewports in both themes,
startup/readiness/Retry, both Help round trips and existing ERP navigation pass.
All 60 built guides retain General → Overview then Modules → CRM, Business Directory,
Catalog, Sales, Finance, Projects and services, People, Collaboration, Settings on
desktop/mobile in both themes. Tablet overflow was found and corrected using the
SDK plain-content detail option and compact summary; no SDK geometry override.

Reproduce: npm test; npm run docs:check; npm run build; command-center-sdk theme audit
--path src; node tests/erp/collaboration/browser/startup.browser.mjs; node
tests/application/documentation.browser.mjs. Run the owned business browser fixture
from the API's tests.erp.collaboration.run_browser with exact local source variables.

The local stage is complete; Marketing is next. Hosted transport, policies,
production engine and platform resource activation remain unverified and unapproved.
