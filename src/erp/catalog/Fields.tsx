import { useFieldControlProps } from "@dev-mainsequence/command-center-sdk/controls";
import { ResourcePicker, type ResourcePickerOption } from "@dev-mainsequence/command-center-sdk/views";
import { ReferencePicker, type ReferenceFieldProps } from "../ReferencePicker";
import { ROOT, type CatalogApi } from "./api";

export function Choice({ label, value, onChange, options, loading, search, onSearch }: {
  label: string; value: string; onChange: (value: string) => void; options: ResourcePickerOption[];
  loading?: boolean; search?: string; onSearch?: (value: string) => void;
}) {
  const control = useFieldControlProps();
  return <ResourcePicker {...control} ariaLabel={label} fullWidth value={value || null} onValueChange={onChange}
    options={options} searchable loading={loading} searchValue={search} onSearchValueChange={onSearch} />;
}

export function Reference({ api, resource, groupUid, excludeUid, ...field }: ReferenceFieldProps & {
  api: CatalogApi; resource: string; groupUid?: string; excludeUid?: string;
}) {
  const path = `${ROOT}/${resource}/`;
  return <ReferencePicker {...field} api={api} path={path} detailPath={path} excludeUid={excludeUid}
    query={groupUid ? { group_uid: groupUid } : undefined} emptyLabel="Not specified" />;
}
