import { ReferencePicker, type ReferenceFieldProps } from "../ReferencePicker";
import { ROOT, type SalesApi } from "./api";

function unavailableSale(row: Record<string, unknown>) {
  return row.saleable === false;
}

export function Reference({ api, resource, ...field }: ReferenceFieldProps & { api: SalesApi; resource: string }) {
  return <ReferencePicker {...field} api={api} path={`${ROOT}/references/${resource}/`}
    disableChoice={resource === "items" ? unavailableSale : undefined} />;
}
