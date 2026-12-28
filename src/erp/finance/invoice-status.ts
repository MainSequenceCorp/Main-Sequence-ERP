import type { FinanceRecord } from "./api";

type InvoiceFacts = Pick<FinanceRecord, "state" | "total" | "allocated"> &
  Partial<Pick<FinanceRecord, "remaining" | "payment_status" | "collection_method">>;

// Use the same decimal precision for allocations and bank reconciliation.
export function amountUnits(value: unknown) {
  if (typeof value !== "string" || !/^(?:0|[1-9]\d{0,17})(?:\.\d{1,12})?$/.test(value)) return null;
  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole + fraction.padEnd(12, "0"));
}

export function accountingStatus(state: string) {
  switch (state) {
    case "draft": return "Draft";
    case "posted": return "Posted";
    case "void": return "Void";
    default: return "Unknown";
  }
}

// A collection instruction is independent of payment and of automatic posting.
// Older Finance reads omit this field. Do not infer it from other invoice data.
export function collectionMethod(method: unknown) {
  switch (method) {
    case "automatic_charge": return "Automatic charge";
    case "direct_debit": return "Direct debit";
    case "bank_transfer": return "Bank transfer";
    case "card": return "Card";
    case "cash": return "Cash";
    default: return "Not recorded";
  }
}

type ReviewBill = Pick<FinanceRecord, "uid" | "operating_company_uid" | "version" | "kind" | "state" |
  "invoice_file" | "collection_method" | "collection_method_source" | "collection_method_version">;

// Missing fields indicate an older receiver. Version zero distinguishes an
// undecided bill from one where an operator deliberately cleared the value.
export function canReviewCollection(bill: ReviewBill, canWrite: boolean) {
  return canWrite && bill.kind === "vendor" && ["draft", "posted"].includes(bill.state) &&
    !!bill.operating_company_uid && !!bill.uid && Number.isSafeInteger(bill.version) && bill.version > 0 &&
    bill.invoice_file?.media_type === "application/pdf" && !!bill.invoice_file.sha256 &&
    bill.collection_method === null && bill.collection_method_source === null && bill.collection_method_version === 0;
}

export function collectionPreview(bill: ReviewBill, requestUid: string) {
  return { action: "backfill", request_uid: requestUid, operating_company_uid: bill.operating_company_uid,
    expected_invoice_version: bill.version, expected_version: bill.collection_method_version, execute: false };
}

export function proposedCollection(bill: ReviewBill, result: Record<string, unknown>) {
  if (result.status !== "ready" || result.invoice_uid !== bill.uid || result.invoice_version !== bill.version ||
      result.collection_method_version !== bill.collection_method_version || result.collection_method !== null ||
      result.collection_method_source !== null) return null;
  const label = collectionMethod(result.proposed_method);
  return label === "Not recorded" ? null : label;
}

export function paymentConfirmation(invoice: InvoiceFacts) {
  if (invoice.state === "void") return "Not applicable";
  const total = amountUnits(invoice.total);
  const applied = amountUnits(invoice.allocated);
  const unknown = "Payment unconfirmed";
  if (invoice.state !== "posted" || total === null || applied === null ||
      applied <= 0n || applied > total) return unknown;

  // List rows contain the active allocation total. Detail reads also carry
  // a balance and allocation status. Never confirm conflicting figures.
  const full = applied === total;
  if (invoice.remaining !== undefined && amountUnits(invoice.remaining) !== total - applied) return unknown;
  if (invoice.payment_status !== undefined && invoice.payment_status !== (full ? "paid" : "partial")) return unknown;
  return full ? "Paid" : "Partially paid";
}

export function invoiceFacts(invoice: InvoiceFacts) {
  const method = collectionMethod(invoice.collection_method);
  const payment = paymentConfirmation(invoice);
  return [
    { label: "Accounting status", value: accountingStatus(invoice.state),
      help: "Draft means the document can still change. Posted means it is in the accounts. Void means it was cancelled." },
    { label: "Collection method", value: method,
      help: method === "Not recorded"
        ? "Check the invoice for payment instructions. Finance has no method on file."
        : method === "Automatic charge"
          ? "An automatic charge is expected. Payment confirmation shows whether Finance has recorded a payment."
          : "How payment is expected to be collected. Payment confirmation shows recorded payments." },
    { label: "Payment confirmation", value: payment,
      help: payment === "Payment unconfirmed" ? "Finance can’t confirm payment yet. A recent charge may still be missing from the records."
        : payment === "Not applicable" ? "The document was cancelled."
        : payment === "Paid" ? "Recorded payments cover the full amount."
        : "Recorded payments cover part of the total. The rest is unconfirmed." },
  ];
}
