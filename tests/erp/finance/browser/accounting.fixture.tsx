import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import "@dev-mainsequence/command-center-sdk/theme/fonts.css";
import "@dev-mainsequence/command-center-sdk/theme/styles.css";
import "@dev-mainsequence/command-center-sdk/styles.css";
import { applyThemePresetToRoot, quartzLightTheme, mainSequenceSpaceTheme } from "@dev-mainsequence/command-center-sdk/theme";
import { PrivateTerms } from "../../../../src/erp/people/PrivateTerms";
import { PeopleApi, type WorkforceRecord } from "../../../../src/erp/people/api";
import { FinanceWorkspace } from "../../../../src/erp/finance/Workspace";
import { InventoryWorkspace } from "../../../../src/erp/inventory/Workspace";
import { InventoryApi } from "../../../../src/erp/inventory/api";
import { FinanceApi } from "../../../../src/erp/finance/api";
import { buildFinanceApplication, financeDestinationId } from "../../../../src/erp/finance/navigation";
import { link, sourcePath, type Account, type Accounting, type Command, type Configuration, type Entry, type Receipt,
  type Review, type SourceKind } from "../../../../src/erp/finance/accounting/model";

const params = new URLSearchParams(location.search);
const scenario = params.get("case");
applyThemePresetToRoot(document.documentElement, {theme: params.has("dark") ? mainSequenceSpaceTheme : quartzLightTheme});
const company = {uid: "north", display_name: "North Works", currency: "GBP", periodStart: "2026-01-01", today: "2026-12-10"};
const asset: Account = {uid: "equipment", code: "0040", name: "Equipment", display_name: "0040 · Equipment",
  type: "Asset", description: "", parent: null, archivedAt: null, posting: true, version: 1};
const accounts: Account[] = [
  {...asset, uid: "assets", posting: false, code: "0001", name: "Assets", display_name: "0001 · Assets"},
  {...asset, parent: "assets"}, {...asset, uid: "cash", code: "0110", name: "Bank", display_name: "0110 · Bank"},
  {...asset, uid: "payable", code: "0200", name: "Payable", type: "Liability", display_name: "0200 · Payable"},
  {...asset, uid: "retired", code: "0201", archivedAt: "2025-01-01", display_name: "0201 · Old equipment"},
];
let config: Configuration = {
  company: company.uid, accounts, version: 4, lockedThrough: "2025-12-31",
  defaults: [{uid: "vendors", display_name: "Supplier balances", types: ["Liability"], account: "payable", help: "Account for outstanding bills."}],
  funding: [{uid: "bank", display_name: "Current account", types: ["Asset"], account: null, help: "Account for payments through this bank."}],
};
const contents = {company: company.uid, currency: company.currency, date: company.today, description: "Workshop",
  lines: [
    {uid: "one", account: "equipment", label: asset.display_name, ordinal: 1, description: "Tools", amount: "125.50"},
    {uid: "two", account: "payable", label: "0200 · Payable", ordinal: 2, description: "Invoice", amount: "-125.50"},
  ]};
const source = {uid: "bill", kind: "invoice" as const, display_name: "Bill 207", version: 2};
const entry: Entry = {...contents, uid: "j1", display_name: "Journal 101", canReverse: true, operation: "posted",
  actor: "Finance team", timestamp: "10 December 2026, 12:00", source};
const kind = (params.get("source") || "invoice") as SourceKind;
let review: Review = {company: company.uid, currency: company.currency, source: {...source, kind},
  editable: true, canPost: false, entries: kind === "movement" ? [entry] : [], blockers: ["Choose a line account."],
  rows: [{uid: "stable", display_name: "Tools", gross: "125.50", account: null, types: ["Asset"],
    tax: {amount: "25.50", assigned: "0", account: null, types: ["Asset"]}}],
  funding: kind === "payment" ? {selected: null, options: [accounts[2]]} : null};
const commands: Command[] = [];
const log: unknown[] = [];
Object.assign(window, {commands, log});
let fail = scenario === "retry";
let posted = entry;
const receipts = new Map<string, Receipt>();
// The browser test can restore a simulated server receipt after reloading the tab.
if (scenario === "incomplete" || scenario === "lost-post") Object.assign(window, {receipts});
const origin = {invoice_uid:"bill",line_uid:"stable",source_version:1,version:2};
const lines = [{uid:"stable",display_name:"Bill 207 · Line 1 · Tools",entry:"j1",net:"100",tax:"0",origin}];
const proposal = {origin,date:company.today,obligation:"Assessment",reason:"Additional charge",translations:{de:"Zusätzliche Abgabe"},
  currency:"GBP",rule:"Policy A",evidence:"Evidence A",lines:contents.lines};
if (params.has("de")) document.documentElement.lang="de-DE";
const personApi = new PeopleApi(async (path,init) => {
  log.push(path);
  const items = [{name:"Workshop hours",version:1,subject_uid:"agreement",request_uid:"r",recorded:"2026-01-01",
    reason:"Signed",segments:[{start:"2025-01-01",hours:"40",unit:"week",evidence:"Contract A"}]}];
  if (init.body) log.push(JSON.parse(String(init.body)));
  return Response.json(path.includes("rights/") ? (params.has("ordinary") ? [] : ["agreement.read","agreement.write"]) : {items});
});
personApi.contracts = ["people.agreements@v1","people.compensation@v1","people.payroll@v1"];
const client: Accounting = {
  contracts:scenario==="decisions" ? ["finance.adjustments@v1","finance.assets@v1","finance.review@v1"] : [],
  async extension<T>(uid:string, area:string, _signal?:AbortSignal, body?:Record<string,unknown>) {
    if (body) log.push(body);
    if (area==="grants") return {history:[],bindings:[]} as T;
    if (area==="posted-lines") return lines as T;
    if (area==="assets") return {currency:"GBP",version:1,assets:[{uid:"a",display_name:"Drill",remaining:"60"}],
      events:[{asset_uid:"a",company:uid,request_uid:"e",effective:"2026-01-01",kind:"purchase",cost:"60",
        evidence:"Bill 207",allocations:[{...origin,amount:"60"}]}]} as T;
    return [{company:uid,uid:"adjustment",request_uid:"p",recorded:"2026-01-01",status:"pending",version:1,proposal}] as T;
  },
  sessionKey: scenario === "other-session" ? "another-user" : "test",
  async companies() {
    return scenario === "multi" ? [company, {...company, uid: "south", display_name: "South Works"}] : [company];
  },
  async configuration(uid) {
    if (fail) throw new Error("Offline");
    if (scenario === "multi" && uid === "north") await new Promise(resolve => setTimeout(resolve, 700));
    if (uid === "south") return {...config, company: uid, accounts: []};
    return {...config, company: scenario === "wrong" ? "other" : uid};
  },
  async journals(uid) {return {company: uid, entries: [entry]};},
  async entry(_, uid) {return uid === entry.uid ? entry : posted;},
  async preview(_, intent) {
    log.push(intent);
    const reverse = intent.kind === "reverse";
    if (intent.kind==="adjustment") return {...contents,adjustment:intent.uid,token:"adjustment-token",
      lines:contents.lines.map(l=>({...l,sourceLineUid:"stable"})),expires:new Date(Date.now()+60000).toISOString()};
    return {...contents,
      date: "date" in intent ? intent.date : contents.date,
      description: reverse ? intent.reason : "description" in intent ? intent.description : contents.description,
      lines: contents.lines.map((line, i) => ({...line, amount: scenario === "unbalanced" ? "0"
        : reverse ? contents.lines[1-i].amount : "lines" in intent ? intent.lines[i].amount : line.amount})),
      token: reverse ? "undo" : "preview", expires: new Date(Date.now() + (scenario === "expired" ? -1000 : 60000)).toISOString()};
  },
  async review() {return review;},
  async submit(uid, command, operation) {
    commands.push(command);
    if (scenario === "stale") throw {status: 409};
    if (scenario === "forbidden") throw {status: 403};
    const result: Receipt = {company: uid, operation, state: "committed"};
    if (command.kind === "account") {
      const row = {...asset, ...command.values, uid: command.previous?.uid ?? "new",
        display_name: command.values.code + " · " + command.values.name};
      config = {...config, accounts: [...config.accounts.filter(item => item.uid !== row.uid), row]};
    } else if (command.kind === "settings") {
      config = {...config, lockedThrough: command.lockedThrough,
        funding: config.funding.map(item => ({...item, account: command.funding[item.uid]}))};
    } else if (command.kind === "archive" || command.kind === "restore") {
      config = {...config, accounts: config.accounts.map(item => item.uid === command.uid
        ? {...item, archivedAt: command.kind === "archive" ? company.today : null} : item)};
    } else if (command.kind === "assign") {
      review = {...review, source: {...review.source, version: 3}, canPost: true, blockers: [],
        rows: review.rows.map((row, i) => ({...row, account: command.rows[i].account,
          tax: row.tax && {...row.tax, ...command.rows[i].tax}}))};
    } else if (command.kind === "post") {
      posted = {...entry, uid: "j2", display_name: "Journal 102", source: undefined,
        original: command.token === "undo" ? entry : undefined};
      result.entry = posted;
    }
    receipts.set(operation, result);
    if (scenario === "incomplete" && command.kind === "post") return {company: uid, operation, state: "committed"};
    if (scenario === "lost-post" && command.kind === "post") throw new Error("Disconnected");
    if (scenario === "lost") throw new Error("Disconnected");
    return result;
  },
  async receipt(uid, operation) {
    log.push({operation});
    const result = receipts.get(operation);
    if (result?.state === "committed" && result.entry) posted = {...entry, ...result.entry, operation};
    return result ?? {company: uid, operation, state: "pending"};
  },
  async report(uid, query) {
    log.push(query);
    const ledger = query.kind === "ledger";
    const empty = query.kind === "exceptions";
    return {company: uid, kind: query.kind, currency: company.currency, snapshot: scenario === "drift" && query.cursor ? "different" : "snapshot",
      generated: "10 December 2026", warnings: [], headings: ["Amount"],
      rows: empty ? [] : [{uid: "example", label: ledger ? "Journal 101" : query.cursor ? "Payable" : "Equipment",
        cells: ["9007199254740993.01"], target: ledger ? {kind: "journal", uid: entry.uid} : {kind: "ledger", account: asset.uid}}],
      totals: empty ? [] : [{uid: "total", label: "Period total", cells: ["9007199254740993.01"]}],
      next: query.cursor || empty ? undefined : "second"};
  },
};
const capabilities = scenario === "denied" ? [] : scenario === "reader" || params.has("editor") ? ["finance.read"]
  : ["finance.read", "finance.post", "finance.configure", "finance.write"];
async function savedRecord(path: string, init: RequestInit) {
  if (init.method !== "GET") throw new Error("Unexpected write to original record");
  if (path.endsWith("/documents/")) return Response.json({items: [], invoice_version: 2});
  if (path !== "/api" + sourcePath({kind, uid: "bill"}).replace(/^\/(finance|inventory)\//, "/$1/v1/") + "/")
    throw new Error("Unexpected request " + path);
  return Response.json({
    uid: "bill", name: "Saved record", display_name: "Saved record", state: kind === "movement" ? "done" : "draft",
    version: 2, kind: "customer", company_name: "North Works", operating_company_uid: "north",
    document_date: company.today, due_date: company.today, currency_code: "GBP", party_name: "Test buyer",
    total: "125.50", net_total: "125.50", tax_total: "0", remaining: "125.50", allocated: "0", payment_status: "unallocated",
    allocations: [], allocations_page_info: {totalItems: 0}, lines: [], postings: [],
    original_document: {uid: "original", filename: "Example.pdf", media_type: "application/pdf"},
    snapshot: {item_name: "Tools", unit_name: "box", source_name: "Warehouse", destination_name: "Workshop"},
    quantity: "1", finance_posted: true, net_value: "125.50",
  });
}
const api = new FinanceApi(savedRecord, [], scenario === "absent" ? undefined : client);
const inventory = new InventoryApi(savedRecord);
const enabled = !!api.accounting && capabilities.includes("finance.read");
const nav = buildFinanceApplication(enabled);
function Fixture() {
  const [path, set] = useState(params.has("editor") ? sourcePath({kind, uid: "bill"})
    : params.has("source") ? link("review", "north", kind, "bill") : "/finance/accounting/" + (params.get("area") ?? "accounts"));
  function navigate(url: string) {
    const resume = () => set(url);
    if (window.dispatchEvent(new CustomEvent("crm:before-navigate", {cancelable: true, detail: {resume}}))) resume();
  }
  return <main data-menu={nav.subApplications.some(section => section.id === "finance.accounting")}
    data-destination={financeDestinationId(path, enabled)}>
    {scenario === "retry" && <button onClick={() => {fail = false;}}>Restore service</button>}
    {scenario==="private" ? <><h1>Employee</h1><PrivateTerms api={personApi} employee={{uid:"employee",state:"active",operating_company_uid:"north"} as WorkforceRecord} /></>
    : params.has("editor") && path.startsWith("/inventory/")
      ? <InventoryWorkspace api={inventory} capabilities={["inventory.read"]} financeEnabled accountingEnabled={enabled}
          salesEnabled={false} path={path} navigate={navigate} />
      : path.startsWith("/finance/accounting") || params.has("editor") ? <FinanceWorkspace api={api} capabilities={capabilities}
      salesEnabled={false} path={path} navigate={navigate} /> : <output>{path}</output>}
  </main>;
}
createRoot(document.getElementById("root")!).render(<StrictMode><Fixture /></StrictMode>);
