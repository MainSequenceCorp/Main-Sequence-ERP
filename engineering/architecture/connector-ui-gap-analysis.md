# Connector UI gap analysis

**21 December 2026 · ERP frontend · Baseline review of Base 0.1.3**

The findings and comparisons below describe the starting point. The
[compatibility record](connector-compatibility.md) tracks local adoption of
Base 0.1.4, the shared UI skill and the remaining release checks.

**The SDK theme reaches the connector. The shared design stops at the card.** A developer can use only public Command Center components, pass the theme and layout checks, and still ship a form where an editable field looks like saved text. In a minimal example, the input border vanished against its card in both supported themes.

**Start by removing nested cards.** The [screen pattern guide and cross-repository findings](connector-screen-patterns.md) trace three enclosing frames around Google sync activity and up to four around the Banking manual date form. In a 320 px browser fixture, a single frame recovered 72 px of usable table width. Make the Base mount plain for new screens, then standardize fields, actions and visual tests.

## Form comparison

These are Chrome screenshots of a **synthetic receipt import** using the released Base window and mount. The left column uses plain SDK components. The right uses this ERP working tree’s form treatment inside a separate test document. The task title, explanation, constrained width, labelled status and action choices are proposed. Neither column depicts a released Google or Banking screen.

| Base 0.1.3 with SDK defaults | Proposed form treatment |
| --- | --- |
| ![Quartz at 320 pixels. Monthly receipts looks like plain text.](connector-ui-evidence/child-320-light.png) | ![Quartz at 320 pixels. Connection is read-only and Import name has a visible edge.](connector-ui-evidence/concept-320-light.png) |
| [Space on phone](connector-ui-evidence/child-375-dark.png) · [Quartz on desktop](connector-ui-evidence/child-1280-light.png) · [Space on desktop](connector-ui-evidence/child-1280-dark.png) | [Space on phone](connector-ui-evidence/concept-375-dark.png) · [Quartz on desktop](connector-ui-evidence/concept-1280-light.png) · [Space on desktop](connector-ui-evidence/concept-1280-dark.png) |

Look first at **Monthly receipts**. It is editable in both images. In the first, the operator has to infer that from indentation. In the second, the saved connection is labelled, the input has an edge and the screen tells the operator whether saving starts an import. The outer window still consumes most of the desktop. This example isolates the field treatment. The [layout experiment](connector-screen-patterns.md#what-the-extra-frames-cost) shows how to remove the redundant card.

### Browser measurements

Each pair lists Quartz Light then Main Sequence Space. Ratios use the local [appearance checks](../../tests/application/form-appearance.mjs) and [ERP targets](connector-form-controls.md). These are focused measurements, not a full accessibility assessment.

| At rest | SDK defaults inside Base | Proposed example | Interpretation |
| --- | --- | --- | --- |
| Editable edge, minimum contrast against field and card | 1.00 / 1.00 | 3.54 / 6.10 | Target ≥3. The Quartz border, fill and card were white. In Space the border matched the card. |
| Input text | 14.34 / 18.73 | 14.34 / 18.73 | Target ≥4.5. Darkening the text would miss the problem. |
| “Connected” text, desktop | 3.80 / 6.01, success badge | 12.59 / 15.29, labelled output | The small green badge alone fails the light theme text target. The example changes how the fact is presented. |
| Label and input, desktop | 12 px at 500 and 12 px at 400 | 14 px at 700 and 14 px at 400 | Stronger hierarchy helps separate the question from its answer. |
| Primary action text | 4.70 / 4.70 | 4.70 / 4.70 | Keep the SDK primary action. |
| Cancel fill against card, desktop | 1.00 / 1.05, outline | 10.26 / 11.91, secondary | A visible secondary action is feasible. Review its prominence next to Save. This measures fill, not text. |
| Short input at 1280 px | 1168 px wide | 608 px wide | Use a readable form column. Reserve the full width for lists and review work. |

Both examples passed the SDK geometry verifier in all 12 combinations. The Base package and ERP source also passed the token audit. Neither check detects an input whose border matches its surroundings.

## What to preserve and what to change

The [host decision](connector-subapplications-adr.md) keeps the catalog, launch and dialog in ERP. Each provider has an independent document and session. The [released package](../../vendor/dev-mainsequence-erp-connector-base-0.1.3.tgz) declares SDK 0.5.19 as an exact peer. Its public exports cover mount, window, transport and Vite. Its mount imports both SDK stylesheets, applies the preset on validated context updates and renders an SDK page and card. The window uses a labelled native dialog, an SDK Close button and focus restoration. Preserve these foundations.

| Priority | Observed gap and impact | Proposed owner and completion check |
| --- | --- | --- |
| First | **Controls.** The SDK input reads the theme’s `--input` for its edge. Base supplies no shared saved value, help or field presentation. Host [field styles](../../src/erp/form-field.css) stop at the iframe. | **Base** should compose SDK controls, agree a supported token treatment and publish the measured thresholds. Test ordinary, focused, error, disabled and pending states. Report reusable default contrast failures to the SDK owner. Avoid private SDK selectors and provider-specific patches. |
| First | **Screen structure.** In `embedded.tsx` lines 46–50 a wide page and padded card surround any `Configuration`. A heading is supplied only for direct access. A connector gets no guidance on task hierarchy, status, action placement or when a second card is excessive. | **Base** should offer an unboxed page and [patterns for collections, tables, tabs, details, workflows and forms](connector-screen-patterns.md#screen-selection-guide). Allow at most one enclosing frame per content path. Keep the provider name and Close in the window. Support views that own their own surface. |
| First | **Authoring and verification.** The browser example passes structural checks while failing visual ones. The [live catalog test](../../tests/application/connector-controls.live.mjs) checks the host and frame presence. | **Base** should publish the skill and fixture checks below. **Providers** run them against their actual child documents. **ERP** verifies the released combination. |
| Next | **Opening and recovery.** With a null user inside the window, the child tells the operator to open it from ERP. The same fallback covers initial waiting and direct access. [HostedSite](../../src/app/ConnectorSiteModal.tsx) marks attachment after navigation starts and collapses launch failures into “Close it and try again.” | **Base and ERP** should distinguish waiting for context, direct opening, unavailable session and launch failure. Use SDK contained feedback. Give a safe next step. Show permission-specific copy only with authoritative evidence. Never retry a business write on launch. |
| Next | **Keyboard exit.** In Chrome, Escape on the host Close button dismissed the dialog and restored focus. From the embedded input or Save button it left the dialog open. Clicking Close still restored focus. | **Base and ERP** should define dismissal from both documents. Test an open picker or help first, then a clean field, then unsaved edits. Respect the innermost interaction, keep Close keyboard reachable and return focus to Configure. Any new child-to-host signal needs a reviewed, authenticated interface. |
| Next | **Localization.** `embedded.tsx` lines 33–49 updates document language and passes only the client as a configuration prop. Switching to `de-AT` changed HTML language while the sample’s SDK translation hook still reported `en`. The built-in fallback and Close are English. | **Base** should wire the validated locale to `CommandCenterLocalizationProvider` with a translator supplied by the app. **ERP and providers** supply their own translated copy. Test labels, accessible names and retained draft values on live changes. |
| Next | **Catalog clarity.** By inspection, [ConnectorControls](../../src/app/ErpConnectorsPage.tsx#L128) can show On without Configure or an explanation for a manager when the site and blocker are absent. [Site validation](../../src/app/connector-embed.ts) can remove an unusable site. | **ERP** can show “Configuration unavailable” with the [existing guidance](../../docs/base/connectors/index.md) when a configuration site is expected. Preserve intentionally headless entries and access filtering. Never infer a provider connection or a permission denial from On. |

## Proposed authoring skill

Direct inspection confirmed that Base, Google and Banking have a general `build-erp-connectors` skill. It covers deployment and mounting. The missing deliverable is a **versioned connector UI standard** for choosing SDK views, composing screens and testing their visual results. Use the existing [skill distribution path](connector-screen-patterns.md#how-to-distribute-the-standard).

Have the Base owner route the existing authoring skill to a focused **build-connector-ui** guide whenever a configuration screen, account action, import, review queue or status changes. Publish it through the supported authoring distribution, separate from installer-managed SDK skills. Include the supported Base and SDK versions, a change log, a migration example and a failing example. Verify discovery after a clean install and a skill refresh.

### What the guide should require

1. **Identify the task and consequence.** Show which account or company is in scope, what is already saved and what the primary action changes. Distinguish ERP availability, provider authorization and last job outcome. Give each its own wording. Show only facts the user may read.
2. **Choose a screen pattern.** Use SDK page, stack and card geometry once. Use a single readable column for setup and a wider list or detail view for review. Keep essential instructions and errors visible. Put optional explanations in named, non-submit help controls that work by keyboard, mouse and touch.
3. **Use public primitives.** Compose SDK `Field`, `Input`, `Textarea`, `Button` and `ResourcePicker`. Use a labelled, selectable output for saved facts. Preserve meaningful record names across searches. Keep IDs internal. Avoid raw control kits, duplicate navigation, copied ERP CSS and iframe style injection.
4. **Describe actions precisely.** Save settings, start import, retry and disconnect have different effects. Give one primary action to the current step. Keep disconnect separate, explain its scope and confirm destructive actions. Make a pending action visible and prevent repeat submission. On uncertain completion, check the provider’s authoritative result before offering another attempt.
5. **Show every meaningful state.** Cover first use, loading, connected, empty, missing access, expired grant, invalid input, running, partial success, failure and recovery. Retain safe edits on recoverable errors. Include a text explanation and a next step when blocked. Color alone cannot explain a state.
6. **Prove it in the frame.** Run the checks below against a new connector built from the guide, then against both adopters. Link the matching [SDK setup](../../.agents/skills/command-center/general/use-command-center-sdk/SKILL.md), [layout](../../.agents/skills/command-center/layout/compose-command-center-page/SKILL.md), [controls](../../.agents/skills/command-center/controls/compose-command-center-controls/SKILL.md), [theme](../../.agents/skills/command-center/theme/theme-command-center-app/SKILL.md) and [ERP field expectations](../../.agents/skills/domains/erp/development/build-erp-forms/SKILL.md). Keep provider permissions, data, validation and operations in the provider.

### Provider scenarios for the screen patterns

| Task | First thing the operator should understand | Example and failure case |
| --- | --- | --- |
| Connect an account | Which account is connected and which action changes consent? | With an expired grant, show **Reconnect account** and the affected account. A missing permission should explain who can help. |
| Configure an import | Which saved settings will change and will anything run now? | For Google, show company, model and import dates. Saving configuration must be distinguishable from importing mail or syncing users. |
| Review a run | What succeeded, what needs attention and where can I continue? | For Banking, show the selected account and last import result. Separate an imported movement from a confirmed payment. A partial failure should identify the recoverable step. |

These are proposed acceptance scenarios. The review did not execute provider workflows.

## Delivery and evidence

**Reuse existing work.** GitHub issue search returned these four open issues on 21 December. [Base #2](https://github.com/MainSequenceCorp/ERPConnectorBase/issues/2) already covers shared fields, status help, solid actions and reusable tests. [Google #11](https://github.com/MainSequenceCorp/GoogleConnector/issues/11) and [Banking #8](https://github.com/MainSequenceCorp/BankingConnectors/issues/8) cover adoption. [ERP #11](https://github.com/MainSequenceCorp/Main-Sequence-ERP/issues/11) covers host verification. Their scope leaves screen recipes, skill discovery and cross-frame recovery to address explicitly.

**Proposed follow-up for Base, unfiled.** Publish the [16 screen patterns and their checks](connector-screen-patterns.md#screen-selection-guide) with a plain mount option and representative examples. A clean consumer should discover the guide, render the examples through public exports and pass the matrix below. Removing field contrast, wrapping a tab shell in another card or adding a duplicate page root should fail its checks. Keep session, keyboard and localization changes separately verifiable. Review any new shared interface in the owner’s ADR before implementation. This analysis changes no runtime contract.

**Release checks**

- Verify a versioned artifact, digest, peer compatibility, migration and rollback instructions. Run token audit and SDK layout verification separately. Include controls, long names, narrow wrapping, open help, picker, loading, error and empty states.
- Check normal text ≥4.5:1, editable edges ≥3:1, visible focus, labels at 700 and values at 400. Verify help on hover, focus and tap, Escape and outside dismissal. Verify links, disabled, pending and destructive states. Test keyboard order across the frame and focus return.
- Verify that theme or locale changes, help, denial and cancellation do not change grants, trigger jobs or write records. For provider-owned retry tests, verify a single intended effect in an isolated authorized fixture. Record each site revision separately in the [compatibility record](connector-compatibility.md).

**Reproduction and limits.** Local `main` at `8e995ac` plus pre-existing uncommitted host, form, test, skill and documentation changes. The installed Base files matched the vendored 0.1.3 archive byte for byte. SHA-256 `7952f01bb3e624f5df7b6a3c67b906ab46ff650eb42021107d90a0996b5327cd`. The SDK and skill pin were 0.5.19. These findings apply to that pair.

1. In separate loopback-origin test documents, render Base `ConnectorWindow` with SDK `StaticSiteIframe` and call Base `mountConnector` in development mode with a synthetic user. Use a stack containing a success badge, labelled text input, primary Save and default outline Cancel. Keep ERP field CSS out of this baseline.
2. Compare with a 38 rem maximum task column, SDK page header, local [ReadOnlyField and FormField](../../src/erp/FormField.tsx), ERP control surface and SDK secondary Cancel. This is a visual experiment. The buttons have no business handlers.
3. In Chrome 152 with Playwright Core 1.58.2, evaluate the SDK layout verifier inside the child. Use coarse touch at 320×568, 375×812, 812×375 and 768×1024, then fine pointer at 1024×768 and 1280×800. Switch Quartz to Space in place. The same input node persisted. Measure before focus or hover. At 375 px in the comparison, tap status help and press Escape. Help closed and the window remained open.
4. At 1280 px, test Escape separately with focus on Close, the child input and the child Save action. Clear the synthetic user and inspect the fallback. Run `command-center-sdk theme audit` on the installed Base package and ERP `src` separately. Both passed, covering two and eighteen CSS files respectively.

The browser served only local fixture bundles. The [cross-repository review](connector-screen-patterns.md#where-the-nesting-comes-from) inspected local Base, Google and Banking code read-only. The provider applications were not run. Hosted launch, authentication, business mutations and released-site appearance remain unverified.
