import { defineResourceApplication, type ResourceColumnDefinition } from "@dev-mainsequence/command-center-sdk/resource";
import { ResourceIconLabelCell, ResourceStatusCell } from "@dev-mainsequence/command-center-sdk/views";
import { normalizeDisplayName } from "../reference-display";
import { ROOT, type FinanceApi } from "./api";
import type { Movement, Submitted, Transaction } from "./BankReconciliation";

export const movementPageSize = 25;

function bookingColumns<T>(transaction: (item: T) => Partial<Transaction> | undefined,
  status: (item: T) => string | undefined): ResourceColumnDefinition<T>[] {
  return [
    { id: "description", header: "Transaction", importance: "primary", renderCell(item) {
      const row = transaction(item);
      const party = normalizeDisplayName(row?.counterparty_name);
      const memo = normalizeDisplayName(row?.remittance_text) ?? normalizeDisplayName(row?.structured_reference);
      const fallback = row?.signed_amount?.startsWith("-") ? "Outgoing payment" : "Incoming payment";
      return <div className="finance-booking-label">
        <ResourceIconLabelCell label={party ?? memo ?? (row?.signed_amount ? fallback : "Transaction")}
          meta={party && memo !== party ? memo : undefined} />
      </div>;
    } },
    { id: "date", header: "Booking date", importance: "secondary", renderCell(item) {
      const date = transaction(item)?.booking_date;
      return date ? <time dateTime={date}>{date}</time> : "Pending";
    } },
    { id: "status", header: "Status", importance: "secondary", renderCell(item) {
      const state = status(item) ?? "needs_review";
      const label = state.replaceAll("_", " ");
      return <ResourceStatusCell label={label.charAt(0).toUpperCase() + label.slice(1)}
        tone={state === "reconciled" ? "success" : state === "needs_review" || state === "unmatched" ? "warning" : "neutral"} />;
    } },
    { id: "amount", header: "Amount", importance: "secondary", renderCell(item) {
      const row = transaction(item);
      if (!row?.signed_amount || !row.currency_code) return "—";
      return <span className="finance-booking-amount">{row.signed_amount} {row.currency_code}</span>;
    } },
  ];
}

export function submittedList(read: (signal?: AbortSignal) => Promise<{ items: Submitted[] }>) {
  return defineResourceApplication<Submitted, string>({
    id: "bank-review", label: "Transactions to review", itemLabel: "to review",
    getId: item => JSON.stringify([item.binding, item.reference]),
    columns: bookingColumns(item => item.evidence.transaction, item => item.evidence.transaction?.booking_status),
    adapter: {
      async list({ pageIndex, pageSize, signal }) {
        const queue = (await read(signal)).items.filter(item => item.kind === "resolve");
        const start = pageIndex * pageSize;
        return { items: queue.slice(start, start + pageSize), pageInfo: {
          pageIndex, pageSize, totalItems: queue.length,
          hasPreviousPage: pageIndex > 0, hasNextPage: start + pageSize < queue.length,
        } };
      },
    },
  });
}

export async function readMovementPage(api: FinanceApi, account: string, pageIndex: number, signal?: AbortSignal) {
  const { items } = await api.request<{ items: Movement[] }>({
    path: ROOT + "/bank-movements/", query: { bank_account_uid: account, page_index: pageIndex }, signal,
  });
  if (items.length > movementPageSize || items.some(item => item.bank_account_uid !== account || !item.uid)
      || new Set(items.map(item => item.uid)).size !== items.length) {
    throw new Error("Could not verify movements for the selected bank account. Refresh the list.");
  }
  return items;
}

export function movementList(api: FinanceApi, account: string) {
  return defineResourceApplication<Movement, string>({
    id: "bank-saved", label: "Saved movements", itemLabel: "loaded",
    description: "Select a movement to review it or check a payment.",
    getId: item => item.uid,
    columns: bookingColumns(item => ({ ...item.evidence, booking_date: item.booking_date,
      signed_amount: item.signed_amount, currency_code: item.currency_code }), item => item.state),
    adapter: {
      async list({ pageIndex, pageSize, signal }) {
        const items = account ? await readMovementPage(api, account, pageIndex, signal) : [];
        // Finance supplies pages without totals. Check the boundary before enabling
        // open-ended SDK pagination, including an exact multiple of 25.
        const next = items.length === pageSize && !signal?.aborted
          ? await readMovementPage(api, account, pageIndex + 1, signal) : [];
        return { items, pageInfo: { pageIndex, pageSize,
          totalItems: pageIndex * pageSize + items.length + next.length,
          hasNextPage: next.length > 0, hasPreviousPage: pageIndex > 0 } };
      },
    },
  });
}
