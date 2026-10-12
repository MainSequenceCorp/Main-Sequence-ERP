# CRM handoff workspace

This folder is an implementation specification and skill pack, not a deployed CRM. Start at START_HERE.md. Preserve the pinned source lock and distinguish verified upstream facts from target design and live-integration requirements.

The target is FastAPI + Main Sequence MetaTables + Vite/React/Command Center, with existing platform identity. Do not introduce Supabase, a Django/Frappe business backend, an extra CRM user/auth system or a Node business API. Tau is optional and separate.

Use the project-owned skills in .agents/skills/mainsequence_crm_development and the matching installed SDK skills. Never overwrite SDK-owned skill directories. When integrating into an existing application, merge AGENTS_INSERT.md into its current AGENTS.md while retaining all existing scaffold markers and repository instructions; do not replace that file with this one.

Do not declare the application implemented or production-ready from this handoff's local validation results. Follow the ticket dependencies, implement the required tests and record actual environment evidence. Repository/deployment writes beyond creating the requested implementation must follow the user's authorization.
