# Tutorial integration handoffs

Drafts for the owning repositories, 23 December 2026. No issues filed.
Frontend baseline MainSequenceCorp/Main-Sequence-ERP main at `3c69257` with
local work. [Frontend decision](erp-tutorials-adr.md)

## ERPConnectorBase · Publish a browser package supporting SDK 0.5.22

The ERP cannot install the new guided tutorial with the current browser peer.
On Node 24, pin Command Center SDK 0.5.22 and run `npm ci --dry-run` with
the unmodified Base 0.1.4 archive. npm reports ERESOLVE because the SDK peer
requires 0.5.19. The local ERPConnectorBase checkout at `d869903` documents
the same requirement. npm 11.21.3 reproduced the failure in an empty
directory with just the frontend manifests and published archive.
No compatible browser package was found in the ERP vendor directory,
the public npm registry or the GitHub release list. GitHub issue
[ERPConnectorBase #2](https://github.com/MainSequenceCorp/ERPConnectorBase/issues/2)
concerns shared fields and styling.

Request a versioned browser archive with a tested peer accepting 0.5.22.
Verify a clean install with a single SDK, window launch, denial, closure,
focus return, field help and mobile layout. The frontend will check the
published archive and rerun its catalog and host tests before release.

## MainSequenceERPAPI · Expose per-user tutorial progress

The read-only tours work without saved completion. The ERP API's local
OpenAPI 0.1.0 has no tutorial progress routes. Read-only inspection of
MainSequenceERPAPI at `f527291` plus local edits found no published progress
contract. A repeatable walkthrough must not claim saved progress.

For a saved checklist, publish a base path and support GET on its root
and POST on `steps/{step_key}/`, using the SDK 0.5.22 contracts
`command-center.tutorial_progress@v1` and `command-center.tutorial_step_action@v1`.
Derive identity from the authenticated request. Scope these walkthroughs
to the current user. Verify mark done, redo, hide, restore and answer against
the released fixtures. Check idempotent repeats, isolation across callers,
rejection of invalid steps and no writes on denial. After publication the
frontend can verify the returned records with the SDK client on reload.
