import { ReferencePicker, type ReferenceFieldProps } from "../ReferencePicker";
import { ROOT, type PeopleApi } from "./api";

export function Reference({ api, resource, companyUid, ...field }: ReferenceFieldProps & {
  api: PeopleApi;
  resource: string;
  companyUid?: string;
}) {
  return <ReferencePicker {...field} api={api} path={`${ROOT}/references/${resource}/`}
    query={companyUid ? { operating_company_uid: companyUid } : undefined}
    detailPath={resource === "employees" || resource === "departments" ? `${ROOT}/${resource}/` : undefined} />;
}
