# Import bank and card transactions from CSV or JSON in the Banking static site

26 December 2026 · Implementation plan. See the [Finance decision and checks](transaction-export-adr.md)
for local progress and remaining acceptance work.

## Current local scope

Banking accepts a single CSV table with unique headers or one JSON array
of records, including nested fields. Multiple possible collections require
a narrower export. The current limits are 250 records and 3 MiB. The model
selects fields and conventions from masked examples for each file. Banking
applies that mapping to the original rows. The reviewer can correct the
mapping, resolve the direction of charges and classify credits. The site
does not infer an account from the file or verify a statement balance.

The workflow below is the target. Choosing among multiple collections,
interpreting individual free-text entries with AI and verifying a complete
submission across deployed services remain outside the verified scope.

## What the user does

1. Open **Settings → Connectors → Banking → Configure → Upload statement**.
   In the embedded Banking site choose the
   company and approved account or set up a card with no live feed. Show
   the masked destination throughout the review. No bank selection is needed.
2. Select a CSV or JSON file. Explain which masked fields will reach the
   approved model. Ask for consent before sending any samples. Show a
   clear error if the model is unavailable. The user can discard the file.
3. **Extract and preview** should show the proposed record collection, date,
   amount, scale, currency, charge direction, merchant and transaction ID
   alongside example source values. Highlight ambiguous fields and omitted
   sections. Let the reviewer select a different collection, correct fields
   and rerun the preview. Require an explicit mapping confirmation.
4. **Review transactions** shows each proposed booking beside its CSV
   record or JSON path, with reasons for any warnings. Show excluded rows
   and totals by currency separately. Mark a file without balances as a
   transaction export with **Balance not verified**. A date range observed
   in the file cannot establish full statement coverage.
5. **Confirm and submit** names the account, counts and unresolved items.
   Only confirmed, supported bookings go to Finance. Hold ambiguous rows
   for review. Show saved, linked, held and failed results with a way to
   resume. Open **Finance → Bank reconciliation** to check saved movements.
   No booking by itself posts an expense, pays an invoice or settles a bill.

## How the AI adapts to a different file

Use one workflow for all issuers. The model infers the meaning of each
file from its structure and contents. Do not select prompts, parsers or
mapping templates by bank. Keep the reviewed Finance output consistent
across different input layouts. A filename or bank name alone cannot
establish that a file belongs to the selected account.

| Stage | Responsibility |
| --- | --- |
| Read the container | Banking's API bounds file size, decoding, nesting, record count and model input. Retain the encrypted original privately. Inspect quoting, encoding, delimiters, candidate arrays, types and representative rows across the file. Preserve record locations. Reject unreadable or unsafe files. |
| Propose the meaning | An approved model receives a masked schema and representative examples as untrusted data. It first assesses whether the file contains bank transactions. It proposes a typed mapping with cited examples, alternatives, uncertainties and explicit exclusions. No model-generated code, external calls or write authority. |
| Interpret each booking | Apply the confirmed field selections to every record. Use AI for free text, merchant identification, transaction kind and unfamiliar variants. Require source evidence for each financial value. Cover every record once, including exceptions. An unrecognized section prompts fresh interpretation. |
| Verify and correct | Check exact decimal arithmetic, amount scale, direction, date ambiguity, currency, account consistency, row coverage and totals when supplied. Require user clarification for uncertain fields. Correcting a mapping invalidates the previous preview and confirmation. A mismatch blocks submission. |

One CSV might use localized dates, quoted amounts and separate debit and
credit columns. Another might encode direction in a single signed amount.
JSON might use a top-level list or nested collections, with decimal amounts
or integers paired with a precision. The transaction ID or merchant field
can be null. Ask the model to justify the scale and sign with examples.
If the evidence is ambiguous, ask the reviewer. Never assume a fixed divisor.
Keep account and virtual card identifiers distinct. Never map a card using
the filename, counterparty account or virtual card alone.

For example, a synthetic JSON purchase with value `-1250`, precision
`2` and currency `EUR` should preview as `-12.50 EUR` once the scale is
verified. A CSV copy may say `12,50` in a debit column. Cite both sources
and check for overlap. A fee described as included remains part of that
charge. A prior-month card repayment reduces debt. It is not a purchase.
If the file contains unrelated data, explain why it cannot be imported.
If its account evidence conflicts with the destination, stop and let the
user change the account or cancel. An unfamiliar layout alone is no reason
to reject the file.

## Delivery order and ownership

The [Banking implementation](https://github.com/MainSequenceCorp/BankingConnectors/issues/10),
[API implementation](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/28)
and [ERP review](https://github.com/MainSequenceCorp/Main-Sequence-ERP/issues/15)
extend the statement issues below. The local revisions
below identify the code reviewed. They do not establish deployment.

1. **Agree on transaction export evidence first.** [Banking #9](https://github.com/MainSequenceCorp/BankingConnectors/issues/9)
   and [Finance API #27](https://github.com/MainSequenceCorp/MainSequenceERPAPI/issues/27)
   need a published example and acceptance tests for a partial export.
   Banking at `b1c7dab` checks statement pages and both balances in
   `statement_facts.assessment`. Finance API at `f527291` requires page and
   row in `StatementRow` and `StatementReceipt`. Agree on an additive
   capability for source kind, CSV record or JSON path, balance coverage
   and identity. Preserve existing PDF/image clients and full-statement
   checks. Never fabricate a page, period, opening or closing balance.
   Each owner records its contract and any migration in its ADR before coding.
2. **Build the embedded preview in parallel with the API work.** Banking owns
   `web/Configuration.tsx`, `web/StatementUpload.tsx`, the private review
   API, model calls and encrypted evidence. Expose export support explicitly
   in the manifest alongside existing statement review. Use the delegated
   Banking session. Bind the review to the environment, actor, company,
   account, source digest and mapping version. Recheck permissions before
   confirmation and submission. A new file needs fresh interpretation.
   Never cache raw examples across accounts or send the whole file to the
   ERP host. Preview can ship independently of submission.
3. **Prove repeat imports are safe before enabling submission.** Finance owns
   admission and overlap resolution. Resume identical uploads within the
   same scope. Use stable per-occurrence request IDs and look up uncertain
   operations before retrying. Use a verified common booking identity for
   cross-format and feed matches. Without one, compare candidates, preserve
   multiplicity and hold ambiguity for explicit review. Never merge by
   merchant, date and amount alone. A held duplicate must leave later rows,
   accounts, grants and sync schedules intact.
4. **Verify the ERP handoff.** [ERP #14](https://github.com/MainSequenceCorp/Main-Sequence-ERP/issues/14)
   owns the host launch and authorized receipt display. At ERP `3c69257`,
   `src/erp/finance/intake.ts` and `IntakeReviews.tsx` expect page and row.
   After the published contract is available, show the correct locator and
   coverage status. Update the Finance guide and relationship map for any
   change in evidence meaning. Keep upload and model interaction inside
   the [embedded connector](../architecture/connector-subapplications-adr.md).

## Acceptance through the static site

Use synthetic files with a ready local SQLite runtime and verified DataSource.
Start from the ERP catalog and exercise the real embedded upload on desktop
and phone. A standalone file conversion does not satisfy this test.

- Drop synthetic CSV and JSON variants in both orders. Change delimiter,
  language, header order, nesting, scale and sign convention. Demonstrate a
  model-proposed mapping and a user correction. Reject an unrelated JSON,
  malformed CSV, model instructions inside a field and mixed-account data
  that cannot be separated safely. No unapproved writes.
- Repeat with an unseen issuer and an export with all bank branding removed.
  Verify that both work without adding a bank profile, prompt or code path.
  Include two different layouts from one issuer and equivalent layouts from
  different issuers. Confirm that record interpretation follows the data.
- Verify two genuine equal purchases survive, the other format creates no
  extra movements after review, a repayment is separate and a later bank
  feed cannot duplicate spending. A lost reply and a repeated submit must
  return the original result. Read back receipts, payment and allocation
  counts and confirm that the next valid row still imports.
- Test refusal of consent, unavailable model, access loss, stale mapping,
  cancellation and an older Finance API. Keep submission unavailable until
  both sides advertise support. Disabling export intake preserves originals,
  receipts, existing statement review and live connections.
- After local verification, use the authorized CSV and JSON files as two
  acceptance samples in the same site with the approved model. Stop at preview.
  Keep private files, identifiers and model output out of source control,
  issues, screenshots and logs. Record live evidence separately from fixtures.
