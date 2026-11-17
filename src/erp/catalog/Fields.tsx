import { useEffect, useState } from "react";
import { useFieldControlProps } from "@dev-mainsequence/command-center-sdk/controls";
import { ResourcePicker, type ResourcePickerOption } from "@dev-mainsequence/command-center-sdk/views";
import { CatalogApi, ROOT, type CatalogRecord } from "./api";

export function Choice({ label, value, onChange, options, loading, search, onSearch }: {
  label: string; value: string; onChange: (value: string) => void; options: ResourcePickerOption[];
  loading?: boolean; search?: string; onSearch?: (value: string) => void;
}) {
  const control = useFieldControlProps();
  return <ResourcePicker {...control} ariaLabel={label} fullWidth value={value || null} onValueChange={onChange}
    options={options} searchable loading={loading} searchValue={search} onSearchValueChange={onSearch} />;
}

export function Reference({ api, resource, label, value, onChange, optional = false, groupUid, excludeUid }: {
  api: CatalogApi; resource: string; label: string; value: string; onChange: (value: string) => void;
  optional?: boolean; groupUid?: string; excludeUid?: string;
}) {
  const [options, setOptions] = useState<ResourcePickerOption[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError("");
    void api.request<{ items: CatalogRecord[]; pageInfo: { hasNextPage: boolean } }>({ path: `${ROOT}/${resource}/`, query: { search, page_size: 100, ...(groupUid ? { group_uid: groupUid } : {}) }, signal: controller.signal }).then(async result => {
      const rows = [...result.items];
      if (value && !rows.some(row => row.uid === value)) rows.unshift(await api.request<CatalogRecord>({ path: `${ROOT}/${resource}/${value}/`, signal: controller.signal }));
      if (!controller.signal.aborted) {
        setOptions([...(optional ? [{ value: "", label: "Not specified" }] : []), ...rows.filter(row => row.uid !== excludeUid).map(row => ({ value: row.uid, label: row.name, subtitle: String(row.code), disabled: !!row.archived_at, meta: row.archived_at ? "Archived" : undefined }))]);
        if (result.pageInfo.hasNextPage) setError("More results are available. Narrow your search.");
      }
    }).catch(cause => { if (!controller.signal.aborted) setError(cause.message); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [api, resource, value, search, groupUid, excludeUid, optional]);
  return <><Choice label={label} value={value} onChange={onChange} options={options} loading={loading} search={search} onSearch={setSearch} />{error && <p role="status">{error}</p>}</>;
}
