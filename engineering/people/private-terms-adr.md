# Private schedules on Employee detail

30 December 2026. Main-Sequence-ERP #18 on 441b136. API People ADR 0002
on 6651474 defines the local handoff for #35, #37 and #38. No rollout.

Read each People contract from readiness in App.tsx. Employee detail
requests only rights for its verified company and employee. Fetch a
private history only after its authorized operator opens it. Keep
agreement, compensation and payroll actions separate. Clear state on
identity changes. Keep values out of the roster, search, URLs, telemetry
and browser persistence. This view adds no database model or migration.

A writer revises a full agreement schedule, keeping the prior identity
and expected version. For example, split February into its own interval,
correct 40 hours to 35, preserve March, then open the earlier revision.
A pay component links to the agreement by its stable key and can have
a separate correction. A payroll grant limits one active processor to
this employee, requester and date interval. The browser never performs
a delegated read. Request identifiers let operators recover after an
uncertain result. Reload on conflict. Verify restricted roles, independent
feature detection and relationship links in both directions.

## Implementation and local checks

`PeopleApi.contracts` is populated from readiness. `PrivateTerms` mounts
only on the saved Employee and requests rights before loading private
schedules. `Changes` discards displayed history after a permission or
version failure. A synthetic ordinary user requested rights alone. The
authorized browser case revised the existing agreement with its current
version. Desktop and phone checks ran in light and dark themes. The
relationship tests passed for Employee, agreement, pay component and
payroll grant. No hosted role or processor is asserted.

The extended local Chrome run created a 40-hour agreement, corrected it
to 35 hours and entered a recurring 3100 EUR component against the saved
agreement. Reload and an independent governed-store check confirmed two
agreement revisions and one pay component. The fixture was disposable.
