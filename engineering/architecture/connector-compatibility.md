# ERP and connector compatibility record

## 21 December 2026 · Connector screen checks

These results cover local working copies and simulated browser sessions.
They do not establish a release or deployment.

| Dependency | Local artifact | SHA-256 |
| --- | --- | --- |
| Browser, ERP and both sites | [Base 0.1.4](../../vendor/dev-mainsequence-erp-connector-base-0.1.4.tgz), Command Center SDK 0.5.19 peer | `9e80253266d55c30745207b4c7bc85e128c530e4516367f3f42e8c61ab6e782e` |
| Provider guidance | Base 0.1.9 Python wheel with `build-connector-ui`, 16 patterns and six example compositions | `63aadc1f1b61d9611bf3d320e7aa00b8219ff760e9350eda6418066ba79d2c84` |

ERP on `8e995ac` plus local edits passed 77 unit tests on Node 24 with
`CHOKIDAR_USEPOLLING=1`, the SDK theme audit, documentation checks and the
integrated production build. An isolated copy of the connector changes
without concurrent feature work passed its 58 unit tests, documentation
checks, production build and the browser cases below. The staged application
and field CSS passed the SDK audit. Auditing all staged CSS also flagged
the existing `currentColor` border in `src/erp/finance/bank-reconciliation.css`
at line 28, outside this change. With a frontend-only Vite origin in
`ERP_SETTINGS_TEST_ORIGIN`, run these Playwright scripts from the ERP root.

- `tests/application/connector-controls.live.mjs --fixture` checked both
  themes at 320, 375, 768 and 1280 px. With two navigation rails, the
  768 px viewport left about 282 px for the list. The original table
  clipped Configure. The stacked layout keeps the action in the list.
- `tests/application/connector-catalog.browser.mjs` covered manager and
  operator access, missing sites, search with no results, activation,
  closure on revocation and focus return. `erp-settings.browser.mjs`
  covered settings and the embedded configuration route on phone and desktop.
- `tests/application/erp-host-session.browser.mjs` takes the production
  output directory and documents the required build variables. It exercised
  a simulated trusted host and an independently bundled [Base test site](../../tests/application/fixtures/connector.tsx).
  Denial and invalid launch origins prevented navigation. A failed
  attachment released its launch. Retry created a fresh one. An unsubmitted
  value survived the switch from Quartz Light to Space and English to
  Austrian German. The SDK locale and document language changed, help
  dismissed inside the dialog and loss of the user hid the draft.

The repositories’ owners verified their own working copies separately.
Browser checks used synthetic data. Widths here refer to each child
viewport and exclude the ERP dialog.

| Checkout and baseline | Local result |
| --- | --- |
| Base `155f665` | At 320 px the plain example retained 290 px for its table and 262 px for its input. The layout check rejected the intentionally nested tab and card. |
| Google `b7229fc` | Workspace users retained 256 px for the settings field at 320 px. The SDK verifier reported no warnings at six sizes in both themes. |
| Banking `c7c1c89` | Account navigation, inline date selection and the reconciliation list passed the six-size, two-theme fixture. Statement preview and simulated hosted startup passed separately. |

The [screen review](connector-screen-patterns.md) records the original
nesting. For release verification, record the published checksums and
each deployed site revision. Repeat the host and provider checks against
an authorized installation, including `connector-embed.browser.mjs`.
Do not treat simulated credentials as evidence of live provider access.

## Release and rollback

The frontend checks perform no release. Follow the [ERP deployment guideline](erp-expansion-plan.md#required-module-deployment-guideline).
Obtain explicit approval after local verification before a deployment-triggering
push, tag or workflow action. ERP API owns coordinated module migrations and
API promotion. Verify API readiness before releasing the shared ERP site.
Each connector owner handles its own migration, API, site and registration.

On failure, pause affected work and reconcile uncertain writes first. Restore
the affected consumer site and connector registration to a verified compatible
revision before withdrawing any API it requires. The relevant API owner checks
schema compatibility before reverting a service or applying a forward fix.
Do not undo committed business records as a deployment rollback. Recheck
versions, operations and receiving records before resuming.
