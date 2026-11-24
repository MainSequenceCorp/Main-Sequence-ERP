import { ReferencePicker, type ReferenceFieldProps } from "../ReferencePicker";
import { ROOT, type CommerceApi } from "./api";

function unavailableService(row: Record<string, unknown>) {
  return row.kind !== "service" || row.saleable === false;
}

export function Reference({ api, resource, match, ...field }: ReferenceFieldProps & {
  api: CommerceApi;
  resource: string;
  match?: Record<string, string>;
}) {
  return <ReferencePicker {...field} api={api} path={`${ROOT}/references/${resource}/`} match={match}
    detailPath={resource === "sites" ? `${ROOT}/sites/` : undefined}
    disableChoice={resource === "items" ? unavailableService : undefined} />;
}
