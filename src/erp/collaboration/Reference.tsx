import { ReferencePicker, type ReferenceFieldProps } from "../ReferencePicker";
import { ROOT, type CollaborationApi } from "./api";

export function Reference({ api, resource, companyUid, ...field }: ReferenceFieldProps & {
  api: CollaborationApi;
  resource: string;
  companyUid?: string;
}) {
  const path = `${ROOT}/references/${resource}/`;
  return <ReferencePicker {...field} api={api} path={path}
    detailPath={resource === "projects" ? path : undefined}
    query={companyUid ? { operating_company_uid: companyUid } : undefined} />;
}
