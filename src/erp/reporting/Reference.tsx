import { ReferencePicker, type ReferenceFieldProps } from "../ReferencePicker";
import { ROOT, type ReportingApi } from "./api";

export function Reference({ api, resource, match, ...field }: ReferenceFieldProps & {
  api: ReportingApi;
  resource: string;
  match?: Record<string, string>;
}) {
  const path = `${ROOT}/${resource}/`;
  return <ReferencePicker {...field} api={api} path={path} query={{ state: "active" }} match={match}
    detailPath={resource === "definitions" ? path : undefined} />;
}
