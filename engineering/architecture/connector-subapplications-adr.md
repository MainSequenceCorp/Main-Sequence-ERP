# ADR · ERP-embedded connector configuration

## ERP owns the configuration modal

In **Settings → Connectors**, an administrator controls the Environment installation switch. Configure opens the approved, available site for the current person in a modal on the catalog route. ERP uses the authenticated host bridge to request a private launch, verifies the returned origin, attaches an empty iframe by browser frame index, and then navigates it to the one-time URL. Closing the modal releases the frame and restores focus. Leaving the route, loss of access or switching the connector off disposes of the attachment.

ERP reads catalog and permission information from its own API. The child site receives its own release-scoped delegated credentials from Command Center. CRM and Finance retain authorization for business records. The ERP host tests exercise configuration from a generic catalog row, denial, stale access, direct launch and closure. The [ERP connector contract](https://github.com/MainSequenceCorp/MainSequenceERPAPI/blob/main/docs/crm/api/connector-contract.md) defines the public boundary.

GoogleConnector completes manual Google imports inside this embedded site. The ERP site exposes the connector through Configure and shows the resulting business records in CRM. [Connector-owned Google record review](https://github.com/MainSequenceCorp/GoogleConnector/blob/main/docs/adr/0003-connector-owned-google-record-review.md)

## Local API compatibility check · 13 December 2026

The local host owns the startup diagnostic for [ERP #3](https://github.com/MainSequenceCorp/Main-Sequence-ERP/issues/3).
An older API answered health and bootstrap successfully while omitting vendor
operations. The operator's full launcher identifies the selected checkout,
Git revision and working tree at launch. Only the serving API's published
contract determines route availability. A separate read-only check can run
against an existing loopback API without opening any other checkout. A
standalone Vite development server runs the same check for a local
`http://127.0.0.1` API target. The full launcher performs it once before Vite.

After local registration, read ERP v1 bootstrap and the connector catalog.
For accessible Finance and enabled Banking, check the four vendor POST
operations in the API's OpenAPI document. When Banking is off, Finance users
with `finance.post` still use candidate lookup and settlement for saved debits.
Personal menu visibility does not change access. A missing operation or
unreadable contract prevents a full readiness report and leaves the rest of
ERP running. [Launch guidance](../crm/overview.md#check-banking-at-startup)
lists the operations, recovery and regression tests.

This decision adds no provider calls, business writes, permission changes,
schema changes or hosted dependencies. Route discovery cannot establish
transaction correctness. Keep the existing SQLite and source checks before
migrations. Reverting the diagnostic restores the former health and bootstrap
checks without changing stored data.

## Amendment · 13 December 2026 · Independent business workflows

The host presents configuration and ERP-owned records. The entry point for
mail or bank configuration stays inside the approved embedded site. Closing
that site, changing providers or upgrading one integration cannot make a
confirmed document, supplier or payment depend on the originating site.

The [Finance decision](../finance/imported-bill-reconciliation-adr.md)
defines how to present the independent results. The [Directory decision](../base/merchant-supplier-adr.md)
separates a bank merchant assignment from consolidation of legal entities.
Both preserve the existing deployment and permission boundaries. The host
does not coordinate two connector sessions, copy provider data between
frames, run a model or claim posting and settlement authority.

Each diagram describes a business outcome with its own inputs and terminal
states. Name the responsible business role, show retries and exceptions,
and use orange only for model calls. Keep repository names, issue numbers,
source paths and rollout dependencies outside the diagram. A reader must
be able to understand one flow with no other checkout or service running.
Place current operator guidance with its feature. Keep unapproved changes
in the owning decision record.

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

## 30 December 2026 · Scoped ERP workflows

For #18, direct company and payroll authorization remains with the owning
module. The host retains its existing injected identity and embedded frame
boundary. See the [Finance decision](../finance/general-accounting-adr.md)
and [People decision](../people/private-terms-adr.md). No embedded caller
can confirm a journal through the host.
