# Start here — coding-assistant handoff

## The assignment

Implement Main Sequence CRM from this specification. Deliver the Atomic-inspired tracking workflows on **FastAPI + Main Sequence MetaTables**, with a **Vite React/TypeScript frontend using Command Center's actual skills and public components**. Existing authentication/user infrastructure stays in place.

This is a plan/specification/skill pack. It is not an implemented CRM application, a database migration already run, or proof of live platform compatibility. Read the explicit integration gates rather than filling them with guessed SDK functions.

## Read in this order

1. [Scope and decisions](specs/00_decisions_and_scope.md), [architecture](specs/01_architecture.md), and [integration gaps](specs/10_gaps_and_risks.md).
2. [Pinned source map](SOURCE_MAP.md) and `sources.lock.json`. Inspect the actual pinned source before porting behavior.
3. [MetaTables/integrity](specs/02_metatables_and_integrity.md), [data dictionary](specs/03_data_model.md), [API behavior](specs/04_backend_api.md), and [route catalogue](contracts/API_CATALOGUE.md).
4. [Import/export](specs/05_import_export.md), [frontend specification](specs/06_frontend.md), [implementation tickets](specs/07_implementation_plan.md), and [acceptance tests](specs/08_test_acceptance.md).
5. The relevant project skill under `.agents/skills/mainsequence_crm_development/`, then its installed SDK-owned skills. [Tau](specs/09_tau_optional.md) is optional after the CRM works.

The combined [FULL_SPECIFICATION.md](FULL_SPECIFICATION.md) is a reading convenience. Modular specifications and machine-readable contracts are the change-authoring sources; regenerate the combined document after edits.

## Install the handoff into an existing repository

Copy this folder to `engineering/crm-handoff/`. Keep it out of the served `/docs/` end-user help tree. From the repository root, install the compatible Command Center package and its packaged skills using the existing project dependency workflow; then run:

```bash
npx command-center-sdk skills install --path .
python engineering/crm-handoff/scripts/install_skills.py --repository .
python engineering/crm-handoff/scripts/install_skills.py --repository . --apply
```

The first Python command previews the copy. The second copies only CRM-owned skill files and refuses conflicting existing edits. It does not modify AGENTS.md or SDK skill namespaces. Deliberately merge [AGENTS_INSERT.md](AGENTS_INSERT.md) into the existing root instructions, retaining their markers. Do not replace the existing root file.

Main Sequence's backend skills should already arrive through the platform's supported project-scaffold workflow; verify their actual paths. Use Tau's skills sync only in the optional Tau lane. Do not require an authenticated MCP skill-sync operation merely to install the packaged frontend skills.

## First execution milestone

Start CRM-001, CRM-002 and CRM-003. Verify source/package pins and actual SDK contracts, then test a disposable-provider governed multi-table statement, rollback and fresh-process catalog binding. Resolve existing policy/directory adapters without new authentication infrastructure. Keep exact failure evidence for any unsupported platform capability.

Next deliver a working contacts/companies vertical slice, not a static UI mock or a giant untested scaffold. Continue through all non-optional tickets. Do not use a different persistence backend just to make the first demo pass.

## Validation commands

The pack checks can run independently of platform credentials. With the user's normal uv environment, install the small validation dependencies or use uv's isolated dependency option:

```bash
uv run --with 'jsonschema[format]>=4.23,<5' --with 'referencing>=0.35,<1' --with 'PyYAML>=6,<7' \
  python engineering/crm-handoff/scripts/validate_pack.py

uv run python -m unittest discover \
  -s engineering/crm-handoff/examples -p 'test_*.py' -v
```

The pinned-source verifier requires existing authenticated checkouts containing the pinned objects. It performs read-only Git commands and does not manage credentials or change branches:

```bash
python engineering/crm-handoff/scripts/verify_sources.py \
  --atomic /path/to/atomic-crm \
  --tau /path/to/ms-tau-sdk \
  --mainsequence /path/to/mainsequence-sdk \
  --command-center /path/to/command-center-sdk \
  --output engineering/crm-handoff/verification/source-checkout-results.json
```

Use the **nested package root** for canonical contract checks:

```bash
uv run --with 'jsonschema[format]>=4.23,<5' --with 'referencing>=0.35,<1' \
  python engineering/crm-handoff/scripts/validate_sdk_contracts.py \
  --sdk /path/to/command-center-sdk/command-center-sdk \
  --output engineering/crm-handoff/verification/sdk-contract-results.json
```

These commands do not deploy the app. Follow the actual platform/SDK release workflow only for an authorized implementation deployment.

## Copy-paste implementation prompt

> Read `engineering/crm-handoff/START_HERE.md`, its source lock and relevant project skills. Build Main Sequence CRM using FastAPI, governed MetaTables and the Command Center Vite/React frontend. Use existing platform identity and permissions; do not implement another login/user system. Port the specified Atomic workflows, not its Supabase or React Admin architecture. Begin with the source pin, atomic-command and runtime-binding proof tickets, then deliver the first contacts/companies vertical slice. Follow the machine-readable schemas, API catalogue, migration rules and acceptance tests. Do not alter unrelated SDK code or SDK-owned skills. Record actual commands, results and blockers; never label mocked or unexecuted behavior as live verification. Continue through the non-optional ticket dependencies without inventing platform APIs. Keep Tau optional and separate.
