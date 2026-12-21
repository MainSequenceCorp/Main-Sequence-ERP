export const documentContract = "finance.document-admission@v1";
export const statementContract = "finance.statement-intake@v1";
export const documentPath = "/api/finance/v1/document-deliveries/";
export const statementPath = "/api/finance/v1/intake/statements/";
export const reviewPath = "/finance/document-reviews";

type Kind = "invoice" | "expense";
export type Scope = { review: true } | { target_kind: Kind; target_uid: string; company: string }
  | { bank_account_uid: string; movement_uid?: string };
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
type Statement = Receipt & {
  contract: typeof statementContract;
  origin: "user_upload";
  bank_account_uid: string;
  movement_uid: string | null;
  movement_version: number | null;
  outcome: string;
  booking_date: string;
  signed_amount: string;
  currency_code: string;
  entry_kind: string;
  page: number;
  row_locator: number;
  reason: string | null;
  candidates: { movement_uid: string; version: number; display_name: string; origin: string;
    page: number | null; row_locator: number | null; booking_date: string; signed_amount: string; currency_code: string }[];
};
export type Item = Document | Statement;
export type IntakePage = { contract: string; items: Item[]; page_index: number; has_next: boolean };
export const contractFor = (scope: Scope) => "bank_account_uid" in scope ? statementContract : documentContract;
export const pathFor = (scope: Scope) => "bank_account_uid" in scope ? statementPath : documentPath;
export const operationPath = (scope: Scope) => "bank_account_uid" in scope
  ? "/api/finance/v1/intake/operations/" : documentPath + "operations/";

export function belongsTo(row: Item, scope: Scope) {
  if (!row?.receipt_uid || !Number.isInteger(row.version) || row.version < 1 ||
      !Array.isArray(row.actions) || !Array.isArray(row.candidates)) return false;
  if ("bank_account_uid" in scope) return row.contract === statementContract && row.origin === "user_upload" &&
    row.bank_account_uid === scope.bank_account_uid && (!scope.movement_uid || row.movement_uid === scope.movement_uid) &&
    row.candidates.every(c => c?.movement_uid && Number.isInteger(c.version) && c.version > 0);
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
  if (result.contract === statementContract) {
    if (row.contract !== statementContract || !result.movement_uid || !result.movement_version ||
        result.booking_date !== row.booking_date || result.signed_amount !== row.signed_amount ||
        result.currency_code !== row.currency_code || result.page !== row.page || result.row_locator !== row.row_locator) return false;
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
