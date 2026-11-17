---
title: Data transfer
description: Bring supported data into the CRM and understand each transfer state.
audience: end-user
pageType: feature
slug: /data-transfer/
---

# Data transfer

## Open this page

Select **Data transfer** in the CRM navigation. This destination appears only when you have CRM
import or export access.

## What you can do

Use Data transfer when you have supported CRM information in a CSV or JSON file and need to bring
it into the CRM. A transfer is a durable piece of work: it continues on the CRM service,
so closing the browser page does not make it silently disappear, complete, or cancel.

The transfer list lets you review earlier imports and their state. Select **New import** to stage a
file. Open an existing transfer to see its current progress, counts, and any available recovery
actions.

## Concepts used in an import

| Concept | Meaning |
| --- | --- |
| Source connection | A saved label for the source account or instance the file came from. Reuse it for later imports from the same source, or create a new one when needed. |
| Import profile | The format the CRM should expect. Choose the profile that matches your file, such as **Generic CSV** or a supported JSON export. |
| Entity type | For a generic CSV, the kind of record in the file: company, contact, deal, task, note, or tag. One generic CSV import handles one selected kind at a time. |
| Transfer name | A human-friendly name for the import. If left empty, the file name is used. |
| Stage | Stores the file and prepares the import. Staging does not mean the file has been committed to CRM records. |
| Mapping | Matches columns and references from the source file to CRM information. It is reviewed separately because a column name alone may not explain its meaning. |
| Validation | Checks the staged file and mapping before the import is allowed to commit. |
| Error report | A downloadable list of rows that could not be processed and why. |

## Common tasks

1. Select **New import**.
2. Choose an existing **Source connection**, or select **Create a source connection** and give it a
   recognizable name and source account or instance key.
3. Choose the matching **Profile**. For a generic CSV, also choose the **Entity type**.
4. Optionally give the transfer a clearer name, then select the source file.
5. Read the displayed file-size and row limits. Select **Stage import**.
6. Open the resulting transfer to follow the next required state. If mapping or validation is
   required, complete that step before expecting records to appear in the CRM.

Example: a CSV containing only people can be imported with **Generic CSV** and **contact** as the
entity type. A file that mixes contacts, companies, and deals needs the appropriate supported
format or separate imports; it should not be treated as a one-type CSV.

## Understand what you see

Every transfer has a direction, a state, an update time, and counts. The state tells you what is
happening; a successful upload alone is not a completed import.

| State | Meaning and next step |
| --- | --- |
| Staged | The source file is stored. Complete the required mapping before validation. |
| Needs mapping | The current mapping has blockers. Correct the mapping before it can continue. |
| Validated | The import plan has passed validation and is ready for an authorized commit. |
| Queued | The import is waiting to run. Closing the page does not cancel it. |
| Running | Rows are being processed. The counts show persisted progress, not a browser estimate. |
| Succeeded | The transfer completed successfully. |
| Partial | Some rows were committed and some were not. Download the error report before retrying eligible rows. |
| Failed | The transfer stopped with failures. Rows already committed remain in the CRM. |
| Cancel requested | Cancellation has been requested. A row already being committed may still finish. |

## If something goes wrong

Open the transfer rather than starting a duplicate. Read its state and counts first. For
**Partial** or **Failed**, select **Download error report**, fix the source information it
identifies, and use **Retry eligible rows** only when that action is available. If the file exceeds
the shown limits, split it into smaller files. If **Data transfer** is not in the navigation, the
required CRM access may be missing; ask your administrator about access.
