import { ReadOnlyField } from "../../FormField";
import type { ReportSnapshot, Result } from "./model";

export function reportTime(value: string) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return value;
  return date.toLocaleString("en-GB", {
    dateStyle: "medium", timeStyle: "short", timeZone: "UTC",
  }) + " UTC";
}

function ResultRow({ row, labels }: { row: Result; labels: Map<string, string> }) {
  const name = (ref: string) => labels.get(ref) ?? "Unavailable variant";
  return <tr>
    <th scope="row">
      {row.variant_ref ? name(row.variant_ref) : "Overall"}
      {row.baseline_ref && <small>Compared with {name(row.baseline_ref)}</small>}
    </th>
    <td>{row.statistic}{row.method && <small>{row.method}</small>}</td>
    <td>
      {row.value == null || !row.value.trim() ? "Unavailable" : <strong>{row.value} {row.unit}</strong>}
      {row.detail && <small>{row.detail}</small>}
    </td>
  </tr>;
}

export function Report({ snapshot }: { snapshot: ReportSnapshot }) {
  const labels = new Map(snapshot.variants.map(item => [item.ref, item.label]));
  const period = snapshot.period_start && snapshot.period_end
    ? snapshot.period_start + " – " + snapshot.period_end
    : snapshot.period_start ? "From " + snapshot.period_start : snapshot.period_end ? "Through " + snapshot.period_end : "Dates unavailable";
  const coverage = { complete: "Complete", partial: "Partial", unknown: "Unknown" }[snapshot.coverage];
  return <div className="experiment-report">
    <div className="experiment-facts">
      <ReadOnlyField label="Reporting period" help="Dates and time zone reported by the source."
        value={[period, snapshot.time_zone].filter(Boolean).join(" · ")} />
      <ReadOnlyField label="Report as of" help="When the source supplied these measurements."
        value={reportTime(snapshot.as_of)} />
      <ReadOnlyField label="Data coverage" help="Whether all requested data arrived. Coverage does not establish a winner." value={coverage} />
    </div>
    {snapshot.quality_notes?.map((note, i) => <p className="experiment-note" key={i}>{note}</p>)}
    {snapshot.metrics.map(metric => {
      const rows = snapshot.results.filter(row => row.metric_ref === metric.ref);
      return <section className="experiment-metric" key={metric.ref}>
        <h3>{metric.label}</h3>
        <p>{[metric.definition, metric.analysis_unit, metric.window].filter(Boolean).join(" · ")}</p>
        {rows.length ? <table aria-label={metric.label}>
          <thead><tr><th>Variant</th><th>Statistic</th><th>Value</th></tr></thead>
          <tbody>{rows.map((row, i) => <ResultRow key={i} row={row} labels={labels} />)}</tbody>
        </table> : <p>No measurements reported.</p>}
      </section>;
    })}
    {!snapshot.metrics.length && <p>No metrics reported.</p>}
  </div>;
}
