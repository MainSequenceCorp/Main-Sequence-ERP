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
and assistant. Active API revision: `5c27c725-c293-443a-8523-bebb17c5fafd`.
The hosted catalog has 36 active bindings at revision `0015`. The required
real-provider pre-push gate passed against that exact commit with local Tau
2.0.26, openai-codex/gpt-5.6-luna, actual MCP reads, restart persistence and
fresh API read. The API revision retains a 300-second idle scale-down delay.

The fresh live MCP catalog has 104 tools, including
`crm_gmail_conversation_preview` and `crm_gmail_conversation_import`, plus saved
email reads and owner-controlled thread selection/refresh. A live
`crm_email_messages_list` read filtered by Eric Nguyen's Lead returned zero
stored messages. His existing Task URL was not automatically imported.

Frontend commit `28b5820620131df43751bd207be558c7839eb267` is pushed to
MainSequenceCorp/Main-Sequence-CRM main. Its deployment is not yet admitted.
Webhook `bb3a9f38-deb5-11f1-8735-2bcc68b262a8` was accepted and automatically
retries with `repository_provider_unavailable`. GitHub API head access succeeds;
the platform's SSH checkout returns Repository not found.

Corrected diagnosis at 16:50 UTC: GitHub's organization setting
`deploy_keys_enabled_for_repositories` is **false** for MainSequenceCorp. All
four deployment keys on Main-Sequence-CRM have `enabled=false`. The stored
platform key (digest e161a2f7f695b179, GitHub key ID 164079116) exists, its
private/public pair matches, and GitHub SSH authenticates it as
MainSequenceCorp/Main-Sequence-CRM before denying repository access.

The earlier missing-key conclusion was wrong: the platform's
`list_deploy_keys` deliberately filters its own system key out. The user
approved restoring that existing key. The supported CodeRepository add-key
request returned HTTP 200, but a raw GitHub recheck established that the
original disabled key remains present; no new key was added. The endpoint
ignores the GitHub adapter's returned error, so its 200 is not restoration
proof. No private key or provider token was exported. No backend
reconciliation, webhook replay, key rotation or organization policy change was
performed during diagnosis. The user subsequently approved enabling deployment
keys across MainSequenceCorp. At 17:34 UTC the exact GitHub organization setting
was changed from false to true through the official GitHub API, and a fresh
read confirmed the stored platform key has `enabled=true`. A fresh platform
SSH checkout of frontend commit `28b5820620131df43751bd207be558c7839eb267`
succeeded and its temporary directory was removed. No key rotation or other
organization setting was needed.

The original webhook is terminal: `failed`, with
`repository_provider_unavailable_retry_exhausted`, processed at 16:50:37 UTC.
It was not replayed. This corrected verification report is published through
the normal Git push workflow with the feature. Hosted frontend activation and
browser verification remain pending at this checkpoint.

GitHub documents that disabling this organization setting disables existing
keys and breaks their scripts and workflows:
[Restricting deploy keys](https://docs.github.com/en/enterprise-cloud@latest/organizations/managing-organization-settings/restricting-deploy-keys-in-your-organization).

Automatic approval review rejected creating a disposable Contact in Production
because implementation/verification did not explicitly authorize production test
records. No fixture was created. Mutation verification used disposable local
PostgreSQL; live checks remained read-only. Actual Gmail import and a second
real user's session were not exercised. No customer mail was read or imported.
