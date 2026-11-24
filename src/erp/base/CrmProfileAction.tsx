import { useEffect, useState } from "react";
import { Button } from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationCard } from "@dev-mainsequence/command-center-sdk/layout";
import { BaseApi, type BaseRecord } from "./api";

export function CrmProfileAction({ api, record, navigate, reload }: { reload: () => void; api: BaseApi; record: BaseRecord; navigate: (path: string) => void }) {
  const [access, setAccess] = useState<{ enabled: boolean; can_adopt: boolean } | null>(null);
  const [pending, setPending] = useState(false), [error, setError] = useState("");
  useEffect(() => { const controller = new AbortController();
    void api.request<{ enabled: boolean; can_adopt: boolean }>({ path: "/api/crm/v1/directory-adoption/", signal: controller.signal }).then(setAccess).catch(() => setAccess(null));
    return () => controller.abort();
  }, [api]);
  useEffect(() => setError(""), [record.uid, record.version]);
  if (!access?.enabled) return null;
  const resource = record.kind === "person" ? "contacts" : "companies";
  const linked = Boolean((record.consumers as Record<string, unknown> | undefined)?.crm);
  const adopt = async () => { if (pending) return; setPending(true); setError("");
    try { const profile = await api.request<{ uid: string }>({ method: "POST", path: `/api/crm/v1/${resource}/adopt/`, body: { party_uid: record.uid, expected_party_version: record.version } }); navigate(`/${resource}/${profile.uid}`); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "The CRM profile could not be created. Reload the record before retrying."); }
    finally { setPending(false); }
  };
  if (!linked && (!access.can_adopt || record.archived_at)) return null;
  return <ApplicationCard header={<h2>CRM profile</h2>}>
    <p>{linked ? "This identity is also used in CRM." : "Add a CRM profile to manage sales activity for this person or business entity."}</p>
    {error && <><p role="alert">{error}</p><Button onClick={reload}>Reload saved record</Button></>}
    <Button pending={pending} disabled={Boolean(error)} onClick={() => linked ? navigate(`/${resource}/${record.uid}`) : void adopt()}>{linked ? "Open CRM profile" : "Add to CRM"}</Button>
  </ApplicationCard>;
}
