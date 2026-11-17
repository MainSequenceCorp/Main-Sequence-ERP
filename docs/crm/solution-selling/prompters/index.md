---
title: Prompters
description: Prepare reviewable text drafts from reusable templates and explicitly selected CRM context.
audience: end-user
pageType: feature
slug: /solution-selling/prompters/
---

# Prompters

## Open this page

Select **Solution Selling → Prompters** when the optional section is available. You need the relevant CRM access to create or edit a template.

## What you can do

Keep a reusable introduction, follow-up, discovery guide, or other text template. Select the Contact and Company for one use, add optional related records and input values, and render a draft. Rendering does not send a message, create an Interaction, or change the template.

## Common tasks

Select **New prompter**, enter a name, kind, and template, then select **Create prompter**. Open it and choose **Render draft**. Select the Contact and the Company relevant to this outreach; add optional Lead, profile, Deal, or opportunity assessment if the template uses them. Enter any additional values as one `key=value` pair per line and select **Render draft**. Review and edit the resulting text before using it elsewhere.

While creating a prompter, the button says **Creating prompter…** and a status message asks you to keep the page open. The form prevents another submission while it waits for confirmation. A longer wait shows that the request has already been submitted; the record opens when creation is confirmed.

The new record opens from the confirmed creation response. Opening it again after leaving the page loads its current saved state.

To edit an existing prompter, click its row in the list, then select **Edit prompter** in the detail header. Update the name, kind, description, subject/body templates or character limits and select **Save changes**. **Cancel** returns to the overview without saving. Editing requires CRM edit access.

### Subjects and character limits

Use **Body template** for the main text. Add a **Subject template** when the draft
needs a subject, such as an email. Both templates use the selected Contact,
Company and additional inputs. Leave the subject template blank for a draft
without a subject. Existing templates continue to work without these settings.

Set **Body character limit** and **Subject character limit** independently.
Each optional limit is a whole number from 1 to 32,768; leave it blank for no
business limit. Kind is an open label and does not choose a limit. Clearing a
saved subject removes it; clearing a limit removes that business limit.

Limits apply after the names and other selected values have been inserted.
The preview shows **Draft subject** when present, **Draft body**, separate counts
and remaining characters. Spaces and line breaks count. Counts use Unicode code
points: an emoji can count differently from its encoded length, and a combined
symbol can contain multiple code points. Both parts retain a technical maximum
of 32,768 characters even without a business limit.

An overlong draft remains visible in full, with a message showing how many
characters to remove. Edit either part and select **Validate edited draft** to
check your text against the current saved limits. Until that check succeeds, an
edited draft is marked as needing validation. Validation does not replace your
edits, save the draft, or send a message. A failed check keeps your edits so you
can retry when available.

### Delete selected prompters

Select the checkboxes beside the templates to remove, then choose **Delete prompters** from the bulk action picker. Review the selected count, type **DELETE**, and confirm. The list refreshes and clears the selection after success. Selecting the page checkbox selects that page only.

Deletion requires CRM archive access. It removes the selected templates from the active list and prevents future rendering; audit history is retained. If a selected template changed or is no longer available, the whole batch is blocked. Refresh, review the current records, and select again. After a connection error, refresh to check whether the templates were removed before attempting another deletion.

### Start with a Jinja example

The empty **Body template** field shows a complete Jinja example. Select **Use example template** to copy it into the field, then adapt the wording before saving. The example remains a placeholder until you type or select that action.

`{{ ... }}` inserts a supplied value: `{{ contact.first_name }}` for the greeting, `{{ company.name }}` for the Company, and `{{ sender.display_name }}` for your signed-in platform name. `{% if profile %}` and `{% endif %}` surround text that appears only when you select a prospecting profile.

When rendering this example, select a Contact and Company and enter `topic=deployment delays` under **Additional inputs**. That supplies the value for `{{ inputs.topic }}`. The profile section describes a possible issue to investigate, rather than assuming a confirmed buyer pain.

## Understand what you see

The template is reusable, while the draft uses the records selected for this one rendering. A Company is never guessed from a Contact's present or historical affiliations. If required information is missing, rendering reports an error rather than quietly filling a blank. The draft is not automatically saved or sent.

## If something goes wrong

If rendering fails, check that both Contact and Company are selected, and provide any input values the template requires. Correct the template or context and render again. If the list fails to load, select **Refresh**.
