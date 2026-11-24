import { ReferencePicker, type ReferenceFieldProps } from "../ReferencePicker";
import { ROOT, type PurchasingApi } from "./api";

function unavailablePurchase(row: Record<string, unknown>) {
  return row.purchasable === false;
}

export function Reference({ api, resource, match, ...field }: ReferenceFieldProps & {
  api: PurchasingApi;
  resource: string;
  match?: Record<string, string>;
}) {
  return <ReferencePicker {...field} api={api} path={`${ROOT}/references/${resource}/`} match={match}
    disableChoice={resource === "items" ? unavailablePurchase : undefined} />;
}
