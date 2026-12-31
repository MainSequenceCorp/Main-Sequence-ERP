import type { FinanceApi } from "../api";
import {enabledExtension, type Accounting, type Choice, type Receipt} from "./model";

export const accountingContract = "finance.accounting@v1";
const root = "/api/finance/v1/accounting/";
const id = (value: string) => {
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value)) throw new Error("Invalid accounting record.");
  return encodeURIComponent(value);
};
function reference(row: Choice) {
  id(row.uid);
  if (!row.display_name?.trim()) throw new Error("Missing record label.");
}
function receipt(value: Receipt, company: string, operation: string): Receipt {
  if (value.company !== company || value.operation !== operation ||
      !["committed", "rejected", "pending"].includes(value.state)) throw new Error("Unconfirmed operation.");
  if (value.state === "committed" && value.entry) reference(value.entry);
  return value;
}

export function accountingClient(api: Pick<FinanceApi, "request" | "contracts">, session?: string): Accounting | undefined {
  if (!api.contracts.includes(accountingContract) || !session) return;
  const path = (company: string, suffix: string) => root + id(company) + "/" + suffix + "/";
  return {
    sessionKey: session,
    contracts: api.contracts,
    async extension(company, area, signal, body) {
      if (!enabledExtension(api.contracts, area)) throw new Error("Unsupported operation.");
      return api.request({path: path(company,area), method:body ? "POST" : "GET", signal, body});
    },
    async companies(signal) {
      const rows = await api.request<Awaited<ReturnType<Accounting["companies"]>>>({path: root + "companies/", signal});
      rows.forEach(reference);
      return rows;
    },
    async configuration(company, signal) {
      const result = await api.request<Awaited<ReturnType<Accounting["configuration"]>>>({path: path(company,"configuration"),signal});
      result.accounts.forEach(reference);
      result.funding.forEach(reference);
      if (new Set(result.accounts.map(a => a.uid)).size !== result.accounts.length) throw new Error("Duplicate accounts.");
      return result;
    },
    review: (company, source, signal) => api.request({path: path(company,"sources/" + source.kind + "/" + id(source.uid)),signal}),
    journals: (company, cursor, signal) => api.request({path: path(company,"journals"),query: cursor ? {cursor} : undefined,signal}),
    entry: (company, uid, signal) => api.request({path: path(company,"journals/" + id(uid)),signal}),
    preview: (company, body, signal) => api.request({path: path(company,"preview"),method:"POST",body,signal}),
    async submit(company, command, operation) {
      const result = await api.request<Receipt>({path: path(company,"commands"),method:"POST",body:{operation,command}});
      return receipt(result,company,operation);
    },
    async receipt(company,operation) {
      const result = await api.request<Receipt>({path:path(company,"receipts/" + id(operation))});
      return receipt(result,company,operation);
    },
    report: (company, body, signal) => api.request({path: path(company,"reports"),method:"POST",body,signal}),
  };
}
