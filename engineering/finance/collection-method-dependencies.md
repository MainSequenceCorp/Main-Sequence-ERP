# Collection method on customer invoices and vendor bills

[ERP frontend #12](https://github.com/MainSequenceCorp/Main-Sequence-ERP/issues/12)
tracks the [invoice presentation decision](imported-bill-reconciliation-adr.md)
and the read-only verification of the full import.

| Owner | Required behavior | Verification |
| --- | --- | --- |
| [Finance API #24](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/24) | The invoice list and detail must return the same optional `collection_method`. | Verify the method, its evidence and safe updates to an existing bill. |
| [GoogleConnector #12](https://github.com/MainSequenceCorp/GoogleConnector/issues/12) | The mail import must deliver an explicit instruction for the correct bill. | Verify new imports and the handoff to Finance for a bill already on file. |
| [GoogleConnector #13](https://github.com/MainSequenceCorp/GoogleConnector/issues/13) | Operators can request fresh extraction on completed imports. | Distinguish extraction from availability checks and unchanged receipts. Verify one result per distinct document without new Finance records. |

An automatic charge describes how the supplier expects to collect payment.
The rules for [posting](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/13)
and [recurring payment evidence](https://github.com/MainSequenceCorp/GoogleConnector/issues/10)
stay independent. A collection instruction alone cannot authorize either action.

## Before the local update on 15 December 2026

The read-only browser check on local SQLite found the same values on the
list, detail and reload at phone and desktop widths. The imported draft
and the posted bill both showed **Not recorded** and **Payment unconfirmed**.
The draft’s PDF matched the digest returned by Finance and explicitly
described future automatic collection. This establishes the missing method
on the draft. It does not establish a method for the posted bill. The
second read after the isolated tests returned the same digest for the
draft’s identity, documents, financial terms, postings and allocations.

## Package release and receiver compatibility

[Mail contract 0.1.7](https://github.com/MainSequenceCorp/MainSequenceERPAPI/releases/tag/erp-mail-contracts-v0.1.7)
adds a cited collection instruction to incoming vendor bills. It keeps
wire version 1. A version 1 receiver may still reject the new field.
Use the previous message shape until the receiving Finance API confirms
support. The package release did not change the running local receiver.
The [GoogleConnector verification](https://github.com/MainSequenceCorp/GoogleConnector/issues/12#issuecomment-7731909456)
confirmed 0.1.7 is pinned locally. The connector keeps the instruction out
of the payload until the receiver rollout and signed-in checks succeed.

The [receiver specification](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/24#issuecomment-7731685750)
distinguishes a new import from a completed one. The importer can cite a
method on a new vendor bill. For an existing bill, a signed-in Finance user
with read and write access must review the method found in the saved file.
The connector cannot perform that action as the user.

## Live local verification on 15 December 2026

The upgraded Finance API exposed all five vendor methods and the versioned
review action. Both signed-in reads showed the existing draft with no
decision. In the ERP, **Check collection method** proposed **Automatic
charge** from the saved PDF. After confirmation, the list, detail and
reload showed **Draft**, **Automatic charge** and **Payment unconfirmed**
at phone and desktop widths. The method had version 1 and source
`original`. Its evidence hash matched the downloaded PDF. The pre-update
digest still matched the bill, document, lines, balances, postings and
allocations. No duplicate was created.

Google Workspace connected with the existing supplier Inbox enabled.
The local connector uses mail contract 0.1.7. No new Gmail scan ran.
The branch lookup returned `cloud_tenancy_required` and the model catalog
could not load. Verify a new mail delivery separately once the environment
is available.

## November originals and fresh extraction

On 20 December 2026 the local host on `main` at `8e995ac` with working-tree
changes could resolve its environment and load the saved Sol 6.2 profile.
The [November Inbox replay](../architecture/connector-compatibility.md#verify-the-november-handoff)
read 423 messages in 36 pages. Five deliveries matched three originals.
Each returned the existing receipt. All 36 model calls were availability
checks. No delivery was deferred and the review queue was empty.

Three separate direct calls using the approved credential extracted cited
facts from the text of the three verified PDFs. We compared the recorded
requests and results with Finance without supplying its saved answers.
Both vendor bills specified automatic collection. Only the draft had a
method recorded. The posted bill returned a ready `automatic_charge`
proposal from Finance's own preview. The third document named the person
linked to the existing employee expense. The three originals, financial
terms, postings, allocations, payments and mailbox checkpoint were unchanged.

The [completed-import decision](imported-bill-reconciliation-adr.md#21-december-2026--compare-a-fresh-extraction-with-a-completed-import)
separates this comparison from a confirmed correction. Fresh extraction
inside the import workflow is blocked by [MainSequenceCorp/GoogleConnector#13](https://github.com/MainSequenceCorp/GoogleConnector/issues/13).
The independent calls did not exercise that action.

## Posted bill verification on 21 December 2026

On the verified local SQLite source, Finance read the saved PDF and
proposed `automatic_charge` again. The operator authorized saving the
method only. The versioned backfill returned `recorded` with method
version 1 and source `original`. Its evidence digest matched the PDF
download and the original Gmail receipt. The posted bill stayed at version 3.

The [live browser check](../../tests/erp/finance/browser/invoice-status.live.mjs)
verified **Posted**, **Automatic charge** and **Payment unconfirmed** on
the list, detail and reload at 375 and 1430 pixels. The comparison digest
was unchanged. The two bills, employee expense, journal entries and open
balance remained intact. The saved debit still had a manual proposal.
No payment or allocation was recorded. This check covered the Finance
correction independently of the proposed extraction action.

## Acceptance after rollout

1. Confirm the running receiver accepts the versioned mail contract and
   the importer has adopted that release. A package release alone leaves
   running services unchanged.
2. Use the [read-only browser check](README.md) to record the digest of
   the existing bill. Keep record identifiers and hashes out of issue reports.
3. For a previously imported bill, preview the missing method in Finance
   using `PUT /api/finance/v1/invoices/{uid}/collection-method/` with
   `action=backfill`, `execute=false`, a fresh request UID, the company UID
   and current invoice and method versions. Leave the method out of the
   request. Only an authorized user can confirm a ready proposal. Verify
   `automatic_charge` on both `GET /api/finance/v1/invoices/` and
   `GET /api/finance/v1/invoices/{uid}/` with the same bill and PDF.
4. Repeat the browser check with the original digest. Preserve the initial
   **Draft** or **Posted** status. For these two bills, expect **Automatic
   charge** and **Payment unconfirmed** on the row, the summary and after
   a reload. A second delivery must preserve the same
   result. An operator correction must survive a replay.
5. Check another bill without explicit terms. It must remain importable
   with **Not recorded**. Customer invoices use the same presentation when
   Finance has a method on file. The mail import handles vendor bills.
