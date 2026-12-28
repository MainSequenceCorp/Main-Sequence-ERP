# Connector monorepo transition

GoogleConnector and BankingConnectors own their Python APIs, Vite sites, deployment workflows and registration jobs. ERP owns catalog presentation and the host side of configuration. An existing installation can receive a compatible connector revision without an ERP rebuild.

The [development gap analysis](erp-connector-development-gaps.md) maps business records to their owners, identifies the project skills and ADR locations, and links the integration issues across all five repositories.

Use the [connector compatibility record](connector-compatibility.md) to check a candidate release against the running ERP API and separate fixture results from provider and hosted evidence.

The [historical platform checks](https://github.com/MainSequenceCorp/ERPConnectorBase/blob/main/docs/history/connector-monorepos.md) record the original repository and release identities. Build and release guidance lives in the [connector authoring guide](https://github.com/MainSequenceCorp/ERPConnectorBase/blob/main/docs/build-a-connector.md). See the [ERP host decision](connector-subapplications-adr.md) for integration behavior.
