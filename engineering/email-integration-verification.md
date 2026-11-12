# Shared email conversations: implementation verification

Evidence dated 12 November 2026. API release base: `b8b1f30`; frontend release
base: `d276bb7`. Publication and live Google verification are pending this entry.
No customer messages were imported to establish these local results.

## Implemented behavior

- Lead → Email conversations → Add email conversation preloads the Lead and
  Contact. A review binds exact CRM context, actor/account, message identities
  and content hashes. Select historical messages and explicitly confirm sharing
  with CRM readers. Each bounded review page is imported independently.
- `EmailLeadLink` saves an explicit Interaction/Lead association atomically with
  the selected message batch and audit. Lead, Contact, Interaction and Deal read
  the same history. Import leaves new source mappings with sync off.
- Stored copies are readable with CRM read access. Private mailbox grants and
  future-sync controls belong to their source owner. Cross-mailbox copies retain
  provenance and advisory duplicate notices; no automatic consolidation occurs.
- Exact-thread future replies require separate owner enrollment. Visible-reader
  polling and explicit refresh honor the enrollment boundary, grant and version
  fences. No unattended mailbox worker or whole-mailbox import is present.
- Plain-text rendering excludes active markup, remote images, Bcc and binary
  attachments. Follow-up Tasks remain separate and preserve existing business
  fields. Contact merge preserves a sole Lead and email associations; two Lead
  contexts block consolidation.
- REST and authenticated MCP use shared services. Tools include
  `crm_gmail_conversation_preview`, `crm_gmail_conversation_import`,
  `crm_email_messages_list/get` and owner-only thread selection/refresh.

## Executed local checks

| Check | Evidence |
| --- | --- |
| Full API release regression | 382 passed, 38 skipped (optional local PostgreSQL-binary cases), framework deprecation warnings only. |
| Final focused API regression | 41 passed after final relationship guards; real SQL on disposable PostgreSQL, selected history, two owners/readers, MCP import, audience/context/content/page fences, audit rollback, merge, Task and Lead search. |
| Provider migrations | Complete SQLite/PostgreSQL history to `0015`; fresh interpreter read and catalog checks. |
| MCP and usage publication | REST/MCP parity and authenticated skill publication; 104 tools with optional modules enabled; mirrored usage packs. |
| Frontend units | Eight release test files passed with locked SDK 0.5.17. The original workspace's SDK 0.5.19 checks also passed. |
| Type/build/guide | TypeScript, Vite and Docusaurus passed; both application and `dist/docs` generated, 27 pages validated. |
| Theme | Audit passed for five CSS files. |
| Browser | 123 intercepted requests; Lead context, two-of-three historical selection, shared-audience confirmation, safe rendering, owner sync, stale-version recovery, Task follow-up; populated review and reader across all six SDK viewport entries, light/dark. |
| Built artifact | App gate, all 26 guide links, direct help, desktop/mobile light/dark and return navigation passed. |

Browser requests use an owned fixture and block external services. SQL checks
create disposable PostgreSQL containers with random loopback ports and cleanup.
They do not establish a live Google import, second real user or hosted grants.
The isolated release retains SDK 0.5.17 and its existing dependency lock; pending
localization changes in the primary checkout remain untouched.

## Delivery boundary

API migrations `0014` and `0015` must finish through `migrate-crm` before frontend
publication. The real-provider local-agent pre-push check, deployed MCP catalog,
actual hosted page and live persistence must be checked separately. This entry
will be supplemented with rollout evidence after those checks complete.

Gmail sending, binary attachments, private/team-only sharing, purge and email
portability remain outside this release. A Gmail URL in Eric's Task alone remains
an external reference; the implementation does not automatically import it.
