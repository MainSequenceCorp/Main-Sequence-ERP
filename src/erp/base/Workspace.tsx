import { useEffect, useMemo, useState } from "react";
import { ApplicationPage } from "@dev-mainsequence/command-center-sdk/layout";
import { ResourceListPage } from "@dev-mainsequence/command-center-sdk/views";
import { BaseApi, type ResourceInfo } from "./api";
import { Editor } from "./Editor";

export function DirectoryWorkspace({ api, resources, path, navigate, crmApi }: {
  api: BaseApi; crmApi?: BaseApi; resources: ResourceInfo[]; path: string; navigate: (path: string) => void;
}) {
  const parts = path.split("/").filter(Boolean);
  const requested = resources.find(resource => resource.key === parts[1]);
  const info = requested ?? resources.find(resource => resource.key === "parties")!;
  const uid = requested ? parts[2] : undefined;
  const [hasSingleton, setHasSingleton] = useState(false);
  useEffect(() => setHasSingleton(false), [info.key]);
  const definition = useMemo(() => api.definition(info), [api, info]);
  const listPath = `/directory/${info.key}`;
  return <ApplicationPage maxWidth="wide" className="base-page">
    {uid ? <Editor key={`${info.key}/${uid}`} api={api} crmApi={crmApi} navigate={navigate} info={info} uid={uid} back={() => navigate(listPath)} /> :
      <ResourceListPage key={info.key} definition={definition} tablePresentation="auto" searchable refreshable pageSize={25}
        navigation={{ open: intent => navigate(`/directory/${intent.resource}/${intent.uid}`) }}
        onResult={result => setHasSingleton(result.pageInfo.totalItems > 0)}
        primaryActions={[
          ...(info.can_write && !(hasSingleton && ["settings", "preferences"].includes(info.key)) ? [{ id: "create", label: "New record", tone: "primary" as const, onSelect: () => navigate(`${listPath}/new`) }] : []),
          { id: "help", label: "Help", onSelect: () => { window.location.href = `/docs/directory/${info.key}/`; } },
        ]} />}
  </ApplicationPage>;
}
