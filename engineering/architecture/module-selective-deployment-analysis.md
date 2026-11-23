# Selective deployment by module

Analysis supporting the agreed deployment convention, 17 November 2026. The
[required module deployment guideline](erp-expansion-plan.md#required-module-deployment-guideline)
records the decision in the general expansion plan. The original configuration
below is the baseline. The local implementation and platform validation status
are recorded under [Local implementation](#local-implementation-18-november-2026).

This analysis records the earlier per-module deployment decision. The [current
ERP deployment guideline](erp-expansion-plan.md#required-module-deployment-guideline)
adopts one backend release.

## Recommendation

Use **one backend deployment workflow per module in the API repository and one
shared ERP static-site workflow in the frontend repository**. CI identifies and
tests affected backend modules and consumers, then creates only their approved
release tags. Frontend changes produce one shared ERP artifact and UI tag.

The existing repositories stay separate. A Git tag belongs to one repository
and does not release the other. The ERP frontend release follows verification
of its required backend contracts. Compatible backend-only changes do not
require rebuilding or releasing the frontend.

Separate workflow files establish ownership. Tag policies establish promotion
eligibility. Separate runtime/build units establish how much code gets rebuilt
or restarted. All three boundaries need to be explicit.

## Evidence from this checkout and installed platform guidance

At the start of the analysis the frontend had one workflow,
[crm-site.yaml](../../.mainsequence/workflows/crm-site.yaml), whose `crm-site`
resource used `automatic_deployment: true` and
`automatic_redeployment: {enabled: true, tag_regex: null}`. Its build starts at
the repository root. The [package scripts](../../package.json) build the whole
Vite app and both module guides, and [App.tsx](../../src/app/App.tsx) composes
CRM and Business Directory in the shared module navigation.

The API repository's `.mainsequence/workflows/crm-api.yaml` declares `crm`,
`migrate-crm` and the existing `crm-assistant`. All three had enabled
redeployment with a null tag regex. Its execution graph is:

```text
API image → CRM migration → API deployment → existing assistant deployment
                                             ↑
                                      assistant image
```

This is one connected execution group. The assistant is existing infrastructure,
not a proposal to expand Agent functionality.

The installed [workflow guidance][workflow-skill] and
[release guidance][release-skill] document that:

- An omitted/null `tag_regex`, while enabled, admits every pushed commit.
- A regex admits an exact short Git tag using full-match semantics. The tagged
  commit must be the target branch's head or reachable from it.
- The repository creates the tags. The platform does not generate versions or
  decide which module changed.
- These policies belong to individual resources' `spec` blocks, not a root
  workflow tag filter. The workflow file is their writer.
- Every represented target's promotion policy must admit its connected
  execution group. A migration Job cannot be ignored when setting policies.
- `execution.steps.needs` is local to its file. Cross-file dependencies are
  unsupported.
- Workflow files must be direct `.yaml`/`.yml` children of
  `.mainsequence/workflows/`; unknown fields are rejected.

The checked guidance advertises no Main Sequence changed-path trigger. GitHub
Actions path filters belong to `.github/workflows/`, not Main Sequence workflow
files. Do not invent `paths`, `on.push` or `tags` fields in a Main Sequence
declaration. Fetch the branch's current workflow template and validate complete
candidate files through the backend before implementing this proposal.

## Module workflows and tags

The following names are proposed for new modules. Preserve the existing CRM
workflow filenames and resource keys.

| Release unit | Repository workflow | Example short release tag |
| --- | --- | --- |
| Base backend | API: `base-api.yaml` | `v1.0.0-base` |
| CRM backend | API: existing `crm-api.yaml` | `v1.2.3-crm` |
| Catalog backend | API: `catalog-api.yaml` | `v1.0.0-catalog` |
| Sales backend | API: `sales-api.yaml` | `v1.0.0-sales` |
| Finance backend | API: `finance-api.yaml` | `v1.0.0-finance` |
| Entire ERP frontend | Frontend: existing `crm-site.yaml`, retaining `crm-site` identity | `v1.0.0-erp-ui` |

Apply the backend convention to later modules. Backend versions are independent
of each other and the single frontend version. Record compatible backend/UI
versions together. Maintain a backend module version map once the repository's
single package version no longer describes its independently released services.
Do not create `base-site.yaml`, `sales-site.yaml` or other module static sites.

Illustrative CRM API **spec fragment**, not a complete validated file:

```yaml
automatic_deployment: true
automatic_redeployment:
  enabled: true
  tag_regex: '^v[0-9]+[.][0-9]+[.][0-9]+-crm$'
```

For the existing frontend resource, the corresponding proposed regex is
`^v[0-9]+[.][0-9]+[.][0-9]+-erp-ui$`. These are separate repository policies;
none has been activated by the local frontend integration.

The existing migration Job supports the nested `automatic_redeployment` block;
use the same regex there. Do not add an unadvertised master-switch field to a
Job. For the current connected CRM group, the API, migration Job and existing
assistant must admit the same CRM release event. Updating only the API filter
would leave incompatible policies in one group. Future API modules need only
their own in-scope resources.

Consequences: `v1.2.3-crm` selects the CRM group, `v1.2.3-sales` selects the Sales
group, and an ordinary branch push selects neither tag-gated group. The tag
names must be real Git tags, not commit-message suffixes or container labels.
Declaration reconciliation and special platform-triggered actions are separate
from normal redeployment eligibility; a regex is not a freeze on configuration.

## CI selects the affected modules

Use a repository-side release workflow with an explicit module manifest: owned
paths, shared build inputs, dependencies, release tag pattern and test commands.
Keep this release logic separate from Main Sequence's deployment declarations.

1. Select an exact tested commit. Compare each module with its last successfully
   deployed revision, accounting for all intervening changes. The most recent
   pushed tag may represent a failed deployment and is not sufficient evidence.
2. Map changes to modules and expand the affected set through imported shared
   code, build inputs and contract dependencies. A changed or deleted path must
   be classified; unresolved mappings stop tag creation for review.
3. Run checks for the affected set. Only tested, intended modules receive a new
   immutable release tag. Serialize releases per module/Environment so an older
   pipeline cannot overtake a newer intended release.
4. Push each tag individually and observe the platform's workflow/deployment
   result. Do not treat tag creation as successful deployment. Retain failed
   evidence and reconcile before retrying.
5. After API readiness is verified, release the changed shared ERP frontend
   using its own tested commit and UI tag, then complete the module's integration gate.

GitHub does not evaluate path filters for tag pushes. Changed-path detection
therefore runs on branch/PR or explicit release processing, before creating the
tags. GitHub also suppresses tag events when more than three tags are pushed at
once; individual tag pushes avoid that limit. See [GitHub path-filter
semantics][github-paths] and [push webhook behavior][github-push].

Neither checkout currently has a `.github/workflows/` release pipeline. This
selection/tagging automation is new work, not an existing mechanism we can
assume is active.

## Shared dependencies and deployment ordering

| Change | Intended impact |
| --- | --- |
| CRM-only backend implementation or migration | Test and release the CRM group; independent Sales/Finance releases remain active. |
| CRM-only frontend screen | Release the shared ERP frontend artifact; no backend release is needed for a compatible unchanged API. |
| Base implementation behind a compatible service API | Release Base; run relevant consumer compatibility checks. Consumers need deployment only if their own code/configuration must change. |
| Base code imported directly into consumer runtimes | Rebuild/release each affected consumer because its artifact contains that code. A Base-only tag cannot update an embedded copy. |
| Shared dependency lockfile, build/runtime configuration or common library | Include all consuming build units; module-only filtering is insufficient. |
| Shared frontend shell/components/localization | Rebuild the one ERP artifact and run affected-module and shared-shell checks. |
| Breaking API or migration prerequisite | Coordinate compatible provider and consumer releases explicitly; automatic tag selection alone does not solve rollout order. |

For Base → CRM, release and verify the needed Base schema/API first, then admit
the CRM tag. Apply the same process to later dependencies. Use repository-side
release coordination and readiness/compatibility checks for cross-file and
cross-repository ordering; do not write unsupported cross-file `needs` edges.

Each module workflow runs its own migration provider and prerequisite checks.
Avoid a shared global migration step that joins otherwise unrelated modules
into one execution group. Runtime dependency on Base does not mean rerunning
Base's deployment on every CRM change. Coordinate migrations that affect shared
storage while preserving each provider's ownership and version history.

## What tags can and cannot isolate

The tag scheme can select independently declared resources and avoid redeploying
unrelated services. It does not itself turn code folders into independent
deployment artifacts.

- **Backend:** give each independently deployed module its own FastAPI entrypoint
  and resource. If all routers are mounted in one process, that process remains
  one deployment unit regardless of tag names.
- **Image build:** Main Sequence prepares/selects a code-repository image for an
  exact commit. Selecting the CRM resource can still package the repository's
  shared Python project and dependencies. The inspected contract does not
  establish per-module container build contexts or guarantee a fixed number of
  image builds. Verify image reuse and build provenance before claiming those
  savings. Strictly isolated container builds may require a supported packaging
  capability or separate CodeRepositories.
- **Frontend:** the agreed architecture is one ERP static site containing CRM,
  Business Directory and future modules. Retain the existing site resource and
  one root artifact. Module frontend changes rebuild that shared artifact;
  backend-only changes can skip it when compatible. Use a shared ERP UI release
  tag and affected-module tests. Separate module static sites are not the chosen
  architecture.
- **Shared dependencies:** an affected consumer legitimately rebuilds. The aim
  is to skip unrelated modules, not to prevent required dependency updates.

The module's future API ADR should establish its backend deployment unit and
dependency boundary. Its frontend joins the shared ERP packaging workstream.
No module ADR is created by this analysis.

## Adoption and verification

1. The per-module workflow convention is adopted in the general plan. When
   implementing it, update the existing single-workflow repository guidance consistently.
   Keep existing CRM files, keys and deployment identities; add new backend module files
   without moving CRM declarations. The frontend retains one ERP workflow. The platform documents identity-changing
   consequences for renaming ordinary resource declarations or their files.
2. Retrieve the current branch workflow template. Validate candidate CRM policy
   changes and new module files through the backend. Check all connected-group
   policies and retain each migration prerequisite.
3. Establish independently addressable build/runtime units and the CI impact map.
   Apply the policy change before publishing module release tags, using tested
   commits that contain the intended declarations.
4. Verify ordinary pushes do not create unintended deployments, a CRM tag selects
   only the CRM group, a Sales tag selects only Sales, and unrelated resources
   retain their active revisions. Observe image-build activity separately from
   resource deployment activity.
5. Verify migration failure blocks its dependent API, Base prerequisites are
   enforced, the unchanged frontend remains compatible, and frontend tags work
   in their own repository. Finish the general plan's frontend integration gate.

## Local implementation, 18 November 2026

The existing CRM API, migration job and assistant use the same CRM tag filter
in the local declaration. The existing site uses the ERP UI tag filter. File
names, resource keys, permissions and migration dependencies stay in place.
Main Sequence's read-only validator accepted both declarations on their
registered `main` branches. Local checks assert that each module tag matches
only its release group.

The API repository has an inactive candidate for all 13 expansion backends,
including Base. Main Sequence reports `source_not_indexed` for their FastAPI
entrypoints at the current published commit. Those entrypoints exist in the
local checkout and must be published and indexed through the approved rollout
before validating the candidates again.

The single site still binds CRM. The
[expansion binding mapping](../application/deployment/erp-api-bindings.yaml.example)
was accepted as part of the workflow declaration by the read-only validator.
During rollout, add the applicable entries to `crm-site` only after those API
releases exist in the site's Environment. Dynamic resolution happens during
the site build, so validation alone does not establish hosted readiness.

The deployment issue tracks active workflow rollout, affected-module CI tag
selection, and real repository-event and hosted integration verification.
The first publishing action requires approval while the current hosted policy
can admit branch pushes. Record exact approvals and successful backend revisions
before releasing the compatible shared site.
[Deployment issue](https://github.com/MainSequenceCorp/MainSequenceCRMAPI/issues/5)

[workflow-skill]: ../../.agents/skills/mainsequence_platform/pod_manager/code_repository_workflows/SKILL.md
[release-skill]: ../../.agents/skills/mainsequence_platform/pod_manager/resource_release/SKILL.md
[github-paths]: https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#onpushpull_requestpull_request_targetpathspaths-ignore
[github-push]: https://docs.github.com/en/webhooks/webhook-events-and-payloads#push
