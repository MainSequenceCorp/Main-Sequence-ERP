# Website and commerce companion frontend

For proposed page variants and the separation between checkout and tracking,
see [Website analytics and A/B testing](../architecture/website-analytics-connectors-adr.md).
The scope below describes the current release.

API source review/ADR and owner evidence live in the sibling API repository under
engineering/commerce/. The shared ERP rail adds Websites, Service offers, Portal access
and Checkouts. Own readiness/transport and future approved release UID remain separate.
No additional Static Site resource, frontend build or module switcher.

Merchant screens use the shared ERP API. The customer preview at 38762/shop/<slug> serves the same built
dist artifact through the separate public local API, with no private API proxy. Root
composition chooses the customer view only for /shop/; it has no ERP bootstrap/rail.
The frontend blocks customer preview on other origins until a hosted design is approved.
Server state/price/grant checks authorize checkout; frontend fields are not authority.

Portal tokens are memory-only, sent only in X-Portal-Token headers to scoped checkout
routes, never URLs/localStorage/audits. Issued secrets are shown once; leaving warns.
Customer uncertain creation looks up its original request UUID; writes never retry
implicitly. Merchant stale/dirty/pending and create recovery follow existing patterns.

Five module-owned guides join General → Modules after Manufacturing and before Settings.
The same built docs are available through the customer preview. Portal help explains
customer usage in the Portal access guide. Hosted ingress/payment processing remain
explicitly outside this local cycle. See backend verification for executed evidence.

Local cycle complete, 17 November 2026. Seven focused integration tests pass. All 557
ERP checks passed across the full run (530 passed) and the 27-check serial rerun after
a temporary identity-service 503; this was not one uninterrupted clean run. Final
merchant/customer browser verification passes six viewports/both themes, source links,
recorded payment status, uncertain/stale/dirty handling and revoked-access denial.
Nine frontend unit files, TypeScript, nine-file theme audit, docs checks and combined
build pass. All 78 built guides share the required General → Modules navigation;
existing ERP submenu/history/mobile behavior remains verified. Evidence and reproduction
steps live in the API repository's engineering/commerce/verification.md.
