import { useEffect, useState } from "react";
import { Button } from "@dev-mainsequence/command-center-sdk/controls";
import { API_ROOT, type CrmApi } from "./api";

export function SharedIdentityLink({ api, uid, navigate }: { api: CrmApi; uid: string; navigate: (path: string) => void }) {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => { const controller = new AbortController();
    void api.request<{ enabled: boolean }>({ path: `${API_ROOT}/directory-adoption/`, signal: controller.signal }).then(result => setEnabled(result.enabled)).catch(() => setEnabled(false));
    return () => controller.abort();
  }, [api]);
  return enabled ? <Button onClick={() => navigate(`/directory/parties/${uid}`)}>Open shared identity</Button> : null;
}
