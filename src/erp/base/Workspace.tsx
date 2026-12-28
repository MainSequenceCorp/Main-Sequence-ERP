import { useEffect, useMemo, useState } from "react";
import { ApplicationPage } from "@dev-mainsequence/command-center-sdk/layout";
import { ResourceListPage } from "@dev-mainsequence/command-center-sdk/views";
import { BaseApi, type ResourceInfo } from "./api";
import { Editor } from "./Editor";
import { partyDirectories, partyDirectoryForRoute, type DirectoryNavigate } from "./directory-routes";

export function DirectoryWorkspace({ api, resources, path, navigate, crmApi }: {
  api: BaseApi; crmApi?: BaseApi; resources: ResourceInfo[]; path: string; navigate: DirectoryNavigate;
}) {
  const [, key, recordId] = path.split("/").filter(Boolean);
  const typedDirectory = partyDirectoryForRoute(key);
  const requested = resources.find(resource => resource.key === (typedDirectory ? "parties" : key));
  const info = requested ?? resources.find(resource => resource.key === "parties")!;
  const uid = requested ? recordId : undefined;
  const directory = typedDirectory ?? (info.key === "parties" && !uid ? partyDirectories.people : undefined);
  const redirect = key === "parties" && (!uid || uid === "new")
    ? partyDirectories.people.path + (uid === "new" ? "/new" : "")
    : undefined;
  useEffect(() => {
    if (redirect) navigate(redirect, { replace: true });
  }, [navigate, redirect]);

  const [hasSingleton, setHasSingleton] = useState(false);
  useEffect(() => setHasSingleton(false), [info.key]);
  const definition = useMemo(() => api.definition(info, directory), [api, info, directory]);
  const viewKey = directory?.key ?? info.key;
  const listPath = info.key === "parties" ? (directory ?? partyDirectories.people).path : `/directory/${info.key}`;
  if (redirect) return null;

  return <ApplicationPage data-onboarding-anchor="directory-records" maxWidth="wide" className="base-page">
    {uid ? <Editor key={`${viewKey}/${uid}`} api={api} crmApi={crmApi} navigate={navigate} info={info} directory={directory} uid={uid} back={() => navigate(listPath)} /> :
      <ResourceListPage key={viewKey} definition={definition} tablePresentation="auto" searchable refreshable pageSize={25}
        emptyContent={directory ? `No ${directory.label.toLowerCase()} yet.` : undefined}
        navigation={{ open: intent => navigate(`${listPath}/${encodeURIComponent(String(intent.uid))}`) }}
        onResult={result => setHasSingleton(result.pageInfo.totalItems > 0)}
        primaryActions={[
          ...(info.can_write && !(hasSingleton && info.key === "settings") ? [{ id: "create", label: `New ${directory?.itemLabel ?? "record"}`, tone: "primary" as const, onSelect: () => navigate(`${listPath}/new`) }] : []),
          { id: "help", label: "Help", onSelect: () => navigate(`/docs/directory/${viewKey}/`) },
        ]} />}
  </ApplicationPage>;
}
