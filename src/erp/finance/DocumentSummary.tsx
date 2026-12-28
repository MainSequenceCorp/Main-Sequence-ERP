import type { ReactNode } from "react";
import { ReadOnlyField } from "../FormField";
import { normalizeDisplayName } from "../reference-display";
import { SupplierLink } from "./SupplierLink";
import { invoiceFacts } from "./invoice-status";
import type { FinanceRecord } from "./api";

export function documentTitle(record: FinanceRecord, invoice: boolean) {
  const snapshot = record.snapshot as { supplier_reference?: unknown } | undefined;
  const supplierNumber = invoice && record.kind === "vendor" && normalizeDisplayName(snapshot?.supplier_reference);
  const kind = record.kind === "vendor"
    ? invoice ? "Vendor bill" : "Vendor payment"
    : invoice ? "Customer invoice" : "Customer receipt";
  return kind + " " + (supplierNumber || record.name);
}

function statusLabel(status: string) {
  return status.replaceAll("_", " ").replace(/^./, first => first.toUpperCase());
}

interface SummaryProps {
  record: FinanceRecord;
  invoice: boolean;
}

export function DocumentSummary({ record, invoice, children, navigate, totalsPending, automaticPosting, postingFeedback }: SummaryProps & {
  children?: ReactNode; navigate: (path: string) => void; totalsPending: boolean;
  automaticPosting?: boolean; postingFeedback?: string;
}) {
  const vendor = record.kind === "vendor";
  const stateHelp = record.state === "draft"
    ? "This draft hasn’t been recorded in the company’s accounts yet. Recording it locks the financial terms."
    : record.state === "void"
      ? "This record was cancelled. Finance keeps its history and reverses any entries already made."
      : "This record is in the company’s accounts. Its financial terms are locked. Payment is tracked separately.";
  return <section className="finance-overview" aria-label="Record summary">
    <div className="finance-overview__title">
      <h1>{documentTitle(record, invoice)}</h1>
      {children}
    </div>
    {postingFeedback && <p role="status">{postingFeedback}</p>}
    <div className={invoice ? "finance-facts finance-invoice-facts" : "finance-facts finance-overview__facts"}>
      {vendor
        ? <ReadOnlyField label="Supplier"
            value={<SupplierLink uid={record.party_uid} name={record.party_name} navigate={navigate} />}
            help={record.party_uid ? "Select the supplier’s name to open Business Directory." : "This record has no linked supplier."} />
        : <ReadOnlyField label="Customer" value={record.party_name} help="The business or person named on the saved record." />}
      <ReadOnlyField label="Operating company" value={record.company_name}
        help="The company that keeps this record in its accounts." />
      {!invoice && <>
        <ReadOnlyField label="Payment status" value={statusLabel(record.state)} help={stateHelp} />
        <ReadOnlyField label="Allocation status" value={statusLabel(record.payment_status)}
          help="Shows whether this payment has been applied to invoices or bills in full, in part or not at all." />
      </>}
      <ReadOnlyField label="Total" value={totalsPending ? "—" : record.total + " " + record.currency_code}
        help={totalsPending ? "Save changes to recalculate the total." : invoice ? "The amount including tax." : "The full amount of the recorded payment."} />
      <ReadOnlyField label={invoice ? "Balance in Finance" : "Unallocated amount"} value={totalsPending ? "—" : record.remaining + " " + record.currency_code}
        help={totalsPending ? "Save changes to recalculate the balance." : invoice ? "The balance after applying recorded payments. A recent charge may still be missing from Finance." : "The amount still available to apply to bills or invoices."} />
    </div>
    {invoice && <div className={automaticPosting === undefined ? "finance-facts" : "finance-facts finance-invoice-facts"}>
      {invoiceFacts(record).map(field => <ReadOnlyField key={field.label} {...field} />)}
      {automaticPosting !== undefined && <ReadOnlyField label="Automatic posting" value={automaticPosting ? "On" : "Off"}
        help="The current rule for new bills from this source. You can post this draft manually without changing the rule." />}
    </div>}
  </section>;
}

function LineAmounts({ amounts }: { amounts: Pick<FinanceRecord, "net_total" | "tax_total"> & { total?: string } }) {
  return <>
    <td><span aria-hidden="true">Net</span>{amounts.net_total ?? "—"}</td>
    <td><span aria-hidden="true">Tax</span>{amounts.tax_total ?? "—"}</td>
    <td><span aria-hidden="true">Total</span>{amounts.total ?? "—"}</td>
  </>;
}

export function SavedTerms({ record, invoice }: SummaryProps) {
  return <section className="finance-saved" aria-label="Saved financial terms">
    <div className="finance-facts">
      <ReadOnlyField label="Reference" value={record.name} help="The reference used to find this record in Finance." />
      <ReadOnlyField label="Document date" value={record.document_date} help="The date on the saved document." />
      {invoice
        ? <ReadOnlyField label="Due date" value={record.due_date || "Not specified"} help="The payment deadline, if one was supplied." />
        : <ReadOnlyField label="External reference" value={record.external_reference || "Not specified"} help="The reference on the bank entry or receipt." />}
      {record.notes && <ReadOnlyField label="Notes" value={record.notes} help="Additional details saved with the record." />}
    </div>
    {invoice && <table className="finance-saved__lines">
      <caption>Invoice lines ({record.currency_code})</caption>
      <thead><tr>
        <th scope="col">Description</th>
        <th scope="col">Net</th>
        <th scope="col">Tax</th>
        <th scope="col">Total</th>
      </tr></thead>
      <tbody>{record.lines.map((line, index) => <tr key={index}>
        <th scope="row">
          {line.description}
          <div className="finance-saved__basis">
            {line.quantity != null && <span>Quantity {line.quantity}</span>}
            {line.unit_price != null && <span>Unit price {line.unit_price}</span>}
            {line.line_amount != null && <span>Printed line amount {line.line_amount}
              {line.amount_basis === "gross" ? " including tax" : line.amount_basis === "net" ? " before tax" : ""}</span>}
            {Number(line.discount) > 0 && <span>Discount {line.discount}%{line.line_amount != null && " included"}</span>}
            <span>Tax rate {line.tax_rate}%</span>
          </div>
        </th>
        <LineAmounts amounts={line} />
      </tr>)}</tbody>
      <tfoot><tr>
        <th scope="row">Total ({record.currency_code})</th>
        <LineAmounts amounts={record} />
      </tr></tfoot>
    </table>}
  </section>;
}
