export const documentContract = "finance.document-admission@v1";
export const statementContract = "finance.statement-intake@v1";
export const exportContract = "finance.export-intake@v1";
export const documentPath = "/api/finance/v1/document-deliveries/";
export const statementPath = "/api/finance/v1/intake/statements/";
export const exportPath = "/api/finance/v1/intake/exports/";
export const reviewPath = "/finance/document-reviews";

type Kind = "invoice" | "expense";
export type Scope = { review: true } | { target_kind: Kind; target_uid: string; company: string }
  | { bank_account_uid: string; movement_uid?: string; source?: "export" };
export type Action = "link" | "separate" | "defer";
type Receipt = { receipt_uid: string; version: number; actions: Action[] };
type Document = Receipt & {
  contract: typeof documentContract;
  source: "inbox" | "drive";
  operating_company_uid: string;
  operating_company_display_name: string;
  reference: string | null;
  status: string;
  original_confirmed: boolean;
  occurred_at: string | null;
  target_kind: Kind | null;
  target_uid: string | null;
  target_version: number | null;
  differences: string[];
  candidates: { target_kind: Kind; target_uid: string; version: number; display_name: string }[];
};
type BankEntry = Receipt & {
  origin: "user_upload";
  bank_account_uid: string;
  movement_uid: string | null;
  movement_version: number | null;
  outcome: string;
  booking_date: string;
  signed_amount: string;
  currency_code: string;
  entry_kind: string;
  row_locator: number;
  reason: string | null;
  candidates: { movement_uid: string; version: number; display_name: string; origin: string;
    page: number | null; row_locator: number | null; booking_date: string; signed_amount: string; currency_code: string }[];
};
type Statement = BankEntry & { contract: typeof statementContract; page: number };
type ExportEntry = BankEntry & {
  contract: typeof exportContract;
  coverage: "partial";
  account_kind: "bank" | "credit_card";
  evidence_uid: string | null;
} & (
  | { source_format: "csv"; csv_record: number; json_pointer: null }
  | { source_format: "json"; csv_record: null; json_pointer: string | null }
);
export type Item = Document | Statement | ExportEntry;
export type IntakePage = { contract: string; items: Item[]; page_index: number; has_next: boolean };
export function contractFor(scope: Scope) {
  if (!("bank_account_uid" in scope)) return documentContract;
  return scope.source === "export" ? exportContract : statementContract;
}
export function pathFor(scope: Scope) {
  if (!("bank_account_uid" in scope)) return documentPath;
  return scope.source === "export" ? exportPath : statementPath;
}
export function queryFor(scope: Scope) {
  if ("bank_account_uid" in scope) return { bank_account_uid: scope.bank_account_uid, movement_uid: scope.movement_uid };
  if ("target_uid" in scope) return { target_uid: scope.target_uid, target_kind: scope.target_kind };
  return { review: true };
}
export const operationPath = (scope: Scope) => "bank_account_uid" in scope
  ? "/api/finance/v1/intake/operations/" : documentPath + "operations/";

const positive = (n: number) => Number.isSafeInteger(n) && n > 0;
const exportOrdinal = (n: number) => positive(n) && n <= 2_147_483_647;
function validExport(row: ExportEntry) {
  if (row.coverage !== "partial" || "page" in row || !exportOrdinal(row.row_locator) ||
      (row.account_kind !== "bank" && row.account_kind !== "credit_card") ||
      (row.evidence_uid !== null && (typeof row.evidence_uid !== "string" || !row.evidence_uid.trim()))) return false;
  if (row.source_format === "csv") return exportOrdinal(row.csv_record) && row.json_pointer === null;
  if (row.source_format !== "json" || row.csv_record !== null) return false;
  const pointer = row.json_pointer;
  // Only the submitter receives the original path. Never synthesize one from the ordinal.
  if (row.evidence_uid === null) return pointer === null;
  return typeof pointer === "string" && pointer.length <= 1024 && Array.from(pointer).length <= 512 &&
    pointer.startsWith("/") && !/[\x00-\x1f\x7f-\x9f]|~(?![01])/.test(pointer) &&
    /\/(0|[1-9]\d*)$/.test(pointer);
}

export function exportCitation(row: ExportEntry) {
  if (row.source_format === "csv") return "CSV record " + row.csv_record;
  return row.json_pointer === null ? "JSON entry " + row.row_locator + " · Location private" : "JSON path " + row.json_pointer;
}

export function belongsTo(row: Item, scope: Scope) {
  if (!row?.receipt_uid || !Number.isInteger(row.version) || row.version < 1 ||
      !Array.isArray(row.actions) || !Array.isArray(row.candidates)) return false;
  if ("bank_account_uid" in scope) {
    if (row.contract === documentContract || row.contract !== contractFor(scope)) return false;
    return row.origin === "user_upload" && row.bank_account_uid === scope.bank_account_uid &&
      (!scope.movement_uid || row.movement_uid === scope.movement_uid) &&
      (row.contract === exportContract ? validExport(row) : positive(row.page) && positive(row.row_locator)) &&
      row.candidates.every(c => c?.movement_uid && positive(c.version));
  }
  return row.contract === documentContract && !!row.operating_company_uid &&
    (row.source === "inbox" || row.source === "drive") && Array.isArray(row.differences) &&
    row.candidates.every(c => c?.target_uid && (c.target_kind === "expense" || c.target_kind === "invoice") &&
      Number.isInteger(c.version) && c.version > 0) &&
    ("review" in scope || (row.target_kind === scope.target_kind && row.target_uid === scope.target_uid &&
      row.operating_company_uid === scope.company));
}

export function validatePage(data: IntakePage, scope: Scope, page: number) {
  if (data?.contract !== contractFor(scope) || data.page_index !== page || typeof data.has_next !== "boolean" ||
      !Array.isArray(data.items) || data.items.length > 25 || data.items.some(row => !belongsTo(row, scope)) ||
      new Set(data.items.map(row => row.receipt_uid)).size !== data.items.length) {
    throw new Error("Cannot verify the requested records.");
  }
  return data;
}

export function choices(row: Item) {
  const options = row.contract === documentContract
    ? row.candidates.map(c => ({ value: c.target_uid, label: c.display_name,
        subtitle: c.target_kind === "expense" ? "Employee expense" : "Supplier bill",
        fields: { target_kind: c.target_kind, target_uid: c.target_uid, expected_target_version: c.version } }))
    : row.candidates.map(c => ({ value: c.movement_uid, label: c.display_name,
        subtitle: [c.booking_date, c.signed_amount + " " + c.currency_code,
          c.origin === "user_upload" && c.page && c.row_locator ? "Page " + c.page + ", row " + c.row_locator : ""]
          .filter(Boolean).join(" · "),
        fields: { movement_uid: c.movement_uid, expected_movement_version: c.version } }));
  // Two equal charges may be real. Never offer indistinguishable link choices.
  return options.filter(o => o.value && o.label?.trim() && o.label !== o.value &&
    options.every(other => other === o || (other.value !== o.value &&
      (other.label !== o.label || other.subtitle !== o.subtitle))));
}

export function confirmed(row: Item, result: Item, scope: Scope, action: Action, target: string) {
  if (!belongsTo(result, scope) || row.receipt_uid !== result.receipt_uid || result.version !== row.version + 1) return false;
  if (result.contract !== documentContract) {
    if (row.contract !== result.contract || !result.movement_uid || !result.movement_version ||
        result.booking_date !== row.booking_date || result.signed_amount !== row.signed_amount ||
        result.currency_code !== row.currency_code || result.entry_kind !== row.entry_kind ||
        result.row_locator !== row.row_locator) return false;
    if (result.contract === exportContract) {
      if (row.contract !== exportContract || result.source_format !== row.source_format ||
          result.csv_record !== row.csv_record || result.json_pointer !== row.json_pointer ||
          result.evidence_uid !== row.evidence_uid || result.account_kind !== row.account_kind) return false;
    } else if (row.contract !== statementContract || result.page !== row.page) return false;
    return action === "link"
      ? result.outcome === "linked" && result.movement_uid === target &&
        row.candidates.some(c => c.movement_uid === target && c.version === result.movement_version)
      : action === "separate" && result.outcome === "separate" && result.movement_version === 1;
  }
  if (row.contract !== documentContract || result.operating_company_uid !== row.operating_company_uid ||
      result.source !== row.source) return false;
  if (action === "defer") return result.status === "deferred" && !result.target_uid;
  if (!result.target_uid || !result.target_version || !result.target_kind) return false;
  return action === "link" ? result.status === "linked" && result.target_uid === target &&
    row.candidates.some(c => c.target_uid === target && c.target_kind === result.target_kind)
    : result.status === "separate";
}
