import { ReferencePicker, type ReferenceFieldProps } from "../ReferencePicker";
import { ROOT, type InventoryApi } from "./api";

export function Reference({ api, resource, companyUid, ...field }: ReferenceFieldProps & {
  api: InventoryApi;
  resource: string;
  companyUid?: string;
}) {
  const inventoryRecord = resource === "locations" || resource === "stock-items";
  const path = inventoryRecord ? `${ROOT}/${resource}/` : `${ROOT}/references/${resource}/`;
  return <ReferencePicker {...field} api={api} path={path}
    query={companyUid ? { operating_company_uid: companyUid } : undefined}
    detailPath={inventoryRecord || resource === "orders" ? path : undefined} />;
}
