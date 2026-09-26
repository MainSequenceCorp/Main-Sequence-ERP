# Implementation aids

`normalization.py` is a small pure-Python set of executable helpers with local tests. It intentionally does not implement source-local timezone conversion, full CRM parsing, persistence, permissions or an import worker. Integrate equivalent tested logic into the target package; do not mistake these helpers for the complete application.

`ports.py` names the **application-owned** adapter boundaries. None of these Protocol method names is claimed to exist in Main Sequence's SDK. Wire them to the actual identity/policy/directory, catalog, governed execution and job APIs during the named capability tickets. There is no allow-all fallback.

The machine-readable schemas define wire payloads; the data dictionary defines storage. They deliberately differ on read-only, projected and privileged historical-import fields. Use the API service to join those contracts rather than exposing raw database rows.
