import { ReferencePicker, type ReferenceFieldProps } from "../ReferencePicker";
import { ROOT, type ManufacturingApi } from "./api";

function unavailableProduct(row: Record<string, unknown>) {
  return row.kind !== "product";
}

export function Reference({ api, resource, match, ...field }: ReferenceFieldProps & {
  api: ManufacturingApi;
  resource: string;
  match?: Record<string, string>;
}) {
  return <ReferencePicker {...field} api={api} path={`${ROOT}/references/${resource}/`} match={match}
    detailPath={resource === "boms" ? `${ROOT}/boms/` : undefined}
    disableChoice={resource === "items" ? unavailableProduct : undefined} />;
}
