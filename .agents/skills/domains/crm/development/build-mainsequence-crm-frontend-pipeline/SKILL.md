---
name: build-mainsequence-crm-frontend-pipeline
description: "Build the application-owned deal board and contact merge review inside Command Center pages. Use for drag/keyboard moves, board concurrency, decimal amounts or merge previews; never reimplement Atomic multi-request writes."
---

# CRM pipeline and merge UI

## Repository scope

Follow [the frontend boundary](../../../erp/development/develop-erp-frontend/SKILL.md). Verify the assigned root and origin. Read-only inspection of other repositories is allowed. Keep changes and execution in Main-Sequence-ERP. Use released packages, published contracts and authorized APIs for integration. Request external changes through linked GitHub issues. Keep dependent work blocked until verified here and close only local issues.

## Local references

Read `engineering/crm/README.md`, `docs/crm/deals/index.md`,
  `docs/crm/contacts/index.md`, and board/merge controllers in `src/erp/crm/Pages.tsx`.

Use the installed SDK guidance below. Leave SDK-owned files unchanged.

- `.agents/skills/command-center/layout/compose-command-center-page/SKILL.md`
- `.agents/skills/command-center/views/build-resource-detail/SKILL.md`
- `.agents/skills/command-center/views/build-resource-picker/SKILL.md`
- `.agents/skills/command-center/theme/theme-command-center-app/SKILL.md`

Installed package versions, public contracts and version-matched skills govern
SDK behavior. Missing installed guidance is an installation/compatibility
issue; do not substitute obsolete source snapshots or guessed APIs.

## Workflow

1. Inspect the local board/merge client and the published server commands. Preserve one governed server command instead of per-card/per-contact HTTP updates or capped page reads.
2. Build the board as a specialized domain surface inside the SDK page. Load stages, counts, board versions and paged cards; show loaded/total and explicit load-more. Group amounts by currency.
3. Submit move intent with expected deal/board versions and a real before-card UID or explicit global end. Do not infer unseen index positions from a filtered/partial page.
4. Keep an optimistic rollback snapshot; on conflict restore/refetch and explain. Provide a keyboard/touch Move dialog using the same endpoint. Do not make drag or horizontal overflow the only interaction.
5. Build contact merge as choose loser → preview → field decisions → confirm. Show survivor identity, differences, association counts, source warnings and both versions. Never optimistically delete the loser.
6. After an uncertain outcome, read the current server state before retrying; do not replay a move blindly. Invalidate relevant records after success and require a new preview after stale-plan errors. Preserve false and historical timestamps as documented.
7. Test 250+ board cards, filtered same/cross-stage moves, mobile/keyboard access, stale versions and 2,000+ related merge records with observable failure and rollback evidence from authorized interfaces. Request any additional backend verification through the owner issue.

## Required output

SDK-framed board and merge views, safe command controllers, accessible alternatives and concurrency/failure regression tests.

List actual files changed and tests run. Clearly distinguish implementation, local checks, mocked behavior and verified platform behavior. Preserve existing repository instructions and scaffold markers.
