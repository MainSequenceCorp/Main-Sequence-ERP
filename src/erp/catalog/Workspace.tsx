import { useMemo } from "react";
import { ApplicationPage } from "@dev-mainsequence/command-center-sdk/layout";
import { ResourceListPage } from "@dev-mainsequence/command-center-sdk/views";
import { CatalogApi, type ResourceInfo } from "./api";
import { Editor } from "./Editor";
export function CatalogWorkspace({ api, resources, path, navigate }: { api: CatalogApi; resources: ResourceInfo[]; path: string; navigate: (path: string) => void }) {
  const parts = path.split("/").filter(Boolean);
  const info = resources.find(resource => resource.key === parts[1]) ?? resources.find(resource => resource.key === "items")!;
  const definition = useMemo(() => api.definition(info), [api, info]);
  const uid = resources.some(resource => resource.key === parts[1]) ? parts[2] : undefined;
  return <ApplicationPage data-onboarding-anchor="catalog-records" maxWidth="wide">
    {uid ? <Editor key={`${info.key}/${uid}`} api={api} info={info} uid={uid} navigate={navigate} /> : <ResourceListPage key={info.key} definition={definition} tablePresentation="auto" searchable refreshable pageSize={25} navigation={{ open: intent => navigate(`/catalog/${intent.resource}/${intent.uid}`) }} primaryActions={[
      ...(info.can_write ? [{ id: "create", label: "New record", tone: "primary" as const, onSelect: () => navigate(`/catalog/${info.key}/new`) }] : []),
      { id: "help", label: "Help", onSelect: () => { window.location.href = `/docs/catalog/${info.key}/`; } },
    ]} />}
  </ApplicationPage>;
}
