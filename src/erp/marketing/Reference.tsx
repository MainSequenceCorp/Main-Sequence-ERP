import { ReferencePicker, type ReferenceFieldProps } from "../ReferencePicker";
import { ROOT, type MarketingApi } from "./api";

export function Reference({ api, resource, partyUid, ...field }: ReferenceFieldProps & {
  api: MarketingApi;
  resource: string;
  partyUid?: string;
}) {
  const subscribers = resource === "subscribers";
  const path = subscribers ? `${ROOT}/subscribers/` : `${ROOT}/references/${resource}/`;
  return <ReferencePicker {...field} api={api} path={path}
    query={{ ...(subscribers ? { state: "subscribed" } : {}), ...(partyUid ? { party_uid: partyUid } : {}) }}
    detailPath={subscribers || resource === "people" ? path : undefined} />;
}
