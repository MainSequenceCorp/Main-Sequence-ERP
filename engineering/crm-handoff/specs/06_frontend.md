# 06 — Vite + React frontend using Command Center

## The implementation boundary

Build a Vite React/TypeScript client, not an Atomic React Admin fork with a reskinned header. Command Center supplies application chrome, layout, collection/detail/picker lifecycles, feedback, themes and delegated transport. The CRM supplies route definitions, typed resource adapters, business forms, Kanban behavior, migration workflows and application policy. No Next.js, SvelteKit, Supabase client, Django frontend or Node business API is required.

Pin the source/package pair in `sources.lock.json`. Check the installed package exports and declarations before writing component props. A repository source revision and an npm version must be proven compatible; do not assume the package name implies the same release. Use public entrypoints only. In particular, do not import another repository's `src` components, `dist` internals or unpublished shell helpers.

Install/synchronize the packaged guidance with `npx command-center-sdk skills install --path .`. This does not require the optional authenticated MCP sync lane. Project-specific instructions live in `.agents/skills/mainsequence_crm_development/`; do not add them to the pruned `.agents/skills/command-center/` namespace. Refer to the actual project skills delivered in this pack rather than replacing the SDK instructions with a second partial copy.

## Root sequence and navigation

The production root sequence is invariant:

`viewport startup gate → depth-one application navigation → ApplicationPage route`

The existing Command Center host owns global navigation, application switching, account/settings/session chrome and branding. The child has **no top bar** and no duplicate application switcher. Use `ApplicationNavigationPanelShell`, one coherent CRM work area, `presentation="auto"`, stable hrefs and application-owned route commitment. Let native modified clicks/open-in-new-tab behavior work. There is no single-item rail or third navigation level.

| Navigation ID / label | Route | Main surface | Access |
|---|---|---|---|
| `contacts` / Contacts | `/contacts` | ResourceListPage; details `/contacts/:uid` | crm.read |
| `companies` / Companies | `/companies` | ResourceListPage; details `/companies/:uid` | crm.read |
| `deals` / Deals | `/deals` | Board/list mode; details `/deals/:uid` | crm.read |
| `tasks` / Tasks | `/tasks` | ResourceListPage with open/done and due-window controls | crm.read |
| `activity` / Activity | `/activity` | Read-only ResourceListPage or card presentation | crm.read |
| `data-transfer` / Data transfer | `/data-transfer` | Transfer list, wizard and durable progress detail | Existing import/export capability |
| `settings` / Settings | `/settings` | CRM vocabulary and pipeline settings only | crm.configure |

Default entry is Contacts. Do not render disabled planned destinations. Create/edit dialogs and tag management belong to their owning destination, not a new global work area. The task-focused user guide mirrors this exact navigation. Contacts, company and deal related sections live in controlled detail tabs.

## Three startup gates

From the first frame render `ApplicationStatusScreen variant="viewport"`. Before readiness, navigation and route content must be absent from the DOM, not merely hidden behind a loader.

1. Establish a validated iframe host context and apply its theme.
2. Establish usable delegated FastAPI transport/authentication for the configured CRM API release.
3. Call `/api/crm/v1/readiness/`, then obtain the safe bootstrap/settings needed by the visible routes.

Represent producer states truthfully as pending/active/complete/error. Do not invent percentages, use a timer as readiness or mark the app ready just because a token/context object appeared. App-owned readiness polling has bounded attempts/backoff and a terminal manual retry. The transport itself retains its SDK-owned retry behavior; these are separate boundaries, not nested retries of one failed fetch.

On context/session replacement, transport loss or terminal authentication change, abort obsolete startup and route requests, unmount the shell, clear user/workspace-scoped cached records and return to the same gate. Never show one user's CRM records while connecting another user's session. Protect unsaved data from cross-session disclosure; do not persist draft PII globally in localStorage.

Standalone rendering is a separately named local/test entrypoint only. A browser test may inject a documented fake parent, mock delegated transport and fake readiness endpoint; the production build must not silently fall back to a standalone bypass or accept an arbitrary query-string user identity.

## Delegated HTTP adapter

Read C06 and the installed `/embed` declarations. The documented call shape is:

```ts
const response = await iframeClient.fetchFastApi(
  { resourceReleaseUid: configuredFastApiReleaseUid, path: "/api/crm/v1/contacts/" },
  { method: "GET", signal },
);
```

The application supplies the trusted release UID and relative route; the SDK owns the credential exchange, runtime URL resolution and required authorization/release headers. Do not put platform tokens into Vite environment variables, localStorage, route state, logs or the resource definition. Do not manually parse credentials or create an independent auth client.

Configure an exact trusted parent-origin policy, the SDK client context listener and ready handshake in the order specified by the installed embed skill. A reported host user identity can select UI state but cannot authorize backend data access. Unsubscribe/dispose listeners and abort outstanding requests on unmount.

Wrap this transport in an application-owned typed HTTP client that parses CRM errors and JSON. Adapt it using `createHttpResourceAdapter` or the actual `ResourceAdapter` interface at the installed version. Do not invent argument names; inspect declarations and compile them. Forward AbortSignal throughout. Translate `pageIndex/pageSize` to `page_index/page_size`, encode semantic filters, normalize returned rows and preserve authoritative pageInfo.

Use dedicated `discover` requests without pagination/sort. The adapter must not fetch discovery again merely because the user clicked the next page. All caches include the current principal/workspace, resource and semantic query keys. Clear or invalidate relevant list/detail/board/activity keys after confirmed mutations.

Retry classification follows the embed skill: unauthorized reacquisition is bounded; permission/origin denial is terminal; a missing route is not cold start; supported transient runtime statuses use SDK policy. Unsafe POST/PATCH replay is not enabled until command idempotency is implemented and tested. A 409 is a business conflict shown to the user, not a request to repeat automatically with a new version.

## Collection and detail screens

Use `ResourceListPage` for contacts, companies, deal list mode, tasks, activity and transfers. Use its embedded mode for related collections. It already owns header/toolbar/search/filter/result-count/selection/pagination/loading/empty/error behavior. Do not rebuild those pieces in application CSS or wrap the view in an extra card.

Resource definitions contain stable identity, labels, locally trusted column renderers and normalized adapters. Endpoint paths, auth, query caches and router effects remain in application controllers. Use the columns in spec 04 and the backend's authorized discovery order. Generic backend columns require safe value paths and data types; never evaluate render code received from an API.

For mobile set the supported adaptive presentation and primary/secondary/tertiary column importance. Use SDK cells such as `ResourceIconLabelCell` and `ResourceStatusCell` where their installed contracts fit, with CRM-owned icons/labels/semantic tone. Enable activation through the SDK resource intent and transition lifecycle; do not insert an "opening" row into the table.

Use `ResourceDetailShell` for identified records, controlled summary models, headerActions and tabs. Use embedded resource lists for relations. No second breadcrumb/summary/tab styling system. The domain content inside a tab can be custom.

### Contacts

List searches names, company, title and typed email/phone methods. Detail has **Overview**, **Notes**, **Tasks**, **Deals** and **Activity**. Overview edits names, title, company, owner, status, tags and communication methods. Add-note and add-task actions are visible when permitted. The summary displays company, owner, last interaction and open-task count. Do not display an imported newsletter flag as verified marketing consent.

Create/edit forms support multiple typed email/phone fields with accessible add/remove controls. The company/owner/tag lookup uses the SDK ResourcePicker where applicable, backed by authorized lists. Owners are existing users only. Keep source metadata in a collapsed diagnostic section visible only where appropriate, not in normal editing controls.

### Companies

Detail has **Overview**, **Contacts**, **Deals** and **Activity**. Show archive state explicitly. Company archive does not warn that all contacts will be deleted, because the target deliberately does not implement that cascade. Contacts/deals linked to an archived company remain navigable under permissions.

### Deals

Offer Board and List as subdivisions of the same Deals route, preserving the selected pipeline and filters in URL state. Detail has **Overview**, **Notes**, **Contacts** and **Activity**. Amount is entered as a decimal string with explicit currency; never run parseFloat before sending it. Expected close is a date, not a local-time timestamp. Do not total different currencies as one amount.

### Tasks and notes

Tasks expose open/done state, due-window filters, owner, required contact, and explicit Complete/Reopen. A due date does not imply automatic email delivery; v1 reminders are visible in the task list/summary. Do not add background notifications without a separately specified channel.

Notes support plain text or safely rendered sanitized Markdown, explicit occurred_at and optional source links. The current author is server-assigned. Editing text does not automatically change occurred_at or contact status. Do not auto-load imported remote images/attachments.

## Kanban implementation

Atomic A11 is the drag-intent reference; its capped queries and multi-request write algorithm are not reused. Compose the specialized board inside an ApplicationPage/ApplicationPageStack without recreating global chrome. The SDK does not need an invented CRM Kanban component: the board is application-owned domain layout, using the SDK theme and common controls.

Fetch pipeline stages, board version, counts and per-currency totals from the board endpoint. Load cards in each stage through the declared paged stage endpoint. Show `loaded / total` and an explicit Load more control; never imply that 100 loaded cards are all cards. Empty stages remain visible as valid destinations.

A move expresses `{expected_version, expected_board_version, target_stage_uid, before_deal_uid}`. Null before UID means the global end of the destination stage, not the end of the current filtered page. Relative move targets must be visible/valid. A filtered board may move before a known card or to the explicitly labeled end; it cannot infer unseen intermediate positions.

Optimistic rendering captures a rollback snapshot. On success adopt returned versions and invalidate affected board/detail data; on conflict restore the prior local state, refetch and explain that the pipeline changed. Never optimistically delete contacts or mark an import complete.

Provide a keyboard-accessible **Move deal** dialog invoking the same endpoint. On narrow/coarse-pointer layouts, use a selected-stage vertical list or List mode rather than making horizontal dragging the only way to work. All drag handles have an equivalent non-drag action, visible focus and usable touch targets.

## Merge workflow

Launch from a contact detail, pick the other contact using ResourcePicker, and request a server preview. Clearly label the survivor and the record being merged. Show differing scalar fields, combined methods/tags, relation counts, historic-date decisions and any owner/status conflicts. The user chooses among allowlisted field resolutions; unchecked fields follow the documented survivor rule.

Confirm against the returned plan hash and both versions using a single idempotent command. A stale preview requires a fresh review. Disable duplicate submissions while retaining the command key for an ambiguous transport outcome. After success route to the survivor and invalidate both contacts, related companies/deals/tasks and activity. On failure do not remove the loser or leave a partly merged local cache.

## Data transfer workflow

The visible sequence is **Source → Mapping → Review → Run → Report**. The screens are application-owned business forms within SDK pages; transfers themselves use ResourceListPage and a detail shell where appropriate.

Source chooses an explicit profile, source account connection and file. Display accepted types and configured size limits before upload. Mapping exposes column preview, source-owner resolution, company/stage references, date/timezone/currency and unknown-field/update policy. It must never ask the user for platform tokens or new-user passwords.

Review shows proposed creates/updates/skips/conflicts, dependent blockers, warning acceptance and field-level errors. The button label distinguishes strict execution from explicitly importing valid rows only. A changed mapping invalidates the displayed plan immediately. An import with unknown stages cannot be presented as ready by picking an arbitrary first column.

Run shows durable server counts, status and cancellation state, not browser loop progress. Route by job UID so refresh resumes observation. Poll with cancellation and bounded backoff; stop on terminal status. The worker does the work regardless of whether this page remains open. Retry invokes a server-controlled same-plan retry, not a new upload.

Report shows committed/skipped/failed/blocked rows, omitted binary-attachment coverage, source preservation warnings, exact exported/imported entity coverage and a safe CSV error report. Display "Partially completed" when earlier rows committed and later rows failed. Never display a green full-success state solely because the HTTP request returned 202.

## Visual rules and accessibility

Use the existing Command Center typography, semantic variables, density and surface hierarchy. Default light appearance comes from the host; support host-driven dark/light changes. Do not introduce a parallel brand palette, copy Atomic hex colors, add literal fallbacks to SDK variables or invent `--ms-*` token names.

Import the SDK theme and component styles once at entry. If Tailwind is actually used, follow the pinned skill's style ordering rather than copying Atomic configuration. Standard page gutters/cards/headers/stacks/grids come from `/layout`; only board geometry, forms and specialized business layouts are application-owned.

Every route has exactly one ApplicationPage. ResourceListPage/ResourceDetailShell are not wrapped in ApplicationCard. Custom note/forms may use a standard card; intentional full-bleed content uses the documented option. Keep user-visible errors readable, preserve focus across dialogs, respect reduced motion and avoid hover-only affordances.

Use `useCommandCenterViewport` rather than ad hoc matchMedia. Test narrow inputs at 16px and coarse-pointer controls at least 24px, no horizontal page overflow, keyboard access to every mutation, descriptive labels and visible focus. SDK geometry assertions complement screenshots; neither theme-token auditing nor "looks good on desktop" is sufficient.

## User documentation and evidence

The shipped `/docs/` is task-focused end-user help, not this engineering pack. Initialize through C15, mirror the navigation IDs above in `documentation/navigation.json`, run docs:sync/docs:check, and build the application and guide in one artifact. Expected output includes `dist/index.html` and `dist/docs/index.html`.

Keep this handoff under `engineering/crm-handoff/` in the implementing repository, outside the served guide. Verify direct nested documentation URLs, app-to-help links, mobile and desktop, no missing same-origin assets, and labels matching the actual rendered UI. Do not publish architecture diagrams, API paths, internal source IDs or deployment tokens as help pages.
