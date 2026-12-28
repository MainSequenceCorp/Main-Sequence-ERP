# Marketing companion frontend — step 9

## Website experiments · local development

- [Reviewing website experiments in Marketing](campaigns-and-experiments-adr.md)
  specifies how to link an external test, read its results and preserve the
  evidence behind a decision.
- [Website analytics and A/B testing through connectors](../architecture/website-analytics-connectors-adr.md)
  defines provider boundaries and the measurement handoff.
- [GA4 connector analysis](ga4-connector-analysis.md) describes the tagged
  event example. [Dependency drafts](experiment-dependencies.md) identify
  the missing API and connector support. Browser tests use synthetic reports.

## Current release

Independent Marketing transport/readiness and module-owned Mailings/Subscribers
screens in the one ERP site. The API repository owns the source review, API ADR,
five models and independent migration, capture/eligibility rules and optional CRM
read/link contract. This frontend owns forms, pickers, results, recovery and three
user guides. Capture and simulated engagement are visibly distinguished from real
email delivery. User guides compose into General → Modules with existing Help URLs.

Local verification passed: 530 backend ERP tests; actual subscription, audience,
local capture, simulated reply and existing CRM follow-up flow; original-UUID
recovery after a dropped committed creation response (one POST); stale reload;
unsaved mailing/follow-up guards; independent transport; keyboard pickers; six SDK
viewports in both themes. Screenshot reviewed. Held/failed readiness and Retry,
both feature Help links, and all **63 built guides** pass desktop/mobile/light/dark
checks with identical General/Modules order. Shared submenu/history/mobile navigation
passes. Nine frontend unit files, TypeScript, theme audit (8 CSS files), docs checks
and combined root build pass. Backend strict MkDocs and Ruff pass.

Reproduce with npm run docs:check, npm test, npm run build and the SDK theme audit.
Browser suites are tests/erp/marketing/browser/startup.browser.mjs and the shared
tests/application suites; run the mutation suite through the API repository's
owned-fixture tests.erp.marketing.run_browser runner. Use Node 24, Playwright and
Chrome against the documented local ports. Backend evidence, API ADR and operational
instructions live in engineering/marketing and docs/marketing in the API repository.

The three user guides explain only observed behavior and explicit omissions. This
release captures locally and simulates engagement; it has no outbound provider or
real email measurement. Existing CRM Task creation's PostgreSQL path is outside
this release; SQLite tests use an owned governed Task fixture for public reads/linking.
Hosted identity/transport, workflow selection and production-engine behavior remain
unverified. No platform migration, push, tag or deployment occurred. Inventory is
next in the authorized local sequence.
