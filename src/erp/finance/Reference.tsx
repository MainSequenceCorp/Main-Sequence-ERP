import { ReferencePicker, type ReferenceFieldProps } from "../ReferencePicker";
import { ROOT, type FinanceApi } from "./api";

export function Reference({ api, resource, ...field }: ReferenceFieldProps & { api: FinanceApi; resource: string }) {
  const invoices = resource === "invoices";
  const path = invoices ? `${ROOT}/invoices/` : `${ROOT}/references/${resource}/`;
  return <ReferencePicker {...field} api={api} path={path}
    query={invoices ? { state: "posted" } : undefined}
    detailPath={invoices ? path : resource === "orders" ? `${ROOT}/sales-orders/` : undefined} />;
}
