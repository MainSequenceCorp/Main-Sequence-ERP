# Future accounting localization connectors

Guideline only · 26 December 2026 · [General accounting decision](general-accounting-adr.md)

## When a country is requested

Start with a named business need and a person responsible for interpreting the rules. An independently installed connector owns that jurisdiction. No connector is created by the general accounting project. Do not add a national chart, tax code registry, provider login, country switch, executable rule loader or reporting template to ERP.

## Repository sequence for a concrete request

| Order | Owner | Deliverable and gate |
|---|---|---|
| 1 | Future localization connector | Record the applicable entities, dates, source citations, test examples, permissions and accountable reviewer. Compare requirements with released Finance operations. |
| 2 | MainSequenceERPAPI, only for a proven gap | Supply the missing general business operation through a reviewed issue and a published contract. Demonstrate the same operation with manual input in a company that has no connector. |
| 3 | Future localization connector | Implement rules, mappings, evidence, preview, approval and any external delivery in that connector's own backend and site. Test corrections, upgrades, retries and revocation. |
| 4 | Main-Sequence-ERP | Verify installation through the existing Settings catalog, delegated access, approved Finance records and retained history after disconnect. Change the host only for a demonstrated shared need. |
| 5 | Connector owner and accountant | Approve the versioned examples, document the supported effective dates and obtain release approval. A rules update normally changes this connector alone. |

ERPConnectorBase stays unchanged unless a reusable connector-host capability is actually missing. GoogleConnector and BankingConnectors continue to provide source evidence through their existing interfaces. Neither owns a jurisdiction's accounting interpretation.

## Design and verification

1. Establish the legal entity, requested outputs, applicable dates, authoritative sources and responsible accountant. Define examples for normal cases, exceptions, corrections and a rule change across two periods.
2. Use the existing [connector host](../architecture/connector-subapplications-adr.md). The connector owns its configuration site, deployment, provider consent, user and company scope, private storage, jobs and release lifecycle. Require Finance only for operations using Finance. Never depend on another connector's session.
3. Identify the smallest missing business operation. Request a published, general Finance contract through the owning issue only when a concrete use case requires it. A manifest and an installation switch alone cannot authorize an accounting write.
4. The connector translates accepted evidence into a proposal with the source record and version, company, exact amounts, applicable date, authority citation, rule version, assumptions and unresolved questions. Chart imports are reviewed mappings to company accounts. Never overwrite an existing account solely because its number matches.
5. Present missing evidence and uncertain interpretation to the accountant. A reviewer can reject, correct or approve. Finance rechecks authority, company, source versions, accounts, precision, balance, locks and duplicate operation identity before accepting changes through its own service. Keep the approved amounts, provenance and source references readable without the connector.
6. Generate statutory outputs from a consistent authorized snapshot. Submitting a return is a separate permission and explicit approval. Preserve submission identifiers and official responses. An upload or ambiguous timeout is insufficient proof of acceptance. Query the receipt before any retry.
7. Revocation or replacement invalidates pending work. Recheck grants and installation generation on execution. Keep journals, original evidence and prior accepted decisions intact. Correct history through linked adjustments. Verify the ERP still works after disconnect.

```mermaid
sequenceDiagram
  participant A as Accountant
  participant C as Future connector
  participant F as Finance
  A->>C: Choose company and effective date
  C->>F: Request authorized facts
  F-->>C: Scoped snapshot and source versions
  C-->>A: Explain proposal and rule version
  alt Missing evidence or rejected
    A-->>C: Keep open or discard
  else Explicit approval
    A->>F: Approve the reviewed accounting action
    F->>F: Recheck scope, locks, totals and identity
    F-->>A: Receipt or conflict requiring review
  end
```

## Example boundary

A future Austrian connector could propose chart mappings, calculate a reviewed tax allocation or supply an adjustment schedule. All national eligibility tests, exceptions, statutory forms and regulator communication belong there. The same journal service can accept a manually reviewed split for another company with no connector installed. A change to one country's rules must require no ERP release when the existing business contract is sufficient.

## Exit checks for each connector

Test an unsupported situation, two companies with the same account codes, a superseded source, a rule change between periods, a rejected mapping, a revoked job, duplicate delivery, uncertain submission, a correction after closing and removal of the installation. Verify no cross-company disclosure or double posting. Record the professional sign-off, local evidence and separately approved release in the owning project.
