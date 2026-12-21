# Shared fields and actions for connectors

On 14 December 2026 the ERP host used `@dev-mainsequence/erp-connector-base`
0.1.3 and `@dev-mainsequence/command-center-sdk` 0.5.19. A Quartz input
edge had the same color as its white background. Saved values were hard
to distinguish from controls.

The [embedding decision](connector-subapplications-adr.md) keeps each
configuration window in a separate document. The host passes the theme
and uses the ERP form components. The local Base 0.1.4 archive adds
`FormField`, `ReadOnlyField` and `FieldPicker` through the public
`/fields` entry point for connector documents. The host imports
`/window` separately to keep the two stylesheets isolated. Never reach
into a connector document to patch styles.

Use the [screen patterns](connector-screen-patterns.md) to choose between
a managed list, responsive table, tabs, review and other tasks. The Base
`build-connector-ui` skill owns the authoring examples. For a plain mount,
let the active SDK view own the only visible frame. Run the Base
`/testing` layout check against the actual field or table in the child.

## Release dependencies

| Owner | Required change | Verification |
| --- | --- | --- |
| [ERPConnectorBase #2](https://github.com/MainSequenceCorp/ERPConnectorBase/issues/2) | Publish common SDK fields, accessible saved values, help and action styles. | Record the package version, checksum, public exports, SDK peer range and migration instructions. |
| [GoogleConnector #11](https://github.com/MainSequenceCorp/GoogleConnector/issues/11) | Adopt that version in the Google Workspace and Gmail forms. | Check the saved model, company, account actions, import dates and review controls. |
| [BankingConnectors #8](https://github.com/MainSequenceCorp/BankingConnectors/issues/8) | Adopt the same contract for bank configuration. | Check the account, saved status, configuration and import controls. |
| [Main-Sequence-ERP #11](https://github.com/MainSequenceCorp/Main-Sequence-ERP/issues/11) | Verify the release, pin the artifact, build the host and verify both released sites. | Record all three versions and test results in the [compatibility record](connector-compatibility.md). |

## Acceptance checks

Use full-contrast bold labels (700) above regular values (400). A saved
value must be readable, selectable and excluded from edits. Each status
has a short value and a named information button. Verify help on hover,
focus and tap, dismissal on Escape or outside click, and no submission.
Check distinct solid actions, underlined links, visible focus, errors and
disabled controls. Normal text needs 4.5:1 contrast and editable edges 3:1.

Start with a verified local ERP, both connectors enabled and Node 24.
Run `node tests/application/connector-controls.live.mjs` with
`ERP_SETTINGS_TEST_ORIGIN` set to the loopback origin. This covers the host
catalog, search, windows and return focus. Pass `--fixture` for synthetic
catalog data on a frontend-only Vite server. This check covers the host.

After adoption, repeat checks inside each authorized released site at
320, 375, 768 and 1280 pixels in both themes and on a live theme change.
Keep grants, account settings and records unchanged. Verify denied access
and retry behavior as well. If a release fails, restore the previous
compatible package pin and site versions following the
[rollback procedure](connector-compatibility.md#release-and-rollback).
