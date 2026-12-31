/** Finance view models. A released API adapter must validate its wire format,
 * permissions and scope before supplying this interface to the workspace. */
export const reports = {
  ledger: "General ledger", trial: "Trial balance", exceptions: "Integrity checks",
  balance: "Balance sheet", income: "Income statement", receivables: "Receivables aging", payables: "Payables aging",
} as const;
export type ReportKind = keyof typeof reports;
export const destinations = {
  accounts: "Chart of accounts", settings: "Accounting settings", journals: "Journal entries", ...reports,
};
export type Destination = keyof typeof destinations;
export const accountTypes = ["Asset", "Liability", "Equity", "Revenue", "Expense"] as const;
export type AccountType = typeof accountTypes[number];
export type Choice = { uid: string; display_name: string };
export type Company = Choice & { currency: string; today: string; periodStart: string };
export type AccountDraft = {
  code: string; name: string; description: string; type: AccountType; parent: string | null; posting: boolean;
};
export type Account = AccountDraft & Choice & { version: number; archivedAt: string | null };
export type Mapping = Choice & { account: string | null; types: AccountType[]; help: string };
export type Configuration = {
  company: string; accounts: Account[]; version: number; lockedThrough: string | null;
  defaults: Mapping[]; funding: Mapping[];
};
export const sourcePaths = {
  invoice: "/finance/invoices", payment: "/finance/payments", expense: "/finance/employee-expenses",
  movement: "/inventory/movements",
};
export type SourceKind = keyof typeof sourcePaths;
export type SourceKey = { kind: SourceKind; uid: string };
export type Source = SourceKey & { display_name: string; version: number };
export type Assignment = Choice & {
  account: string | null; types: AccountType[]; gross: string;
  tax: null | { amount: string; assigned: string; account: string | null; types: AccountType[]; fullAmountRequired?: boolean };
};
export type Review = {
  company: string; source: Source; currency: string; editable: boolean; rows: Assignment[];
  funding: null | { selected: string | null; options: Choice[] };
  blockers: string[]; entries: Choice[]; canPost: boolean;
};
export type ManualLine = { account: string; amount: string; description: string };
export type Intent =
  | { kind: "adjustment"; uid: string; version: number }
  | { kind: "manual" | "opening"; date: string; description: string; lines: ManualLine[] }
  | { kind: "reverse"; date: string; reason: string; original: string }
  | { kind: "source"; source: SourceKey; version: number };
export type PostedLine = ManualLine & {
  uid: string; ordinal: number; label: string; party?: string; sourceLine?: string; sourceLineUid?: string;
};
type JournalContent = { company: string; date: string; description: string; currency: string; lines: PostedLine[] };
export type Preview = JournalContent & { token: string; expires: string; adjustment?: string };
export type Entry = JournalContent & Choice & {
  actor: string; timestamp: string; operation: string; source?: Source;
  original?: Choice; reversal?: Choice; canReverse: boolean;
};
export type Command =
  | { kind: "account"; previous?: { uid: string; version: number }; values: AccountDraft }
  | { kind: "archive" | "restore"; uid: string; version: number }
  | { kind: "settings"; version: number; lockedThrough: string | null;
      defaults: Record<string, string | null>; funding: Record<string, string | null> }
  | { kind: "assign"; source: SourceKey; version: number; funding: string | null;
      rows: { uid: string; account: string | null; tax?: { account: string | null; assigned: string } }[] }
  | { kind: "post"; token: string };
export type Receipt = { company: string; operation: string } & (
  | { state: "pending" }
  | { state: "rejected" }
  | { state: "committed"; entry?: Choice }
);
export type Period = { from?: string; through: string };
export type Query = Period & { kind: ReportKind; account?: string; comparison?: Period; snapshot?: string; cursor?: string };
export type Target =
  | { kind: "ledger"; account: string }
  | { kind: "journal"; uid: string }
  | { kind: "document"; source: SourceKey };
export type ReportRow = { uid: string; label: string; cells: string[]; target?: Target };
export type Report = {
  company: string; currency: string; kind: ReportKind; snapshot: string; generated: string;
  headings: string[]; rows: ReportRow[]; totals: ReportRow[]; next?: string; warnings: string[];
};
export type Extension = "adjustments" | "assets" | "grants" | "posted-lines";
export function enabledExtension(contracts: readonly string[], area: Extension) {
  const has = (key: string) => contracts.includes("finance." + key + "@v1");
  if (area === "posted-lines") return has("assets") || has("adjustments");
  return has(area === "grants" ? "review" : area);
}
export function explanation(proposal: {reason:string; translations?:Record<string,string>}, locale:string) {
  const messages = proposal.translations;
  return messages?.[locale] || messages?.[locale.split("-")[0]] || proposal.reason;
}
export interface Accounting {
  contracts?: readonly string[];
  extension?<T>(company: string, area: Extension, signal?: AbortSignal, body?: Record<string,unknown>): Promise<T>;
  /** Opaque partition for a single user, environment and connection. */
  readonly sessionKey: string;
  companies(signal: AbortSignal): Promise<Company[]>;
  configuration(company: string, signal: AbortSignal): Promise<Configuration>;
  review(company: string, source: SourceKey, signal: AbortSignal): Promise<Review>;
  journals(company: string, cursor: string | undefined, signal: AbortSignal): Promise<{
    company: string; entries: (Choice & { date: string; description: string })[]; next?: string;
  }>;
  entry(company: string, uid: string, signal: AbortSignal): Promise<Entry>;
  preview(company: string, intent: Intent, signal: AbortSignal): Promise<Preview>;
  submit(company: string, command: Command, operation: string): Promise<Receipt>;
  receipt(company: string, operation: string): Promise<Receipt>;
  report(company: string, query: Query, signal: AbortSignal): Promise<Report>;
}

export function link(area: Destination | "review", company?: string, ...segments: string[]) {
  return ["/finance/accounting", area, ...[company, ...segments].filter(Boolean).map(id => encodeURIComponent(id!))].join("/");
}
export function sourcePath({kind, uid}: SourceKey) {
  if (!Object.hasOwn(sourcePaths, kind) || !uid || /^\.{1,2}$/.test(uid)) throw new Error("Invalid source");
  return sourcePaths[kind] + "/" + encodeURIComponent(uid);
}
export function eligible(account: Account, types: AccountType[]) {
  return account.posting && !account.archivedAt && types.includes(account.type);
}
export function parents(accounts: Account[], type: AccountType, self?: string) {
  const index = new Map(accounts.map(row => [row.uid, row]));
  return accounts.filter(row => {
    if (row.type !== type || row.posting || row.archivedAt) return false;
    const visited = new Set([self]);
    let cursor: Account | undefined = row;
    while (cursor) {
      if (visited.has(cursor.uid) || cursor.archivedAt) return false;
      visited.add(cursor.uid);
      if (!cursor.parent) return true;
      cursor = index.get(cursor.parent);
    }
    return false;
  });
}
export function accountError(accounts: Account[], draft: AccountDraft, self?: string) {
  if (!draft.code.trim() || !draft.name.trim()) return "Enter an account code and name.";
  if (accounts.some(row => row.uid !== self && row.code.trim() === draft.code.trim())) return "That code is already in use.";
  if (draft.parent && !parents(accounts, draft.type, self).some(row => row.uid === draft.parent))
    return "Choose an active group of the same type.";
  if (self && accounts.some(row => row.parent === self && (draft.posting || row.type !== draft.type)))
    return "Move the child accounts before changing this group.";
}
// Validate input only. Never round a draft, compute a tax or derive a report here.
function decimal(value: string) {
  if (!/^-?\d+(?:\.\d+)?$/.test(value)) return;
  const [whole, fraction = ""] = value.split(".");
  return { units: BigInt(whole + fraction), scale: fraction.length };
}
export function balanced(lines: {amount: string}[]) {
  if (lines.length < 2) return false;
  const values = lines.map(line => decimal(line.amount));
  const scale = values.reduce((n, value) => Math.max(n, value?.scale ?? 0), 0);
  let sum = 0n;
  for (const value of values) {
    if (!value?.units) return false;
    sum += value.units * 10n ** BigInt(scale - value.scale);
  }
  return sum === 0n;
}
export function validPreview(preview: Preview, intent: Intent) {
  if (!preview.token || !balanced(preview.lines) || !Number.isFinite(Date.parse(preview.expires))) return false;
  if (intent.kind === "adjustment") return preview.adjustment === intent.uid && !!preview.lines[0].sourceLineUid &&
    preview.lines.every(line => line.sourceLineUid === preview.lines[0].sourceLineUid);
  if (intent.kind === "source") return true;
  if (preview.date !== intent.date) return false;
  if (intent.kind === "reverse") return true;
  return preview.lines.length === intent.lines.length && preview.lines.every((line, index) => {
    const expected = intent.lines[index];
    const actualAmount = decimal(line.amount);
    const expectedAmount = decimal(expected.amount);
    return expected.account === line.account && !!actualAmount && !!expectedAmount &&
      actualAmount.units * 10n ** BigInt(expectedAmount.scale) === expectedAmount.units * 10n ** BigInt(actualAmount.scale);
  });
}
export function taxValid(tax: NonNullable<Assignment["tax"]>) {
  const total = decimal(tax.amount), share = decimal(tax.assigned);
  if (!total || !share || share.units < 0n || total.units < 0n) return false;
  const difference = share.units * 10n ** BigInt(total.scale) - total.units * 10n ** BigInt(share.scale);
  return (tax.fullAmountRequired ? difference === 0n : difference <= 0n)
    && (!share.units || !!tax.account);
}
export function assignmentCommand(review: Review): Command {
  return {
    kind: "assign", source: { kind: review.source.kind, uid: review.source.uid }, version: review.source.version,
    funding: review.funding?.selected ?? null,
    rows: review.rows.map(({uid, account, tax}) => ({uid, account,
      ...(tax && {tax: {account: tax.account, assigned: tax.assigned}})})),
  };
}
export function validPeriod(period: Period) {
  return !!period.through && (period.from === undefined || (!!period.from && period.from <= period.through));
}
export function checkScope<T extends {company: string; currency?: string}>(company: Company, result: T) {
  if (company.uid !== result.company || (result.currency !== undefined && result.currency !== company.currency))
    throw new Error("Scope mismatch");
  return result;
}
