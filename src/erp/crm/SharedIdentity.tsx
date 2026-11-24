import { useEffect, useState } from "react";
import { Button } from "@dev-mainsequence/command-center-sdk/controls";
import { partyDirectories } from "../base/directory-routes";
import { API_ROOT, type CrmApi } from "./api";

export function SharedIdentityLink({ api, resource, uid, navigate }: {
  api: CrmApi; resource: "contacts" | "companies"; uid: string; navigate: (path: string) => void;
}) {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => { const controller = new AbortController();
    void api.request<{ enabled: boolean }>({ path: `${API_ROOT}/directory-adoption/`, signal: controller.signal }).then(result => setEnabled(result.enabled)).catch(() => setEnabled(false));
    return () => controller.abort();
  }, [api]);
  const directory = resource === "contacts" ? partyDirectories.people : partyDirectories["business-entities"];
  return enabled ? <Button onClick={() => navigate(`${directory.path}/${encodeURIComponent(uid)}`)}>Open shared identity</Button> : null;
}
