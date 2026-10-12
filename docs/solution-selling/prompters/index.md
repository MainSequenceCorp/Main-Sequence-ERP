---
title: Prompters
description: Prepare reviewable text drafts from reusable templates and explicitly selected CRM context.
audience: end-user
pageType: feature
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

### Start with a Jinja example

The empty **Template** field shows a complete Jinja example. Select **Use example template** to copy it into the field, then adapt the wording before saving. The example remains a placeholder until you type or select that action.

`{{ ... }}` inserts a supplied value: `{{ contact.first_name }}` for the greeting, `{{ company.name }}` for the Company, and `{{ sender.display_name }}` for your signed-in platform name. `{% if profile %}` and `{% endif %}` surround text that appears only when you select a prospecting profile.

When rendering this example, select a Contact and Company and enter `topic=deployment delays` under **Additional inputs**. That supplies the value for `{{ inputs.topic }}`. The profile section describes a possible issue to investigate, rather than assuming a confirmed buyer pain.

## Understand what you see

The template is reusable, while the draft uses the records selected for this one rendering. A Company is never guessed from a Contact's present or historical affiliations. If required information is missing, rendering reports an error rather than quietly filling a blank. The draft is not automatically saved or sent.

## If something goes wrong

If rendering fails, check that both Contact and Company are selected, and provide any input values the template requires. Correct the template or context and render again. If the list fails to load, select **Refresh**.
