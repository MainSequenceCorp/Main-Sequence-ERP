# 09 — Tau PR #37 and the optional assistant lane

## What was actually reviewed

PR #37's merged snapshot is `9722b6f98686b09b8d82cc09870b75b5a30f91a6`. The patch changes release workflow/comments, release documentation and the package version/lock to 1.2.8. It is not the implementation of MetaTables. The handoff therefore pins that Tau runtime separately from `mainsequence` 8.1.21, which owns the inspected data and API contracts.

All four SDK skills were read: repository integration, project customization, local development and A2A runtime adapter (T02–T05). The separation they establish matters even when no agent is initially deployed.

## Keep the CRM independent

Contacts, deals, tasks, merge, imports and exports are deterministic application operations. They must work without a model provider, an AgentSession, a Tau process or a conversation transcript. Do not put migration checkpoints in an agent's working tree or ask an LLM to enforce referential integrity.

When an assistant is explicitly added later, create a separate thin runtime using the documented `ms_tau_sdk.create_app` integration. Keep business logic in the shared CRM service layer/API, not in a forked Tau router. The runtime can suggest a follow-up, explain a migration validation report or draft a mapping proposal; the same typed contracts and permissions govern execution.

## Coding skills versus runtime skills

`.agents/skills/mainsequence_crm_development/` in this pack teaches a **coding assistant** how to implement the application. `.agents/skills/ms_tau_sdk/` is SDK-owned coding guidance. `.tau/skills/` is an optional **runtime assistant** skill surface. These directories are not interchangeable.

Synchronize Tau's own skills with its documented CLI in the optional runtime repository. Preserve the project's existing AGENTS.md routing and markers. Do not overwrite SDK-owned files or transplant Atomic's own agent orchestrator as the application's agent runtime.

A runtime CRM skill must state its business task, authorized read tools, typed mutation tools, confirmation boundary and success/error interpretation. It must never embed bearer credentials, lease tokens, a fabricated user identity or a direct database connection. Before destructive or externally consequential mutations, follow the actual user authorization/confirmation requirements; an LLM proposal is not an approved import plan.

## A2A boundaries

The platform owns discovery, authorization, AgentSession/AgentTask lifecycle and caller-session proof validation. Tau owns catalog projection and translation between runtime events and the validated platform protocol. Use the projected canonical A2A tools when necessary; do not reimplement the protocol inside the CRM or infer authorization from rendered tool names.

Caller-session proof is private runtime metadata and must not enter model-visible arguments, logs or persisted CRM records. Local Tau mode is not a fabricated deployed AgentSession. A2A and model access may remain real network dependencies in local development; local does not mean offline.

## Optional acceptance

Add Tau only after the core release is verified. Test that tools call the same authorized services, unsafe writes require appropriate confirmation, cancellation is propagated, errors are safe, and CRM availability is unaffected when the runtime is disabled. This pack does not create an Agent, session, model credential or A2A deployment.
