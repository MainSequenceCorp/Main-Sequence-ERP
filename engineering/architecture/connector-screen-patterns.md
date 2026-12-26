# Connector screens without nested cards

**21 December 2026 · Screen patterns and baseline source review**
Part of the [connector UI gap analysis](connector-ui-gap-analysis.md).
The local Base 0.1.4 browser archive supports `layout: "plain"` in the mount
options and a layout assertion. The Base 0.1.9 Python wheel distributes
the `build-connector-ui` skill. See the [verification record](connector-compatibility.md)
for the distinction between local results and released sites.

**Let the screen’s main component own the only visible container.** The ERP dialog already groups everything in the connector. Inside it, use an unboxed page. A list can own its table frame. A tabbed view can own its tab frame. Forms, status summaries, headers and sections can sit directly on the page. A heading and some space usually explain the grouping better than another border.

## What the extra frames cost

This example reproduces the structure of Google’s sync activity with five fictional rows. Both columns use Command Center SDK 0.5.19 inside the same Base window. The left uses the released Base mount, a tab shell and an activity card. The right is an experiment with a plain page, one SDK tab shell, a task header and a responsive table. It also simplifies status styling. The experiment uses a local SDK fixture because Base 0.1.3 cannot opt out of its card.

| Three frames | One frame |
| --- | --- |
| ![Nested cards restrict the sync results to 184 pixels.](connector-ui-evidence/nested-320-light.png) | ![Only the tab frame remains and the results use 256 pixels.](connector-ui-evidence/flat-320-light.png) |
| [375 px phone](connector-ui-evidence/nested-375-light.png) · [Desktop table in Space](connector-ui-evidence/nested-1280-dark.png) | [375 px phone](connector-ui-evidence/flat-375-light.png) · [Desktop table in Space](connector-ui-evidence/flat-1280-dark.png) |

| Outer viewport | Child document | Nested table area | Single-frame table area | Width recovered |
| --- | ---: | ---: | ---: | ---: |
| 320 × 568 | 314 px | 184 px | 256 px | 72 px · 39% |
| 375 × 812 | 369 px | 239 px | 311 px | 72 px · 30% |
| 768 × 1024 | 734 px | 600 px | 673 px | 73 px · 12% |
| 812 × 375 | 778 px | 639 px | 714 px | 75 px · 12% |
| 1024 × 768 | 990 px | 832 px | 912 px | 80 px · 10% |
| 1280 × 800 | 1246 px | 1088 px | 1168 px | 80 px · 7% |

The measurements are the width available to the responsive table before its own cell padding. Percentages use the nested width as the denominator. The table stacks below the SDK’s 640 px breakpoint. In both themes, all 24 combinations passed the SDK layout verifier without warnings. The verifier measures geometry but accepts the extra frames. At 320 px those frames leave only 59% of the child width for the table.

## Where the nesting comes from

Read-only review of local `main` working trees, including uncommitted changes. Paths below are relative to the named repository. Google and Banking both pin SDK 0.5.19 and carry the same 0.1.3 Base web archive as ERP. The paths describe code that can render together, not screenshots of deployed sites. Counts exclude the dialog itself, inputs, rows and one-sided separators.

| Screen | Source and composition | Recommended change |
| --- | --- | --- |
| **Every connector** · ERPConnectorBase `155f665` | `packages/web/embedded.tsx:46–51` always inserts `ApplicationCard` inside a wide page. `content.css:8–14` gives it a border and radius. `docs/build-a-connector.md` explicitly instructs authors to expect a bordered surface. | Add a supported plain mount option. Make it the recommended path for new screens. Preserve existing installs until they migrate. Keep session, theme, locale, title and origin handling intact. Update the guide alongside the component. |
| **Workspace Users** · GoogleConnector `b7229fc` | `web/Configuration.tsx:139–179` resolves visible tabs and keeps visited panels. `web/WorkspaceUsers.tsx:131,327,368` puts access, settings and activity in **sibling** cards. Each sits inside Base and the tab shell. The activity table at line 238 therefore has **three** enclosing frames when tabs are present. | Keep the permission-aware tabs. Use a short access summary, a labelled settings form and a results section separated by headings and spacing. Give just one action primary emphasis for the current task. |
| **Google reviews** | `web/ManualReviews.tsx:74,228,236` and `web/MailImport.tsx:84` use a shared local `ReviewCard`. `ContactsList.tsx:101–106,133–162` filters loaded records and follows page tokens. `SourceRows.tsx:10` and `EmailImports.tsx:60` already use responsive tables. | Keep flat rows and genuine cursor behavior. Open one review in place of its queue, with Back and a labelled decision area. Describe the search scope while more results exist. |
| **Accounts → Transactions → Sync** · BankingConnectors `c7c1c89` | `web/Configuration.tsx:199–228` opens a tab shell. `AccountDetail.tsx:80,111` opens a second shell with account tabs. `AccountTransactions.tsx:169–175` opens the date form in `BankProvider.tsx:472`. **Four** frames can surround the dates, counting Base. | Keep the wide directory and narrow Back behavior. Use one shell with Accounts and Reconciliation, with account subsections in the same shell when an account is selected. Open dates as an inline field group. Show the selected account once. |
| **Banking reconciliation** | `web/ChargeReconciliation.tsx:118–155` includes an automation card, optional changes card, paginated list or mappings. `ChargeReview.tsx:203` adds a detail shell on drill-down. `AccountList.tsx:28` uses a card renderer for directory entries. `configuration.css:1–6,26–29` strips SDK card styling from the directory. | Use a compact automation status row and one queue. Move mappings and changes to explicit destinations. Let a selected transaction replace the list. Reuse the review’s existing headings and one-sided dividers. Retire CSS overrides when public composition supports this. |

**The SDK detail that matters.** In 0.5.19, `embedded` does not mean borderless. The public `ResourceDetailShell` prop `contentVariant="plain"` removes the panel’s standard card padding and the stand-alone content card when there are no tabs. With tabs, `ResourceDetailTabsCard` still renders a surrounding frame. `ResourceListPage` also owns a card and exposes no equivalent plain variant in this version. Removing just the Base wrapper still leaves a list inside a tab frame.

For a full managed collection, let the list own the page and drill into a separate detail view. Where a managed list must stay inside permanent tabs, request a supported frameless variant from the SDK owner. Avoid CSS that reaches into private class names, a second tab implementation or replacing a managed list with a hand-built table just to remove a border.

## Screen selection guide

Start with the user’s task. Choose the top-level structure once. The patterns below describe compositions of existing SDK primitives and proposed Base conventions. They do not require a separate component for every row in the table.

| Pattern | When to use it | Layout and behavior |
| --- | --- | --- |
| 1. Account directory | Select a grant or account | Compact identity rows with name, secondary context and text status. Put Add account in the header. Use a list for many accounts and a picker when the account merely scopes another task. |
| 2. Managed collection | Server-paged transactions, searchable resources | Use `ResourceListPage` with a resource definition, authoritative paging and declared controls. One toolbar, one list, one footer. Keep row actions separate from activation. |
| 3. Bounded comparison table | A known set of workflows, permissions or results | Use `DataTable presentation="auto"`. Compare the same columns across rows. Identify the primary column, keep essential actions visible and put optional detail behind disclosure. |
| 4. Cursor feed | Messages, contacts or previews with only a next token | Preserve the token and request scope. Show loaded count, More, retry and end-of-results. Keep previous rows on a failed fetch. Never turn loaded count into a server total. |
| 5. Tabbed workspace | Peer sections such as Account, Contacts and Imports | Use one `ResourceDetailShell` and `resolveResourceDetailTabs`. Hide the strip for a single destination. Use SDK sub-tabs for a real second level. Respect permission changes, More on mouse and scrolling on touch. |
| 6. Split list and detail | Browse accounts while inspecting one | Two sibling regions with a separator. Keep selection stable. On narrow screens show one region, then Back to the same focused row. Avoid a directory of cards beside another framed page. |
| 7. Record detail | Inspect a contact, transaction or saved review | Summary, labelled facts and actions followed by plain sections. Use the shell’s breadcrumbs or Back. Return to the same filter, page and scroll position. |
| 8. Review queue and decision | Resolve blocked imports or unmatched bookings | Queue rows show object, reason and next action. Replace the queue with one decision view. Separate evidence from editable corrections. Return to updated results after success. |
| 9. Evidence comparison | Original vs changed transaction or extracted facts | Align field names and values across columns. Stack pairs on phones. Highlight changes with text. Keep long supporting evidence in a disclosure. |
| 10. Consent and onboarding | Choose company, provider and account, then authorize | Present the current step, its scope and one continuation action. Use ordered progress only for actual sequential work. Give cancel, expired grant and denied access distinct recovery paths. |
| 11. Settings and schedules | Model, date window, frequency and company | Constrain the form width. Group fields using headings or plain semantic fieldsets. Keep saved facts selectable. Separate Save settings from Run now. |
| 12. Editable mapping rows | Gmail labels, ERP concepts or merchant mappings | Use repeating aligned rows with pickers, inline validation and one remove action per row. Preserve row identity and unsaved edits. Stack label and destination on phones. |
| 13. Run progress and history | Long-running reads, imports and syncs | Show the active operation once, then a compact timeline or table of runs. Keep counts in a sentence or definition list. Explain partial completion and offer the appropriate retry. |
| 14. Selection and bulk actions | Work on several authorized records | Use SDK selection and bulk contracts when supported. Show selected count, scope, confirmation and per-item outcomes. Never imply that selecting a loaded page selects every match. |
| 15. Empty, loading and recovery | First use, no matches, missing permission or temporary failure | Use contained SDK feedback in the affected region. Offer Connect, Clear filters, Request access or Retry as appropriate. Retain unaffected content and safe edits. |
| 16. Destructive confirmation | Disconnect a grant or remove a rule | Separate the action with a divider and state the consequence. Confirm in place where possible. Cancel returns focus. Avoid another modal inside the connector window. |

### Rules that make this testable

- **One visible enclosing frame at most per path to primary content.** Count the rendered ancestors of the active field, list or detail body. Count full borders, raised panels and rounded filled wrappers even if added by an SDK component. Exclude the host window, controls, badges, table rows, dividers and transient overlays. Sibling sections use headings, whitespace and occasional rules. Zero frames is valid.
- **Check the expanded states.** Open Workspace Users activity and issues, a Gmail review, Banking manual dates, mappings and a transaction review. Inspect visible controls, not hidden visited tabs. Fail a reference fixture that reintroduces an outer card. For the 320 px reference layout, retain at least 250 px for the table with the current presets. Rebaseline intentionally if SDK density changes.
- **Keep table behavior intact.** Use `tablePresentation="auto"` on managed lists. Below 640 px of child viewport width, preserve primary identity, status, amount with currency where relevant, and the next action. Test long labels, empty vs no results, permission loss, paging, row activation, retry and focus on return. Avoid horizontal document scrolling.
- **Model real data capabilities.** SDK 0.5.19 `ResourcePageInfo` requires `totalItems`. For a cursor-only provider, document the exception and use a shared continuation pattern until a compatible adapter exists. Test duplicate rows, stale pages after switching account, and a failed second page. No invented totals or inaccessible actions.
- **Verify interaction as well as geometry.** In both themes exercise keyboard tab selection, overflow, live theme changes and Escape with help open. Keep one scroll path for the main task. Test the narrowest child width and desktop. Preserve grant, sync, posting and retry semantics.

### Result rows and one-record editing

On 26 December 2026 the ERP catalog at `c145a12` already used a managed SDK list.
The embedded sites render their own results. The following checks apply inside
the iframe and require no change to the SDK, provider payloads or permissions.
The table records the source findings before the local changes and the
acceptance checks for each owner.

| Owner and related UI issue | Finding | Check inside the connector |
| --- | --- | --- |
| [Base #2](https://github.com/MainSequenceCorp/ERPConnectorBase/issues/2) · `d869903` | `assertConnectorLayout` can pass a form repeated once per transaction. | Reject a collection of fieldsets or disclosures. Verify aligned table cells on desktop and visible labelled values in stacked rows on phones. Include a long reference and a signed amount with currency. |
| [Banking #8](https://github.com/MainSequenceCorp/BankingConnectors/issues/8) · `83da373` | `StatementUpload` repeats the entire editor. Synced transactions, receipts and mappings also render custom rows. | Show one SDK row per source occurrence. Open one editor with the exact source. Change the second of two identical purchases, return to its page and check focus and the untouched first purchase. Reapplying a mapping clears the old selection. Preserve registration retry. |
| [Google #11](https://github.com/MainSequenceCorp/GoogleConnector/issues/11) · `89f4018` | `MailImport` puts results behind a disclosure and renders evidence and line totals as lists. | Show import, status and destination together. Keep the expense link usable. Verify each printed line total and citation against the selected invoice. |

Use the existing SDK table for a bounded result set. Reserve the form for
the selected record. Keep the amount and status visible without expanding
anything. A cursor response retains its continuation token and previous rows
on retry. The ERP [preview check](../../tests/erp/finance/browser/export-preview.live.mjs)
requires a paged SDK list and verifies keyboard navigation, the selected
source, labelled field values and focus after returning to the list.

On the local ERP host at `4d10e8b` with these test changes and the updated
Banking UI, Chromium opened 22 CSV and 22 JSON rows from synthetic preview
responses. Both runs retained identical purchases, reached the second page
and returned focus to each selected row. The harness allowed one preview
request per file and blocked confirmation and submission. The isolated run
used a different loopback port because 39751 was occupied. No provider,
live extraction, hosted release or Finance write was tested.

## How to distribute the standard

At the start of the review, the general `build-erp-connectors` skill covered registration, deployment, mounting and verification. Neither the skill nor the guide taught selection between these layouts or enforced nesting limits. Both providers maintained their own `web/FormField.tsx` and byte-identical `web/form-field.css`. The following responsibilities apply when updating the shared contract.

1. **Base owner.** Update the canonical guide and link a focused UI skill from `.agents/skills/erp_connector_base/build-erp-connectors/SKILL.md`. Distribute it via the existing Python skill installer. Pair it with a compatible browser release and preserve the SDK-managed namespaces. Link the SDK [list](../../.agents/skills/command-center/views/build-resource-list/SKILL.md) and [detail](../../.agents/skills/command-center/views/build-resource-detail/SKILL.md) skills. Publish working examples of a paged list, cursor feed, tabbed table, split view, review and inline form.
2. **Provider owners.** Migrate Google Workspace Users and Banking manual sync first. Compare against these test paths, then cover the other screens. Keep consent, requests and all business logic with the provider. Add checks in the actual child document. Banking already calls the SDK verifier in `tests/configuration.browser.mjs:328`.
3. **ERP owner.** Verify the published combination with both sites, including resize, accessibility, dismissal and focus. Track controls through the [existing issue chain](connector-form-controls.md). The proposed layout and authoring changes require separate acceptance beyond that chain.

**Evidence limits.** The synthetic browser comparison used the same Chrome, viewport matrix and local origin isolation as the [form experiment](connector-ui-gap-analysis.md#delivery-and-evidence). It measured the table wrapper and enclosing borders inside the iframe. The flat fixture used the public SDK iframe client and a plain page for demonstration only. A production change belongs in Base. No sibling code was modified, built or run. No provider data, live workflows or hosted deployments were inspected.
