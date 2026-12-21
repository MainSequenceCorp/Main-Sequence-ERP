---
name: develop-erp-frontend
description: Plan, implement or review changes to the ERP frontend, embedded connector host, module screens, relationship map and local stack. Use for issue triage, evidence, ADRs, ontology boundaries and verification in Main-Sequence-ERP.
---

# Develop the ERP frontend

## Repository scope

Verify the Git root and origin for `MainSequenceCorp/Main-Sequence-ERP` before work. Stop if they do not match the assignment. The [root instructions](../../../../../../AGENTS.md) allow read-only inspection and comparison of other repositories for diagnosis and review. Keep edits, builds, tests and releases in this frontend. Never run another checkout’s code or use it as an unpublished dependency.

Use published contracts, released packages and authorized APIs for integration. Coordinate changes owned elsewhere through GitHub issues only. Reuse an issue or, with authority, open one in the owning repository from here. Link it as `Blocked by owner/repository#number` with redacted evidence, expected behavior, required contract and acceptance checks. If filing is unavailable, retain a draft and report the dependency. Continue independent work. The other owner decides, implements, verifies, releases and closes its own issue. Resume dependent work after verifying the published result here. Close only frontend issues.

## Establish ownership

Use [the development protocol](references/development-protocol.md) for issue evidence, ownership, ADR decisions and verification. Inspect the [ERP expansion plan](../../../../../../engineering/architecture/erp-expansion-plan.md) and [connector host decision](../../../../../../engineering/architecture/connector-subapplications-adr.md). Follow root and applicable domain instructions.

- Keep one ERP site and navigation. Business Directory exposes Base identity and relationships. Settings holds shared configuration, module activation and the connector catalog. A user's menu preference does not grant access.
- ERP opens an enabled connector's verified site in a modal. The child uses its own delegated session and API. Google and Banking own provider configuration and workflows. Keep provider credentials and operational requests outside the ERP shell.
- For connector catalog, window or embedded UI reviews, use the [screen patterns](../../../../../../engineering/architecture/connector-screen-patterns.md) and [field checks](../../../../../../engineering/architecture/connector-form-controls.md). Keep a single visible frame around the task. Check actual space beside navigation, including at tablet widths. Connector owners install the Base `build-connector-ui` skill for provider screens.
- Distinguish a hidden view, permissions failure, pending connector review, wrong destination and absent record. Compare the ERP collection and detail response with the page's actual filters and links before proposing UI work. An employee expense has a separate Finance destination from an invoice. A bank movement can exist without a payment.
- Compare published API operations and versions with the local client requirements. Health and bootstrap alone do not prove compatibility. Inspect this repository’s `scripts/erp/crm/dev-stack.mjs` and `config/erp/local-checkouts.json` as host code only. Do not run a launcher that accesses sibling projects. Use an already available authorized service or a frontend-only fixture and report gaps.

## Decide and deliver

Place site-wide or host ADRs in `engineering/architecture/` alongside existing decisions. Keep module-specific UI decisions in `engineering/<module>/`. Reference API-owned decisions through the dependency issue. Put user-facing steps in `docs/<module>/`.

For form fields, pickers and record labels follow [Build ERP forms](../build-erp-forms/SKILL.md). For new or changed concepts, roles, optional links or handoffs, including API-originated changes, follow [Maintain the ERP relationship map](../maintain-erp-relationship-map/SKILL.md). Check `documentation/<module>/relationships.mjs` in both directions. The module that owns the fact defines its edge. Check the owning guide and avoid duplicate edges.

## Verify the affected surface

For connector-host work use the relevant `tests/application/connector-*.browser.mjs` cases for enablement, denial, origin and closure. For Finance run the affected `tests/erp/finance/browser/` workflow and compare the actual ERP record, company and document after reload. For graph changes run the relationship-map skill's tests. Use `npm run docs:check` and `npm run build` for the integrated site and guides. Check changed flows on desktop and phone with the supported themes. Report browser checks separately from API and live-provider evidence.

**Routing example.** An empty invoice page with a confirmed expense belongs in the expense view. If the receiver requested a missing line price, link the contract issue in MainSequenceERPAPI and the extraction issue in GoogleConnector. If the required route is absent from the running API, compare its published capabilities with the host's local configuration first.
