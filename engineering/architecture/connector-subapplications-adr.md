# ADR · ERP-embedded connector configuration

## ERP owns the configuration modal

In **Settings → Connectors**, an administrator controls the Environment installation switch. Configure opens the approved, available site for the current person in a modal on the catalog route. ERP uses the authenticated host bridge to request a private launch, verifies the returned origin, attaches an empty iframe by browser frame index, and then navigates it to the one-time URL. Closing the modal releases the frame and restores focus. Leaving the route, loss of access or switching the connector off disposes of the attachment.

ERP reads catalog and permission information from its own API. The child site receives its own release-scoped delegated credentials from Command Center. CRM and Finance retain authorization for business records. The ERP host tests exercise configuration from a generic catalog row, denial, stale access, direct launch and closure. The [ERP connector contract](https://github.com/MainSequenceCorp/MainSequenceERPAPI/blob/main/docs/crm/api/connector-contract.md) defines the public boundary.

GoogleConnector completes manual Google imports inside this embedded site. The ERP site exposes the connector through Configure and shows the resulting business records in CRM. [Connector-owned Google record review](https://github.com/MainSequenceCorp/GoogleConnector/blob/main/docs/adr/0003-connector-owned-google-record-review.md)

## Previous shared-bundle design

The v2 registry supported workflow-specific ERP screens and placement. Existing bindings remain readable for compatibility. New configuration sites are registered by verified deployments and can be released independently of ERP. The [monorepo transition](connector-monorepo-refactor-plan.md) records this change. Implementation guidance lives in the [connector authoring guide](https://github.com/MainSequenceCorp/ERPConnectorBase/blob/main/docs/build-a-connector.md).

## Amendment · 21 December 2026 · A flat catalog and recoverable launch

**Decision for local implementation.** [ERP #11](https://github.com/MainSequenceCorp/Main-Sequence-ERP/issues/11)
covers consistency between the host and providers. The [screen review](connector-screen-patterns.md)
shows why the host should leave layout inside the frame to its owner. Keep
one SDK resource list in the catalog and plain controls on the individual
connector route. Use the existing installation switch and saved status.
Only the child can describe account consent and job outcomes.

When a manager sees an enabled installation whose configured site is missing
or fails site validation, show a configuration notice without a launch
action. Use the existing catalog site, approved and pending metadata. Keep
tools-only entries distinct and preserve filtering for operators. A pending
release alone does not establish a permission failure.

For example, Configure Banking opens the existing window. In
`ConnectorSiteModal.tsx`, show contained SDK feedback while Command Center
handles launch and attachment. Explicit denial needs an access check. A
mismatched origin must never navigate. On a transient failure, release any
attachment and offer a manual retry in the same window. Retry begins a new
launch for the same catalog selection. Closing or losing access aborts the
attempt. There is no replay of a connector operation. The host can confirm
attachment only. The child owns readiness, theme and locale inside its document.

Verify manager and operator views, absent and invalid sites, denial, temporary
failure followed by retry, cleanup, keyboard return and the absence of
nested cards on phone and desktop. No model, migration, API, authorization,
relationship map or deployment changes. Reverting the host presentation and
package pin restores the previous behavior.

**Implemented locally.** ERP pins the versioned Base 0.1.4 browser archive
with SDK 0.5.19. In `connector-embed.ts`, `configurationUnavailable` is a
transient presentation flag. `ConnectorCatalog` observes its own width
and requests the SDK stacked layout below 640 px, including beside open
navigation. `HostedSite` handles retries only before attachment completes.
The [local checks and remaining rollout steps](connector-compatibility.md)
cover the production fixture and catalog. Escape inside a frame dismisses
child interactions. Use the host Close action to leave the connector.
No new cross-origin dismissal event or automatic draft discard was added.
