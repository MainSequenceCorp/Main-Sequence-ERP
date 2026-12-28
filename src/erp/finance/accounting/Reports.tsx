import { useState } from "react";
import { Button } from "@dev-mainsequence/command-center-sdk/controls";
import { checkScope, link, reports, sourcePath, validPeriod, type Period, type Query, type ReportKind, type ReportRow, type Target } from "./model";
import { Pager, Pick, Read, TextField, Table, type Configured } from "./shared";

function Dates({period, change, comparison}: {period: Period; change: (next: Period) => void; comparison?: boolean}) {
  const prefix = comparison ? "Comparison " : "";
  return <>
    {period.from !== undefined && <TextField date label={prefix ? prefix + "start" : "From"} value={period.from}
      help="First day included in this period." onChange={from => change({...period, from})} />}
    <TextField date label={prefix ? prefix + "end" : "Through"} value={period.through}
      help="Include activity through the end of this day." onChange={through => change({...period, through})} />
  </>;
}

export function Reports({kind, scope}: {kind: ReportKind; scope: Configured}) {
  const {company, config} = scope;
  const [draft, set] = useState<Query>(() => ({
    kind, through: company.today, ...(["ledger","trial","income"].includes(kind) && {from: company.periodStart}),
  }));
  const [current, run] = useState<{query: Query; revision: number}>({query: draft, revision: 0});
  const valid = validPeriod(draft) && (!draft.comparison || validPeriod(draft.comparison));
  const comparison = kind === "balance" || kind === "income";
  return <div className="books-stack">
    <form className="books-stack" onSubmit={event => {
      event.preventDefault();
      if (valid) run({query: draft, revision: current.revision + 1});
    }}>
      <div className="books-grid">
        {kind === "ledger" && <Pick label="Account" optional="All accounts" help="Include archived accounts when reviewing history."
          value={draft.account ?? null} choices={config.accounts.filter(item => item.posting)}
          onChange={account => set({...draft, account: account || undefined})} />}
        <Dates period={{from: draft.from, through: draft.through}} change={period => set({...draft, ...period})} />
        {draft.comparison && <Dates comparison period={draft.comparison} change={period => set({...draft, comparison: period})} />}
      </div>
      {!valid && <p role="alert">Complete each period with the start on or before the end.</p>}
      <div className="books-actions">
        {comparison && <Button type="button" onClick={() => set({...draft, comparison: draft.comparison
          ? undefined : {through: "", ...(draft.from !== undefined && {from: ""})}})}>
          {draft.comparison ? "Remove comparison" : "Compare periods"}</Button>}
        <Button type="submit" variant="primary" disabled={!valid}>Run report</Button>
      </div>
    </form>
    {draft === current.query ? <Results key={current.revision} query={current.query} scope={scope} />
      : <p role="status">Run the report to apply the new selection.</p>}
  </div>;
}

function Results({query, scope}: {query: Query; scope: Configured}) {
  const {api, company, navigate} = scope;
  const [history, change] = useState<{pages: string[]; snapshot?: string}>({pages: []});
  const [drill, open] = useState<Query>();
  if (drill) return <div className="books-stack">
    <div><Button onClick={() => open(undefined)}>Back to {reports[query.kind].toLowerCase()}</Button></div>
    <h2>General ledger · {scope.config.accounts.find(item => item.uid === drill.account)?.display_name ?? "Selected account"}</h2>
    <Results key={drill.account} query={drill} scope={scope} />
  </div>;
  const request = {...query, cursor: history.pages.at(-1), snapshot: history.snapshot ?? query.snapshot};
  function follow(target: Target, snapshot: string) {
    if (target.kind === "document") return navigate(sourcePath(target.source));
    if (target.kind === "journal") return navigate(link("journals", company.uid, target.uid));
    change({...history, snapshot});
    open({kind: "ledger", account: target.account, through: query.through, from: query.from, snapshot});
  }
  return <Read identity={JSON.stringify(request)} load={async signal => {
    const result = checkScope(company, await api.report(company.uid, request, signal));
    if (!result.snapshot || result.kind !== request.kind || (request.snapshot && request.snapshot !== result.snapshot)
      || [...result.rows, ...result.totals].some(row => row.cells.length !== result.headings.length))
      throw new Error("Report mismatch");
    return result;
  }}>{report => {
    const row = (item: ReportRow) => <tr key={item.uid}>
      <th scope="row">{item.target && !(item.target.kind === "ledger" && query.kind === "ledger")
        ? <Button variant="ghost" onClick={() => follow(item.target!, report.snapshot)}>{item.label}</Button> : item.label}</th>
      {item.cells.map((cell, index) => <td key={index}>{cell}</td>)}
    </tr>;
    return <div className="books-stack">
      <p>{report.currency} · {query.from ? query.from + " – " : "Through "}{query.through} · Generated {report.generated}</p>
      {report.warnings.map((message, index) => <p role="alert" key={index}>{message}</p>)}
      {report.rows.length || report.totals.length ? <Table name={reports[query.kind]} headings={["Record", ...report.headings]}
        footer={report.totals.length ? report.totals.map(row) : undefined}>{report.rows.map(row)}</Table>
        : <p role="status">{query.kind === "exceptions" && !report.warnings.length
          ? "No integrity issues were reported." : "No results for this selection."}</p>}
      <Pager pages={history.pages} next={report.next} change={pages => change({pages, snapshot: report.snapshot})} />
    </div>;
  }}</Read>;
}
