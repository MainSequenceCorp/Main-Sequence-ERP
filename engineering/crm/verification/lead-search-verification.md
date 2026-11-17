# Lead search verification — 2026-11-11

## Live reproduction

The deployed CRM's `crm_leads_list` returned eight unrelated Leads for `Eric`.
Eric Nguyen was absent. A Contact-UID-filtered read returned his existing
Contacted Lead, so the record is present. The deployed backend searches hidden
Lead notes. The substring `eric` in `generic` explains the unrelated matches;
Contact names are not searched by that implementation.

These were read-only MCP checks against the same backend collection used by
the Leads page. No customer records or emails were changed.

## Local correction

The API's `src/crm/repositories/records.py` searches the Contact's full name,
all recorded email addresses and current primary Company name. A correlated
predicate applies before paging and counting. Notes are excluded, wildcard
characters remain literal, and the submitted statement remains one governed
operation. No migration is required for this search change.

The frontend changes only the Leads search placeholder in
`src/erp/crm/records/Pages.tsx` to describe that scope. Its SDK adapter already sends
the search term correctly. The user guide and API/module documentation describe
the corrected semantics, including that transposed `erci` is not a fuzzy match
for `Eric`. Earlier email and localization changes remain separate pending work.

## Executed checks

| Evidence | Result |
| --- | --- |
| Live backend reads | Reproduced eight false matches; verified Eric's Lead exists |
| `tests/test_lead_search.py` on disposable PostgreSQL | 15 cases passed; actual governed SQL through authenticated HTTP fixtures |
| Lead-display and Solution Selling regressions | Combined run with the new cases: 26 passed |
| Lead-display/Solution Selling/shared-operations/MCP/documentation selection | 38 passed |
| `npm test` | Passed |
| `npm run build` | TypeScript, Vite and Docusaurus passed |
| `npm run docs:check` | 27 pages validated |
| SDK theme audit | Passed, five CSS files |
| `tests/erp/crm/browser/leads-search.browser.mjs` | Eight isolated requests; actual search box, name/surname/Company/email, no results, clear/reset, no page errors |
| Strict API MkDocs | Passed |

The browser test used Node 24, the installed SDK 0.5.19, bundled Playwright and
`/opt/google/chrome/chrome`. Its API responses are fixtures; it proves frontend
query wiring rather than live server search. The PostgreSQL tests execute the
actual submitted search SQL with synthetic data, mocked platform transport and
signed-caller fixtures. They do not prove live MetaTables permissions or rollout.

## Rollout status

On 2026-11-12, the backend-only search correction was isolated from the pending
email and localization work, based on upstream API `56520af`, and pushed to
`MainSequenceCorp/MainSequenceCRMAPI` on `main` as `b8b1f30`.
The shared working files were preserved. The original API checkout's remote now
uses its registered `MainSequenceCorp` URL; the old organization URL prevented
the platform's Git-source resolver from finding its branch.

The isolated release passed 33 selected API tests (including the PostgreSQL
search regression), Ruff on both changed Python files, and strict MkDocs.
The required real-provider local-agent pre-push hook passed with the workflow's
`openai-codex/gpt-5.6-luna`: actual CRM MCP read, history after restart, and a
matching fresh API read. Sanitized evidence was retained in the API checkout at
`.local/lead-search-release-20261112/pre-push-report.json`.

Earlier release checks failed during platform database/sign-in timeouts. A
read-only database probe confirmed the connection failure. Restarting the local
Cloud SQL proxy restored a connection, after which session renewal and the
unmodified pre-push hook succeeded. No customer records were changed.

Workflow `6756713f-6cae-43b8-8a0a-f4cdc92439ac` succeeded for the exact search
commit; every step, including the assistant rollout, completed successfully.
Image build `624524e2-d396-4efd-8d62-b75585dcffd4` succeeded.
Migration Job `7337bec7-944c-4779-8ca5-895319dd009e` confirmed revision `0013`
was already current and reconciled the catalog. API deployment
`66f536f7-e68b-4c56-9608-19bdfadd0438` succeeded and activated revision
`7aaebbc1-a7be-415f-8020-a514f7c1b908`.

A fresh production `crm_leads_list(search="Eric", page_index=0, page_size=25)`
returned exactly two Leads: Eric Nguyen at Mobius Investments Ltd. (Contacted)
and Eric Karobia at Whizpay Technology L.L.C. (To contact). Eric Nguyen's Lead
UID remains `0b5a8944-a565-455c-af23-60374e35dcfb`. The eight unrelated hidden-note
matches are absent. Read-only evidence is retained in the API checkout at
`.local/lead-search-release-20261112/live-search.json`.

Live browser verification also passed through the actual Command Center link
and embedded production site, using its Solution Selling navigation and Leads
search box. `Eric` rendered exactly the two matching rows above. The screenshot
is `/tmp/crm-live-eric-search.png`; this check used real backend responses.

At the user's request, the API's new `scale_down_delay_seconds` setting was
explicitly saved as `300` and read back from the canonical release response.
The active revision already carries the same 300-second policy, so five minutes
after the last request is effective without another rollout. This keeps the
existing zero replica floor and changes no permanent replica requirement.
The pinned SDK's model predates this field; its standard PATCH transport sends
the setting, and the authenticated raw release response verifies it. Evidence
is `.local/lead-search-release-20261112/five-minute-idle-policy.json` in the API
checkout.

No frontend release is needed
for the functional correction because its search transport already sends the
term correctly. The placeholder/user-guide edits remain local. This correction
has no dependency on the selected-email schema migration, which remains
unpublished and has separate rollout gates.
