import type { FinanceRecord } from "./api";
import { invoiceFacts } from "./invoice-status";

// The server supplies a single Status column. Keep the three facts together
// in that column on desktop and in the SDK's stacked row on phones.
export function invoiceStatusCell(record: FinanceRecord) {
  return <dl className="finance-status-cell">
    {invoiceFacts(record).map(({ label, value }) =>
      <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
  </dl>;
}
