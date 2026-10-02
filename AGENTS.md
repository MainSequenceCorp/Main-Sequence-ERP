# Main Sequence CRM frontend

The project-owned implementation handoff is in `engineering/crm-handoff/`. Read `START_HERE.md`, the pinned source lock, the relevant project skill in `engineering/crm-handoff/.agents/skills/mainsequence_crm/`, and the installed Command Center SDK skill before changing CRM behavior. The local `.agents/` folder is managed by the workspace and remains SDK-owned. MetaTables guidance comes from the `metatables` client (`mainsequence-metatable`) skills in `.agents/skills/metatables/`. This repository's Python environment only runs the handoff validators and does not install that client. After upgrading it in the sibling CRM API repository, refresh the skills from that environment: `uv run --project ../mainsequencecrmapi-b825d486-6f2f-42da-a79b-08e53f2fb2d5 metatables copy-metatables-skills --path .`.

## Main Sequence CRM implementation routing

Target: Python FastAPI, Main Sequence MetaTables, Vite React/TypeScript, and the Command Center SDK. Reuse platform-injected identity; do not rebuild login/users/roles or adopt Supabase, Django, Frappe, or a Node business backend. Atomic is the pinned behavioral reference. Tau is optional.

Use the public Command Center package exports and exact pinned contracts. The child has no host-level top bar or application switcher. Render the viewport startup gate until host context, delegated FastAPI transport, readiness, and bootstrap succeed. Keep engineering material outside served `/docs/` pages. Report typecheck, build, theme, browser, and live integration evidence separately.
