import { ReferencePicker, type ReferenceFieldProps } from "../ReferencePicker";
import { ROOT, type ProjectsApi } from "./api";

export function Reference({ api, resource, ...field }: ReferenceFieldProps & { api: ProjectsApi; resource: string }) {
  const projects = resource === "projects";
  const path = projects ? `${ROOT}/projects/` : `${ROOT}/references/${resource}/`;
  return <ReferencePicker {...field} api={api} path={path}
    detailPath={projects ? path : resource === "orders" ? `${ROOT}/sales-orders/` : undefined} />;
}
