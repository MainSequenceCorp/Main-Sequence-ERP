# Connector monorepo transition

GoogleConnector and BankingConnectors own their Python APIs, Vite sites, deployment workflows and registration jobs. ERP owns catalog presentation and the host side of configuration. An existing installation can receive a compatible connector revision without an ERP rebuild.

The [historical platform checks](https://github.com/MainSequenceCorp/ERPConnectorBase/blob/main/docs/history/connector-monorepos.md) record the original repository and release identities. Build and release guidance lives in the [connector authoring guide](https://github.com/MainSequenceCorp/ERPConnectorBase/blob/main/docs/build-a-connector.md). See the [ERP host decision](connector-subapplications-adr.md) for integration behavior.
