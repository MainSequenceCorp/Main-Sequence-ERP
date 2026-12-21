---
name: build-erp-forms
description: Build or review ERP create, edit, quick-add, import, inline and embedded connector forms. Use when adding a form field, record picker, or display-name contract for a selectable record.
---

# Build ERP forms

## Repository scope

Follow [the frontend boundary](../develop-erp-frontend/SKILL.md). Implement only forms owned by Main-Sequence-ERP. Use linked GitHub issues for connector form or API changes. Read-only inspection of connector and API code is allowed. Validate integration through authorized APIs or published contracts.

## Field help and examples

- Use the shared `ReadOnlyField` for saved facts and statuses. Put the short
  status in the value and explain its meaning in `help`. Keep configuration
  actions separate from the record's status. Avoid disabled inputs for saved
  facts. Preserve the shared full-contrast bold label (700) above a regular
  value (400), including at phone widths.
- Use `erp-control-surface` for solid actions and visible links. Check keyboard
  focus, both themes, normal text contrast of at least 4.5:1 and editable
  edges of at least 3:1. Follow the [connector ownership and release checks](../../../../../../engineering/architecture/connector-form-controls.md)
  for embedded forms.

- Use `FormField` from `src/erp/FormField.tsx` for each labelled control in a
  form. Supply concise `help` that tells the user what to enter, choose, or
  expect. Request this pattern through the owning issue for independently built connector forms. Keep
  required markers, validation errors and instructions needed before entry
  visible.
- Place the **ⓘ** beside the label and open a compact, anchored help bubble on
  mouse hover, keyboard focus, or touch tap. Keep the bubble visible while the
  pointer is over it, and dismiss it with Escape. Use the shared control's
  non-submit button, accessible name, and description wiring. Keep the bubble
  within the viewport and leave the input and neighboring controls fully
  visible and usable. On narrow forms, use a dedicated help row when the
  bubble cannot fit beside the label.
- Give editable text, number and other free-entry controls a realistic,
  format-correct placeholder such as `e.g. Northstar Austria`. Keep placeholders
  out of initial values, defaults, validation and submission. Dates, files
  and fixed choices use their native or SDK affordances.
- Use the public SDK controls and pickers. Follow local usage of
  [Command Center controls](../../../../command-center/controls/compose-command-center-controls/SKILL.md)
  and [resource pickers](../../../../command-center/views/build-resource-picker/SKILL.md).
  Preserve native validation, controlled state, permissions and existing
  request contracts.

## Names for linked records

- Require every user-facing model selectable in a form to expose a canonical, human-readable
  `display_name` in its read projection, like the string representation of a
  Django model. If missing, request a derived label from the API owner using an issue. Reuse an existing equivalent
  display attribute when adapting an older contract. Keep the display name
  read-only and derived from the record's source fields.
- Call the field **Business entity**, **Operating company**, or the relevant
  business term. Use a searchable record picker. Show `display_name` as the
  option and selected label, with a meaningful subtitle when names need
  disambiguation. Keep the record ID as the picker value and submitted foreign
  key. Never show a UID, UUID, shortened ID, or a raw field key such as
  `organization_uid` as a label or fallback. This includes labels that prepend
  a record type to an identifier. Show a useful empty state when no records are
  available to choose.
- Preserve the selected label across search and pagination. Use the authorized
  read projection already supplied with the record or resolve the selection
  through its existing permission-scoped read endpoint. Use a neutral state
  such as **Loading business entity** or **Business entity unavailable** when
  the name cannot be read. Preserve the stored relationship until the user
  changes it.

## Verify

Exercise a real form on desktop and touch-sized screens. Hover, focus, tap and
dismiss help. Check that the open bubble leaves every nearby control visible
and usable, including on narrow forms. Confirm that opening help leaves the
form unsubmitted and that an example remains a placeholder. Verify labels and
validation on create and edit. For linked fields, check the option label, the
saved selection outside the visible results, and the unavailable record state.
Check the picker with current local data as well as controlled fixtures. Submit
the selected record through a scoped fixture and verify the saved foreign key.
Use isolated local data for browser write tests where possible. When a test
creates records in a shared local database, mark them as test fixtures and
check that cleanup removed them from active pickers.
