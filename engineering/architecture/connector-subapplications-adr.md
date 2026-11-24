# ADR · ERP-embedded connector configuration

## ERP owns the configuration modal

In **Settings → Connectors**, an administrator controls the Environment installation switch. Configure opens the approved, available site for the current person in a modal on the catalog route. ERP uses the authenticated host bridge to request a private launch, verifies the returned origin, attaches an empty iframe by browser frame index, and then navigates it to the one-time URL. Closing the modal releases the frame and restores focus. Leaving the route, loss of access or switching the connector off disposes of the attachment.

ERP reads catalog and permission information from its own API. The child site receives its own release-scoped delegated credentials from Command Center. CRM and Finance retain authorization for business records. The ERP host tests exercise configuration from a generic catalog row, denial, stale access, direct launch and closure. The [ERP connector contract](https://github.com/MainSequenceCorp/MainSequenceERPAPI/blob/main/docs/crm/api/connector-contract.md) defines the public boundary.

GoogleConnector completes manual Google imports inside this embedded site. The ERP site exposes the connector through Configure and shows the resulting business records in CRM. [Connector-owned Google record review](https://github.com/MainSequenceCorp/GoogleConnector/blob/main/docs/adr/0003-connector-owned-google-record-review.md)

## Previous shared-bundle design

The v2 registry supported workflow-specific ERP screens and placement. Existing bindings remain readable for compatibility. New configuration sites are registered by verified deployments and can be released independently of ERP. The [monorepo transition](connector-monorepo-refactor-plan.md) records this change. Implementation guidance lives in the [connector authoring guide](https://github.com/MainSequenceCorp/ERPConnectorBase/blob/main/docs/build-a-connector.md).
