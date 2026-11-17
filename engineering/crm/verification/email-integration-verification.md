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

## Live rollout checkpoint — 12 November 2026

API commit `1792c7aa83d5773d372cf163cbc934ada17fe18b` is deployed. Workflow
`b7161b67-fe47-45e9-92d4-f61729a87b0f` succeeded for the migration Job, API
and assistant. API active revision: `5c27c725-c293-443a-8523-bebb17c5fafd`;
36 active MetaTable bindings at migration `0015`. The required real-provider
pre-push gate passed with local Tau 2.0.26, openai-codex/gpt-5.6-luna, actual
MCP reads, restart persistence and a fresh API read. The API retains its
300-second idle scale-down delay, minimum zero and maximum ten replicas.

Frontend commit `ac1be83a75148721138f360c1750e2add1654326` is deployed.
Application code is unchanged from `28b5820620131df43751bd207be558c7839eb267`;
the later commit publishes verified rollout evidence. Workflow
`e7e0f084-0a13-473c-ba5a-84705dae93df` and static-site DeploymentRun
`83a4f31d-3865-4f7f-8702-500aa7543968` both succeeded. Static-site active
and desired revision: `69d51a42-e1d7-43c8-93af-171fd39cc79f`.

The actual hosted browser passed Lead search for Eric Nguyen, his Email
conversations tab, Add email conversation, the exact Lead context, resolved
Contact label Eric Nguyen and an initially empty Gmail query. The Company
resolved to Mobius Investments Ltd. Screenshots and the successful browser
receipt are preserved under `.local/email-release-20261112/`. Startup was
checked separately: bootstrap returned HTTP 200 in about 36.6 seconds in the
traced session. The live checker allows the documented credential/bootstrap
budget and waits for the asynchronous selected Contact label. No production
behavior was changed to make these verification waits pass.

The fresh live MCP catalog has 104 tools, including
`crm_gmail_conversation_preview`, `crm_gmail_conversation_import`, saved-email
reads and owner-controlled thread selection/refresh. Eric's Lead read returned
zero saved messages; the Contact-filtered Interaction read also returned zero.
The existing follow-up Task still contains only a Gmail URL in its text and
has `source_email_message_uid=null`. This release did not import that message
or create an email Interaction automatically.

### GitHub checkout recovery

Initial diagnosis incorrectly treated the stored platform key as missing:
`list_deploy_keys` deliberately hides the system key. The raw GitHub list
established that the key exists, its public/private pair matches, and SSH
authenticates it, but all four repository deployment keys were disabled by
MainSequenceCorp's `deploy_keys_enabled_for_repositories=false` setting.
The approved single-key add request returned HTTP 200 without adding a key;
the platform endpoint ignores a returned provider error, so 200 was not
restoration proof. The earlier explanation was corrected.

The user then explicitly approved enabling organization deployment keys. The
one setting was changed to true through GitHub's official API; a fresh read
confirmed the existing key is enabled and an exact platform SSH checkout
succeeded. No private key/token was exported or rotated. The original delivery
`bb3a9f38-deb5-11f1-8735-2bcc68b262a8` exhausted retries and was not replayed.
The corrected report was published through the normal Git workflow; fresh
delivery `97e37258-debf-11f1-9f07-05f9ea45c5b7` processed successfully and
admitted the successful frontend deployment above. GitHub documents the policy
at [Restricting deploy keys](https://docs.github.com/en/enterprise-cloud@latest/organizations/managing-organization-settings/restricting-deploy-keys-in-your-organization).

### Verification limits

Automatic approval review rejected creating a disposable Contact in Production
because implementation/verification did not explicitly authorize production
fixtures. No fixture was created. Mutation verification used disposable local
PostgreSQL; live business reads stayed read-only. No actual Gmail message was
read or imported, and a second real user's session was not exercised. The local
API and browser suites cover selection, sharing, source-owner controls and
transaction boundaries; they are not live Google-import evidence.
