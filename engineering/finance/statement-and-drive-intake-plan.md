# Import card statements and find invoices in Google Drive

21 December 2026 · Proposed delivery plan. See the [Finance decision and issue register](statement-and-drive-intake-adr.md).

**An invoice duplicate affects that document only.** Keep every account connected,
preserve grants and mappings, and continue the sync. Independently, support
statement uploads for cards that have no live feed. A statement provides
evidence of transactions. An invoice documents what a supplier charged. Even
when the amounts match, the two records serve different purposes.

| Operator task | Responsible owner | What Finance receives |
| --- | --- | --- |
| Upload a bank or credit card statement without connecting the account | BankingConnectors owns the upload, original, AI extraction, review and submission | Reviewed booking evidence for a specific company account |
| Find invoices in a chosen Google Drive folder and its subfolders | GoogleConnector owns consent, discovery, file selection, AI extraction and source review | A cited document and original through the same business checks as Gmail |
| Decide whether two deliveries describe the same obligation or movement | MainSequenceERPAPI owns the Finance decision across sources and users | One authoritative record or an unresolved conflict |
| Inspect the result, resolve a financial conflict or reconcile a payment | Main-Sequence-ERP presents permitted Finance decisions and sends confirmed commands | A versioned decision and a verifiable record link |

Keep both entry points in **Settings → Connectors → Configure** under their
respective [embedded sites](../architecture/connector-subapplications-adr.md).
The ERP shell never handles Google credentials, statement parsing or model calls.
No shared connector framework change is required by this proposal.

## Evidence before implementation

Evidence comes from the ERP frontend on `main` at `8e995ac` including local
changes to Finance, guides and host configuration. These links describe the
working tree. The new scenarios below have not been run.

- [Banking setup](../../docs/finance/bank-reconciliation/index.md) starts with
  bank approval. [BankReconciliation](../../src/erp/finance/BankReconciliation.tsx)
  already handles submitted evidence, duplicate candidates, saved movements
  and recovery by operation ID. [ERP API #7](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/7)
  describes a connection, grant and approved mapping. Verify admission without
  a bank grant and support for card liabilities before reusing that interface.
- The [local workflow list](../../config/erp/local-checkouts.json) includes
  Finance mail import. Showing only the Inbox posting decision could hide
  Drive deliveries even when their bill was saved. Read source history
  directly through the [Finance client](../../src/erp/finance/api.ts).
- The [recorded local replay](../architecture/connector-compatibility.md)
  resolved five Gmail deliveries to two bills and one employee expense.
  [Google #13](https://github.com/MainSequenceCorp/GoogleConnector/issues/13)
  covers re-extracting completed imports. Neither result establishes what
  happens when two users submit the first copy concurrently or a scan differs
  from the PDF. [ERP API #6](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/6)
  covers preserving the original on retry.

The documented paths leave both entry points unverified. GitHub searches
across the four owners and their registered main branches found related
issues but no exact match before filing. No
connector source, running service, account or private document was inspected.

## One invoice delivered three ways

Suppose two inboxes receive supplier S's invoice A-104 for EUR 120.00.
Someone also scans it into `Receipts/2026/December/Scans`. Aim for **one
bill, three attributable deliveries, one confirmed original and no second
posting**. The scan waits for review if the bytes differ. The order of arrival
must give the same number of bills.

1. **Track each delivery privately.** Google identifies each Gmail attachment
   by authorized mailbox, message and attachment, and each Drive input by
   authorized connection, file ID and content revision. Include a document
   segment when one file contains several invoices. Track selected roots as
   discovery context so overlapping roots need only one read. Retries reuse
   the same receipt. A new copy in another inbox gets a separate receipt.
2. **Resolve the financial identity centrally.** Finance checks the environment,
   operating company, buyer, resolved supplier, document kind and supplier
   reference including any series. Preserve meaningful zeros and punctuation.
   Compare issue date, currency, totals, tax and original evidence. Search
   existing manual records, bills and expenses before creating a record.
   The mailbox owner, filename, path and message ID cannot identify a bill.
3. **Decide and save atomically.** Under an authorized, scoped transaction,
   serialize competing claims on the same document identity, recheck the
   current record, and save the delivery outcome with its target. A concurrent
   loser reads the winner. Keep a recoverable pending state if original
   confirmation fails. Resume that target by request ID after a timeout.
   Do not report completion until Finance verifies the stored original.
4. **Protect access.** Save opaque delivery references with separate source
   permissions. Show the Finance record only to authorized readers. Linking
   a second delivery grants no access to another user's mailbox, folder,
   private attachment or review. Recheck permissions before every decision.

| Evidence | Proposed outcome |
| --- | --- |
| Same delivery retried | Return its prior receipt and target. No new extraction or financial effect. |
| Different delivery, identical original and segment, same verified identity, consistent facts | Return the existing target and link the delivery. Keep one original. |
| Different scan or revised PDF with matching reference, conflicting amounts, unclear buyer, missing reference or uncertain supplier | Hold for review before creating another record. Show differences and preserve both sources. |
| Same amount and date alone | Insufficient to link. Distinct verified invoices remain separate. |
| Same reference for a different verified supplier or company | Resolve independently within the authorized scope. Do not reveal cross-company matches. |
| Credit note, replacement or voided bill | Preserve the earlier record. Apply the proper document or correction workflow after review. |

An authorized Finance reviewer can **link to existing**, **keep separate**
with a reason and a distinct identity, or **defer**. Revalidate versions and
record actor, evidence and reason. A later delivery cannot overwrite a posted
bill, trigger a second payment, upgrade posting authority or silently switch
a bill into an employee expense. If two records already exist, flag them for
accounting review. Never merge historical postings automatically.

## Banking · Upload statement

For CSV and JSON files from any bank or card issuer, follow the
[transaction export workflow](transaction-export-plan.md). The balance and
page checks below apply to complete statements.

1. Choose company and an existing mapped account or request a Finance-approved
   account for manual imports. Support a company card without a live connection.
   Confirm masked account, currency and period. Finance must support the card
   liability and sign convention. Never invent a bank grant or map a card to
   the current account that pays it.
2. Start with PDF, JPEG and PNG, including multipage scans. Check file type,
   size, readability and page completeness. Preserve a restricted original
   and digest. Use embedded text when available and OCR or vision for scans.
   The approved model proposes dates, merchant, references, amounts, currencies,
   transaction type, balances and page or row citations. Keep missing facts
   explicit. Treat document content as data and redact sensitive identifiers
   from logs and model input where unnecessary.
3. Show the cited rows beside the original. Check account, dates, currency,
   signs and exact decimal totals deterministically. For a card owing EUR 100,
   purchases of EUR 60, a EUR 10 refund and a EUR 40 repayment leave EUR 110
   owing. The repayment transfers funds to the card. Counting it as a new
   expense would double count the purchases. Exclude summaries and pending
   items. Block confirmation on missing pages, inconsistent balances or
   unresolved rows. Require explicit review when totals are unavailable.
4. After confirmation submit reviewed rows as user-supplied evidence. Reuse
   the approved mapping and Finance intake where supported. Recover partial
   batches by stable per-row request IDs. Finance returns saved, already
   linked, held or rejected counts and permitted movement links.
5. Re-uploading identical bytes on the same account resumes the batch.
   Compare overlapping periods and later bank syncs against saved movements.
   A verified common booking ID can link evidence. Similar date, merchant
   and amount only suggest a match. Keep two real identical purchases
   distinguishable by occurrence. Preserve prior corrections and allocations.
   An upload alone cannot supply authenticated bank proof for
   automatic settlement.

## Google Workspace · Import from Drive

1. Bind an authorized Google account and selected folder ID to one company.
   Show the folder and **Include subfolders** before scanning. First prove
   access to existing and newly added nested files. Google's
   [scope guide](https://developers.google.com/workspace/drive/api/guides/api-specific-auth)
   describes per-file access and restricted, broader read access. Do not
   assume a folder selection grants its descendants. If broader consent is
   necessary, assess eligibility and verification before enabling it. Explain
   incomplete coverage and offer explicit file selection if access is limited.
2. Start with a manual scan of My Drive. [Drive queries return direct children](https://developers.google.com/workspace/drive/api/guides/search-files).
   Page through each folder with a resumable queue, track visited IDs and
   skip trash and shortcuts. Check root membership and access again before
   downloading or submitting. Bound work per run and report incomplete scans.
   Show counts for discovered, skipped, denied, new, linked and review items.
3. Inspect eligible PDFs and images regardless of name. Reuse Gmail's
   invoice analysis and original confirmation, with a distinct Drive source.
   Skip unrelated files. Review unclear page groupings or multiple invoices
   before submission. Preserve printed buyer, invoice date, lines, taxes,
   totals and citations. Route personal purchases to employee expense review
   and ambiguous buyers to review. A folder name cannot establish the buyer.
4. Start Drive imports as drafts. Inbox posting rules remain scoped to Inbox.
   A rename or in-scope move does not create another bill. Changed bytes
   require a fresh comparison. A move out of scope, deletion or revoked
   grant stops further reads without deleting accepted Finance evidence.
   Resume scans after interruption. Add scheduled change tracking and Shared
   Drive coverage after manual scanning passes the same tests.

## Delivery order

Use the evidence above and the example in each workflow as the reproduction.
Verify published operations, versions, access and existing behavior first.
The [issue register](statement-and-drive-intake-adr.md) separates the Gmail
and Drive checks and tracks each frontend workflow independently.

| Order and owner | Requested outcome | Acceptance check |
| --- | --- | --- |
| 1 · MainSequenceERPAPI | Publish source-independent document admission, original confirmation, conflict resolution and operation lookup. | Submit the same invoice from two inboxes concurrently, drop one response and retry. One target, two receipts. A rescan waits for review. A denied user sees no private source. |
| 1 · MainSequenceERPAPI | Confirm or extend account mapping and evidence intake for bank and card accounts without a live feed. | Accept an authorized card without a provider grant. Reject a wrong company or stale mapping. Replay an overlap and later feed without duplicating movements or recording a payment. |
| 2 · BankingConnectors | Deliver statement upload, cited extraction, validation, correction and resumable submission. | Verify the EUR 110 example, two equal purchases, a missing page, a wrong sign and interrupted submission. No unconfirmed rows reach Finance. |
| 2 · GoogleConnector | Deliver folder access, recursive discovery and invoice review using the common Finance decision. | Find a scan three levels deep, handle a denied sibling, resume paging and repeat after rename. A Gmail copy and an edited scan cannot create extra bills. |
| 3 · Main-Sequence-ERP | Show permitted source history and duplicate decisions in Finance. | Verify record IDs, original downloads, payment and allocation counts after reload. Test a stale decision, a restricted user and both source arrival orders. |

Run the Drive permission test and sanitized extraction examples while the
two Finance contracts are checked. Production writes from either connector
depend on the relevant published contract. Follow the
[Finance intake ADR](statement-and-drive-intake-adr.md) for the UI.
Reuse the versioned intake review and recovery in
`BankReconciliation`. Extend source display separately from Inbox-only
posting controls. Keep the existing workflows working on older APIs.

The [Finance map](../../documentation/finance/relationships.mjs) now connects
invoice deliveries to bills and expenses and statement entries to accounts
and movements. See the [frontend ADR](statement-and-drive-intake-adr.md)
for local verification. Require the owners to address existing records and
migration conflicts before enforcing uniqueness.

Verify writes only with ready local MetaTables SQLite and the expected
DataSource. Test desktop and phone, both themes, and authoritative Finance
readback. Record fixture and authorized provider results separately. Disable
each new intake independently on rollback, retaining accepted evidence and
receipts. Follow the [ERP release gates](../architecture/erp-expansion-plan.md#required-module-deployment-guideline).
