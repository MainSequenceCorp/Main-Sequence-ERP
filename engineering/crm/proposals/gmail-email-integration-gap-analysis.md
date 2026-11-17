**CRM email history and Gmail integration: gap analysis**

Historical baseline from 9 November. The 10 November source implementation and
its remaining delivery boundaries are recorded in the
[implementation report](../verification/email-integration-verification.md).

The authoritative shared-conversation decision is now
[API ADR 0002, amended 12 November](../../../../mainsequencecrmapi-b825d486-6f2f-42da-a79b-08e53f2fb2d5/docs/crm/google_workspace_module/adrs/0002-selected-email-history.md).
It records private mailbox authority, explicit sharing with CRM readers, reviewed
historical conversation import, saved Lead associations and separate per-owner
future-reply selection. It distinguishes accepted requirements from the incomplete
local implementation and the deployed application. The historical analysis below
must not be read as completion or as authority to import a customer's messages.

Prepared 9 November 2026. Status: implementation proposal with the selective
email import/sync boundary approved by the user on 9 November 2026, based on the local
frontend (`d276bb7`) and API (`7feeee2`) checkouts on `main`. This document
does not establish deployed behavior or verify Eric's records. The quoted
Eric workflow is the requested use case, not a new instruction to change him.

The CRM already has follow-up Tasks, manual email Interactions, and a per-user
Google connection. The missing product is durable, searchable email history
with message provenance and a usable follow-up workflow. Deliver explicit
email capture first, then add ongoing synchronization over the same records.

**Approved import and sync boundary**

Email capture is permitted for explicitly selected CRM correspondence. Connecting
or reconnecting Google does not import emails or enroll the mailbox in sync.

- A user explicitly selects messages for a one-time import or threads for
  ongoing synchronization. Preview and confirmation identify the included
  messages and historical range before CRM stores their contents.
- Selecting one message does not automatically enroll its whole thread or any
  other conversation in ongoing sync.
- Background sync updates only explicitly enrolled threads. Sharing a sender,
  recipient, Contact, Company or domain with an enrolled thread does not make
  another thread eligible.
- Gmail search results and mailbox-change notifications are discovery inputs,
  not authorization to persist every returned email. Enforce the selected scope
  on the backend before content retrieval for sync and again before commit.
- Retry, cursor recovery, historical backfill and reconnect preserve the
  approved selection. They must never broaden into a whole-mailbox import.
- Users can stop synchronization for a selected thread. Importing the entire
  mailbox automatically is outside the approved implementation.

**Target behavior**

A user records or imports an email, reviews the CRM people and optional Deal
context, and saves its sender, recipients, timestamps, subject, body, message
and thread identifiers when available, and a reference to Gmail. The email is
readable and searchable inside CRM without opening Gmail. The user can create
a separate owned, dated follow-up Task linked to that email. A Lead can point
to that Task as its next action while retaining a lifecycle status such as
`contacted`. A later opt-in sync appends eligible replies and reports failures.

**Verified source baseline and gaps**

“Implemented” below means present in the inspected source, not proven live.
P0 is necessary for the first useful email-history release; P1 adds ongoing sync;
P2 extends the integration beyond this request's essential workflow.

| Capability | Current implementation and evidence | Gap and recommended priority |
| --- | --- | --- |
| Lead status and next action | `LeadStatus` is `to_contact`, `contacted`, `qualified`, `nurture`, or `disqualified`. A Lead has `next_task_uid`; persistence checks that the Task is open, unarchived, and belongs to its Contact. See API [models](../../../../mainsequencecrmapi-b825d486-6f2f-42da-a79b-08e53f2fb2d5/src/erp/crm/solution_selling/models.py) and [record repository](../../../../mainsequencecrmapi-b825d486-6f2f-42da-a79b-08e53f2fb2d5/src/erp/crm/repositories/records.py). | Keep “Follow up on email” as Task wording. No new lead status is needed. P0: show Task title, due date, owner and link rather than a shortened UUID in the Lead list. |
| Follow-up Task | Tasks have a required Contact, optional owner and due date, type, text, and completion fields. The Lead references the Task; the Task has no `lead_uid`. See [Task models](../../../../mainsequencecrmapi-b825d486-6f2f-42da-a79b-08e53f2fb2d5/src/erp/crm/models/tasks.py). | P0: add a typed email/Interaction reference and a create-follow-up action. A Gmail URL embedded in Task text is not a structured association. |
| Completing the next action | Lead writes validate that their selected Task is open, but the core [Task completion command](../../../../mainsequencecrmapi-b825d486-6f2f-42da-a79b-08e53f2fb2d5/src/erp/crm/repositories/tasks.py) does not reconcile Lead next-task references. | P0: define completion/archive behavior so a finished Task is not presented as pending. Recommended: clear the affected Lead pointer atomically, with version/audit updates; reopening does not silently select it again. Preserve existing campaign reconciliation behavior. |
| Notes and external links | The API accepts Markdown, an optional title, one Contact or Deal parent, and up to 20 `external_link` attachment references marked `source_verified=false`. See [Note](../../../../mainsequencecrmapi-b825d486-6f2f-42da-a79b-08e53f2fb2d5/src/erp/crm/models/notes.py) and [AssetRef](../../../../mainsequencecrmapi-b825d486-6f2f-42da-a79b-08e53f2fb2d5/src/erp/crm/models/common.py). | Useful for commentary and source links. They provide neither typed email metadata nor mailbox provenance. Native file attachment storage is a separate P2 capability. |
| Existing email log | An Interaction supports `kind=email`, people, subject, scheduled/occurred dates, preparation, outcome and next steps. People have `organizer`/`attendee` roles. See [Interaction model](../../../../mainsequencecrmapi-b825d486-6f2f-42da-a79b-08e53f2fb2d5/src/erp/crm/models/interactions.py). | P0: no sender/To/Cc roles, bodies, direction, provider IDs, thread membership, or original URL fields. Generic outcome notes cannot substitute for a stored message. |
| Google authorization | The backend has actor-bound OAuth, PKCE, encrypted refresh grants, scope checks, refresh, disconnect and reconnect states. `gmail.readonly` is already requested. See [security](../../../../mainsequencecrmapi-b825d486-6f2f-42da-a79b-08e53f2fb2d5/src/erp/crm/google_workspace/security.py), [service](../../../../mainsequencecrmapi-b825d486-6f2f-42da-a79b-08e53f2fb2d5/src/erp/crm/google_workspace/service.py), and [routes](../../../../mainsequencecrmapi-b825d486-6f2f-42da-a79b-08e53f2fb2d5/api/erp/crm/google_routes.py). | Reuse this foundation. P0: prove the deployed Gmail consent/read path and the changed data-sharing experience. Read-only body retrieval needs no Gmail send/modify scope. |
| Gmail extraction and identity | `_gmail()` retrieves at most 25 selected messages per page with `format=metadata` and From/To/Cc headers. It emits people keyed as `gmail:{email}` and discards message identity/content. See [imports.py](../../../../mainsequencecrmapi-b825d486-6f2f-42da-a79b-08e53f2fb2d5/src/erp/crm/google_workspace/imports.py). | P0: introduce a distinct message preview/import path and MIME parser. The existing correspondent key cannot identify messages or deduplicate replies. Preserve the current contact-intake behavior. |
| Source policy | The accepted [Google intake ADR](../../../../mainsequencecrmapi-b825d486-6f2f-42da-a79b-08e53f2fb2d5/docs/crm/google_workspace_module/adrs/0001-google-workspace-intake.md) explicitly excludes retained mail bodies, attachments and ongoing mailbox synchronization. | P0 prerequisite: a new ADR must supersede those decisions for reviewed email capture. P1 must separately define the scope and authority of unattended synchronization. |
| Contact history and reading UI | Contact tabs currently expose Overview, Notes, Tasks, Deals and Activity. Generic Task/Note detail shells have no body/attachment content; the generic Overview renders no additional content. The richer Markdown viewer is currently used for Prompts. See [Resources.tsx](../../../src/erp/crm/Resources.tsx) and [MarkdownContent](../../../src/erp/crm/prompts/MarkdownContent.tsx). | P0: email list and reader on Contact and relevant Interaction/Deal pages, rendered Task details, clickable safe links and follow-up controls. Complete Note rendering if the same release promises formatted Notes as an end-to-end feature. |
| Search | Interaction search is configured for `subject` only. See `RECORDS` in the API [repository](../../../../mainsequencecrmapi-b825d486-6f2f-42da-a79b-08e53f2fb2d5/src/erp/crm/repositories/records.py). | P0: permission-filtered local search across email subject, addresses and normalized body, with date/context filters and authoritative pagination. A Gmail query or a filter of already-loaded rows is not CRM history search. |
| Ongoing synchronization | Google intake consists of user-initiated previews and per-item commits. No Gmail history cursor, sync worker, watch lifecycle or sync Job is declared in the [workflow](../../../../mainsequencecrmapi-b825d486-6f2f-42da-a79b-08e53f2fb2d5/.mainsequence/workflows/crm-api.yaml). | P1: persistent scope/cursors, resumable backfill, incremental changes, leases, rate-limit recovery, pause/reconnect and truthful progress. Push notifications can follow scheduled incremental reads. |
| Assistant workflow | The CRM MCP publishes Tasks, Notes and Interactions through shared services. It has no stored-email or Gmail-import tool family. See [mcp_tools.py](../../../../mainsequencecrmapi-b825d486-6f2f-42da-a79b-08e53f2fb2d5/api/erp/crm/mcp_tools.py). | P0: typed stored-email list/get and capture/follow-up operations through the same service boundary. A Gmail connector available to this coding chat does not provide a Gmail integration to the deployed CRM assistant. |
| Lifecycle and portability | Contact merge explicitly rewrites Interaction participant references. Portable export currently enumerates companies, contacts, deals, Tasks, Notes, tags and pipeline data, and excludes Interactions. See [merge](../../../../mainsequencecrmapi-b825d486-6f2f-42da-a79b-08e53f2fb2d5/src/erp/crm/repositories/contacts/merge.py) and [export](../../../../mainsequencecrmapi-b825d486-6f2f-42da-a79b-08e53f2fb2d5/src/erp/crm/portability/exporting.py). | P0: include email/contact references in merge, archive and purge rules. Define retention and export visibility explicitly. P1: extend the versioned portable format and round-trip tests for messages, conversations and Task links; do not imply existing exports include them. |

**Recommended data design**

Keep Interactions as the existing conversation record and introduce typed
EmailMessage children. For Gmail, use one Interaction for a reviewed thread
and one EmailMessage for each saved message. A manually recorded email can
start its own email Interaction. Preserve manually entered email Interactions
without fabricating missing message details; allow an explicit later link.

| Record | Proposed fields and invariants |
| --- | --- |
| EmailMessage | UUID, version/audit fields, `interaction_uid`, source (`manual` or `gmail`), sender and ordered To/Cc address/name lists, optional appropriately protected Bcc if returned, subject, sent date, Gmail internal date, import date, normalized plain-text body, body availability/truncation state, optional sanitized HTML, direction and original URL. A message without recoverable text must state that fact. |
| Gmail source identity | Stable Google account identity (`sub`, kept behind a safe mailbox reference), Gmail message ID, Gmail thread ID, optional RFC Message-ID, and fetch provenance. Enforce uniqueness on account identity plus Gmail message ID, independent of token/connection renewal. Gmail ID, RFC Message-ID and thread ID are distinct. The current actor/account-derived source connection may help reuse provenance, but its `gmail:{email}` Contact keys must remain separate. |
| Thread/Interaction association | Unique account/thread mapping to a CRM Interaction; reviewed Contact participants and optional Company/Deal context. Provider thread membership must not infer a Deal or publish unreviewed participants automatically. Gmail thread IDs are mailbox-scoped. |
| Task reference | Optional `source_email_message_uid` alongside its existing required Contact; derive the Interaction through the email. Validate that the chosen Contact participates in the linked conversation. Keep the Lead's existing `next_task_uid`; do not add a second source of truth for the next action. |
| Sync state, P1 | Durable actor/account binding, selected scope and policy version, status, history cursor, backfill continuation, last successful check, last safe error, next attempt, lease owner/expiry and connection generation. Optional watch expiry belongs here if push is added. |

Use typed address data on EmailMessage rather than forcing mail header roles
into Interaction's meeting-oriented participant roles. Keep the original
subject separately when it exceeds Interaction's 255-character limit. Set
explicit body/recipient limits and expose partial content; silently truncating
then claiming the full email was saved would violate the requested behavior.

Persist sender-supplied Date and Gmail's `internalDate` separately; they have
different meanings. Google exposes immutable message IDs, thread IDs and MIME
parts in its [Message resource](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.messages).
An RFC Message-ID can aid correlation across mailboxes but must not alone
grant access or silently merge records. Multiple users importing copies of the
same email require an explicit cross-mailbox deduplication policy later.

Store a reviewed original Gmail URL where available. Treat it as a convenience
link: it neither identifies an authorized CRM record nor gives another person
mailbox access. Test account selection and message opening with a real Gmail
session rather than assuming a URL fragment or API ID is a universal web link.

**Backend and frontend contract handoff**

These are proposed application endpoints and tool families, not existing API
contracts. Finalize exact strict models in the API repository first.

| Surface | Proposed boundary |
| --- | --- |
| Stored emails | `GET /api/crm/v1/email-messages/`, `GET /api/crm/v1/email-messages/discovery/`, and `GET /api/crm/v1/email-messages/{uid}/`. Collections contain summaries; full bodies are returned by an authorized detail read. Use public UUID identity. |
| Manual capture | `POST /api/crm/v1/email-messages/` accepts known mail fields and reviewed CRM context. Source IDs can be absent. The server marks provenance as manually recorded; caller-supplied metadata cannot claim verified Gmail retrieval. |
| Gmail capture | `POST /extensions/google/email-previews/` and `POST /extensions/google/email-imports/` for an explicit bounded query/selection or a known authorized message ID. Reuse actor-bound preview validation, with a short-lived server-side payload reference rather than packing bodies into the current 16,000-character preview token. |
| Follow-up | A shared command accepts the saved email, Contact, Task wording/owner/due date and optional Lead with expected version. If one UI action promises email capture plus follow-up/Lead linkage, commit those records and audit/provenance atomically. Standalone follow-up creation uses the same command service. |
| Sync control, P1 | Authenticated start/status/pause/resume operations under `/extensions/google/`; a start returns an accepted durable run, not completed history. Poll status through the normal CRM transport. |
| Assistant | Proposed `crm_email_messages_list/get/create` plus narrowly scoped import/follow-up operations. Shared services enforce the same effective requester, versions, capabilities and publication rules as REST. Never expose Google credentials or permit the model to choose an actor. |

Declare semantic search, filters, sort vocabulary and hidden Contact scope
through installed `command-center.resource_discovery@v1`. Normalize lists to
`command-center.resource_collection@v1` (`items`, authoritative `pageInfo`).
Reject presentation parameters on discovery and mount it before UUID routes.
Use existing error semantics: validation, forbidden/not-found, and version or
relationship conflicts. Forward cancellation for reads; mutation cancellation
does not prove rollback. Read current state after uncertain writes.

Build collections with ResourceListPage, readers with ResourceDetailShell and
EntitySummary, and relationship choices with ResourcePicker. Reuse the pinned
Command Center SDK `0.5.17`, delegated CrmApi transport and startup gate.
Neither a new SDK feature nor a new authentication system is indicated by
this analysis. Add Contact Emails/Interactions tabs, a message reader with
conversation navigation, and a Create follow-up action. Lead rows should show
the next Task's title and due state. Empty, loading, failed, partial-body and
disconnected-source states must distinguish what is already stored from what
still needs Google access.

**Data handling and synchronization decisions**

The recommended first release publishes only emails the user explicitly
reviews into existing CRM visibility. Explain that choice before import.
Mailbox OAuth ownership remains private; receiving a grant must not make the
whole mailbox readable to every `crm.read` user. A mailbox-private email view
would require additional platform-policy design and is outside this default.

Use the existing granted `gmail.readonly` scope for body retrieval; inspect
actual grants rather than assuming consent succeeded. Google's [scope
documentation](https://developers.google.com/workspace/gmail/api/auth/scopes)
classifies it as restricted. Confirm applicable production verification and
server-side data-handling assessment requirements for the intended Google
app audience as a release dependency. The current source already requests
this scope; adding body capture changes retained data and the user-facing
explanation, not the need for a send scope.

Parse MIME recursively, including multipart alternatives and charset/base64url
decoding. Render plain text in the first release. HTML fidelity is optional
and needs sanitization, remote-image blocking and safe links. An email body
is untrusted content for both the reader and assistant; it must not execute
HTML or become authority to perform CRM actions. Keep message bodies and
credentials out of logs, audit diffs and list responses.

For P1, use explicit opt-in for individually selected threads under the approved
boundary above. Bounded searches help users choose threads; saving a search
does not automatically authorize future matching threads. A scheduled backend Job can read incremental history before
introducing push infrastructure. Retain the selected scope while processing
mailbox history; that history is not permission to import the whole mailbox.
Recheck owner authority, capabilities, connection state/generation and scope
at execution and commit. A workload credential alone is not a human's
continuing permission to publish mailbox data. The platform-supported worker
identity/delegation must be verified before unattended sync ships; do not use
a process actor as a substitute for the signed requester.

Backfill only eligible messages, paginate and persist progress, and advance
the durable history cursor only after the covered work commits. Use a lease
and message uniqueness to tolerate duplicate delivery and restart, without
reintroducing CRM command receipts or an Idempotency-Key requirement. Google
requires a new full synchronization when an old history cursor returns 404;
here that must rebuild only the selected scope. See [Gmail synchronization](https://developers.google.com/workspace/gmail/api/guides/sync).

If faster updates are needed, add Gmail watch and Pub/Sub. Notifications
contain change hints rather than message bodies. Renew watches before expiry
and keep periodic reconciliation because notifications can be delayed or
dropped. Google's [push guide](https://developers.google.com/workspace/gmail/api/guides/push)
requires watch renewal at least every seven days and recommends daily renewal.
A push webhook, if chosen, needs verified provider delivery and its own exact
public-ingress declaration; it must never accept an arbitrary mailbox address
as authority. A pull subscription avoids a new public callback but still
needs authenticated delivery and durable processing.

Disconnect must fence in-flight work and stop new provider reads. Previously
published CRM emails remain under an explicit retention policy, with a
separate authorized purge operation. Distinguish source deletion, mailbox
Trash, CRM archive and CRM purge. Reconnection to the same account must not
duplicate saved messages or resurrect explicitly excluded/purged content.

**Implementation backlog and dependencies**

| Work item | Owner and dependency | Concrete completion evidence |
| --- | --- | --- |
| E1 — Capture and sharing decision | API/product; first | New ADR incorporates the approved selective-import/sync boundary and supersedes the relevant Google-intake exclusions; defines reviewed publication, source provenance, size limits and retention/purge. |
| E2 — Email persistence | API; E1 | SQLAlchemy-authored MetaTables, additive migrations usable by the current release, unique source keys, thread mapping and Task FK; local SQLite history, private PostgreSQL commands, rollback, stale-version and fresh-process catalog binding proven. |
| E3 — Shared services and API | API; E2 | Stored-email collection/discovery/detail, manual capture, atomic source/audit/follow-up writes, requester checks and search. Search/body visibility, merge/archive, purge and unknown-write outcomes covered. |
| E4 — Explicit Gmail capture | API; E1–E3 | Separate message preview/import, full-message retrieval and MIME decoding, account-bound references, duplicate prevention and reconnect handling. Current correspondent import tests continue passing. |
| E5 — Email and follow-up screens | Frontend; E3–E4 contracts | Contact email history, reader/thread navigation, Gmail link, full Task detail, Create follow-up and readable Lead next action; fixture browser checks across supported sizes/themes and keyboard use. |
| E6 — Assistant access | API and both usage packs; E3–E4 | Shared-service MCP tools, tool coverage/publication tests, synchronized API `.tau/skills` and frontend `.agents/skills/mainsequence_crm` usage guidance. Real local-agent read-back proves stored email and linked Task, while distinguishing manual versus Gmail capture. |
| E7 — First release evidence | Both; E2–E6 | Required frontend and API checks, same-artifact user help, governed disposable-fixture round trip, live Gmail consent/import/read-back and hosted caller isolation. This completes the explicit-capture milestone. |
| E8 — Durable incremental sync | API and frontend; E7 plus worker-authority proof | Backend Job, durable scope/cursors/leases/retries, resumable backfill, status and pause/resume UI; restart, expired history, quotas, reconnect and revocation tests. Add the Job to the existing `crm-api.yaml`, outside deployment execution steps. |
| E9 — Portability and operational hardening | API; E3, alongside E8 | Versioned export/import of email records and relationships, no OAuth material in exports, quota/backlog/last-success metrics and recovery procedure. Required before claiming complete email-history portability. |
| E10 — Optional extensions | Separate scope after evidence | Push acceleration, stored binary attachments/inline images, mailbox-private access, broader historical migration or email composition/sending. Each has independent contracts and release criteria. |

E1–E7 form the recommended first delivery. E8 makes the missing automatic
conversation/body sync real. E9 closes the existing export omission for the
new email history. No calendar/contact bidirectional sync or Gmail sending is
needed for the described use case. Effort should be estimated after E1 and
the worker-authority spike; percentages of completion would obscure the
substantial persistence and operational work still missing.

**Acceptance scenario using Eric**

1. Resolve the existing Contact and Lead unambiguously and read their current
   versions. Review the already-linked Gmail message in the authorized mailbox;
   a URL alone does not establish a message body, immutable ID or mailbox identity.
2. Preview the chosen message, its sender/recipients, date, subject, body and
   intended CRM visibility. Choose the Contact and any optional Deal explicitly.
3. Save exactly one email with provenance and the original Gmail reference.
   Reload CRM in a fresh session and find the message by a body phrase while
   Google access is disconnected. Opening Gmail remains dependent on mailbox access.
4. Reuse Eric's existing follow-up Task when suitable; do not create a second
   Task merely because the email is newly captured. Add its typed email link,
   preserve its owner/due date unless changed intentionally, and keep the Lead's
   next-task link. Update `contacted` only if needed and supported by the user's
   requested action; importing an inbound email alone must not change status.
5. Repeat the selection and simulate a lost response. Read-back finds the same
   email and Task; uniqueness/version fences prevent duplicate history or lost edits.
6. A user without appropriate CRM rights cannot read the email or search its
   body. A user with no right to Eric's mailbox cannot import from that grant.
7. For P1, opt in the selected thread, receive a new eligible reply, and show it
   once. Restart mid-run, expire a cursor, disconnect and revoke permission;
   recovery preserves existing data and never reports an incomplete sync as done.
8. Connecting or reconnecting Gmail alone stores zero emails. Importing one
   selected message stores only that selection and leaves thread sync off.
   Enrolling its thread permits eligible updates there; unrelated threads,
   including another thread involving Eric, remain excluded. Pause, retry,
   historical backfill and expired-cursor recovery never broaden the selection.

Existing Notes and Tasks containing Gmail URLs remain valid context. Offer an
explicit attach-existing-email path; do not scrape every historical URL or
invent sender/body/IDs during migration. Existing manual email Interactions
must be linkable without creating duplicate conversation cards.

**Verification limits and release gates**

This analysis inspected implementation, contracts, tests and maintained docs
in both repositories and checked current Google documentation. No customer record,
Google grant, release, migration, deployment or SDK dependency was changed.

| Evidence category | Result for this analysis |
| --- | --- |
| Existing focused API tests | Five passed, ten deselected: PKCE/actor-bound sealing, redirect URI, Gmail header parsing, bounded preview reads and captured import-command SQL shape. Command: `timeout 40s .venv/bin/python -m pytest tests/test_google_workspace.py -q -k 'gmail_parser or pkce_url or google_redirect_uri or google_preview_uses_bounded_batch_reads or import_is_one_governed_record_provenance_and_activity_write'`. These use isolated/mock dependencies and do not prove live Google or database execution. |
| Full Google test file | Started, then interrupted after progress stopped; no complete suite result. |
| Analysis document | Local Markdown link targets checked and `git diff --check` passed. |
| Frontend typecheck | Not run; application source was unchanged. |
| Frontend build | Not run; this maintainer analysis is outside served documentation. |
| Theme audit | Not run; no visual styling changed. |
| Browser verification | Not run. UI findings are source inspection. |
| Live integration and persistence | Not run. Eric's current status, Task and Gmail contents were not read or changed. |

For implementation, report evidence separately: API unit/HTTP contracts;
governed persistence/rollback/catalog binding; frontend typecheck; build;
theme audit; browser fixtures; and live Gmail/hosted integration. The API
requires strict MkDocs, migrations through `migrate-crm`, and its real local
agent pre-push gate. A local fixture, successful build or previous Google
Contacts consent cannot prove live Gmail capture or unattended worker authority.
