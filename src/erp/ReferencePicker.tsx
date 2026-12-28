import { useEffect, useMemo, useState } from "react";
import { useFieldControlProps } from "@dev-mainsequence/command-center-sdk/controls";
import { ResourcePicker, type ResourcePickerOption } from "@dev-mainsequence/command-center-sdk/views";
import { normalizeDisplayName, recordDisplayName } from "./reference-display";

type ReferenceRow = Record<string, unknown>;
type ReferencePage = { items: ReferenceRow[]; pageInfo: { hasNextPage: boolean } };

export type ReferenceFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  optional?: boolean;
  selectedLabel?: unknown;
  onSelectionLabel?: (label: string) => void;
  optionSubtitle?: (row: ReferenceRow) => string | undefined;
};

type ReferencePickerProps = ReferenceFieldProps & {
  api: {
    request<T>(options: { path: string; query?: Record<string, string | number>; signal: AbortSignal }): Promise<T>;
  };
  path: string;
  query?: Record<string, string>;
  match?: Record<string, string>;
  detailPath?: string;
  disableChoice?: (row: ReferenceRow) => boolean;
  excludeUid?: string;
  emptyLabel?: string;
  emptyMessage?: string;
  placeholder?: string;
};

function toOption(row: ReferenceRow, disableChoice?: ReferencePickerProps["disableChoice"],
  optionSubtitle?: ReferenceFieldProps["optionSubtitle"]): ResourcePickerOption | undefined {
  const label = recordDisplayName(row);
  if (typeof row.uid !== "string" || !row.uid || !label) return undefined;
  const labelParts = label.split(" · ");
  const partyName = normalizeDisplayName(row.party_name);
  const code = normalizeDisplayName(row.code, row.uid);
  const hasAmount = typeof row.total === "string" && typeof row.currency_code === "string";
  const subtitle = hasAmount
    ? [partyName && !labelParts.includes(partyName) ? partyName : undefined, `${row.total} ${row.currency_code}`].filter(Boolean).join(" · ")
    : code && !labelParts.includes(code) ? code : undefined;
  const archived = Boolean(row.archived_at) || row.state === "archived";
  return {
    value: row.uid,
    label,
    subtitle: optionSubtitle?.(row) ?? subtitle,
    disabled: archived || disableChoice?.(row) === true,
    meta: archived ? "Archived" : undefined,
  };
}

export function ReferencePicker({
  api, path, query, match, detailPath, disableChoice, excludeUid, emptyLabel = "Not linked", emptyMessage, placeholder,
  label, value, onChange, optional = false, selectedLabel, onSelectionLabel, optionSubtitle,
}: ReferencePickerProps) {
  const control = useFieldControlProps();
  const [search, setSearch] = useState("");
  const queryKey = JSON.stringify(query ?? {});
  const scope = useMemo(() => ({ api, path, query: JSON.parse(queryKey) as Record<string, string> }), [api, path, queryKey]);
  const [result, setResult] = useState<{ scope: typeof scope; search: string; page?: ReferencePage }>();
  const [known, setKnown] = useState<{ scope: typeof scope; option: ResourcePickerOption }>();
  const [detail, setDetail] = useState<{ scope: typeof scope; path: string; value: string; row?: ReferenceRow }>();

  useEffect(() => {
    const controller = new AbortController();
    const load = () => {
      void scope.api.request<ReferencePage>({
        path: scope.path, query: { ...scope.query, search, page_size: 100 }, signal: controller.signal,
      }).then(page => {
        if (!controller.signal.aborted) setResult({ scope, search, page });
      }).catch(() => {
        if (!controller.signal.aborted) setResult({ scope, search });
      });
    };
    const timer = search ? window.setTimeout(load, 200) : undefined;
    if (!search) load();
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [scope, search]);

  const page = result?.scope === scope ? result.page : undefined;
  const loading = result?.scope !== scope || result.search !== search;
  const matches = (row: ReferenceRow) =>
    row.uid !== excludeUid && Object.entries(match ?? {}).every(([key, expected]) => String(row[key]) === expected);
  const options = (page?.items ?? []).filter(matches).flatMap(row => toOption(row, disableChoice, optionSubtitle) ?? []);
  const listed = options.find(option => option.value === value);
  const remembered = known?.scope === scope && known.option.value === value ? known.option : undefined;
  const saved = normalizeDisplayName(selectedLabel, value);
  const resolved = detail?.scope === scope && detail.path === detailPath && detail.value === value ? detail : undefined;
  const fetchSelected = Boolean(value && detailPath && !loading && !listed && !remembered && !resolved);

  useEffect(() => {
    if (!fetchSelected || !detailPath) return;
    const controller = new AbortController();
    void scope.api.request<ReferenceRow>({ path: `${detailPath}${encodeURIComponent(value)}/`, signal: controller.signal })
      .then(row => {
        if (!controller.signal.aborted) {
          const matchesReference = row.uid === value || row.resolved_from_uid === value;
          setDetail({ scope, path: detailPath, value, row: matchesReference ? row : undefined });
        }
      }).catch(() => {
        if (!controller.signal.aborted) setDetail({ scope, path: detailPath, value });
      });
    return () => controller.abort();
  }, [scope, detailPath, value, fetchSelected]);

  const listedLabel = listed?.label;
  useEffect(() => {
    if (listedLabel) setKnown({ scope, option: { value, label: listedLabel } });
  }, [scope, value, listedLabel]);

  if (value && !listed) {
    const fetched = resolved?.row && matches(resolved.row) ? toOption(resolved.row, disableChoice, optionSubtitle) : undefined;
    const fallback = remembered?.label ?? fetched?.label ?? saved;
    options.unshift({
      value,
      label: fallback ?? (loading || fetchSelected ? "Loading selected record…" : "Unavailable record"),
      disabled: true,
      meta: fetched?.meta,
    });
  }
  if (optional) options.unshift({ value: "", label: emptyLabel });

  const error = loading ? undefined : !page ? "Could not load the record options."
    : page.pageInfo.hasNextPage ? "More results are available. Narrow your search." : undefined;

  return <>
    <ResourcePicker
      {...control}
      fullWidth
      ariaLabel={label}
      placeholder={placeholder}
      emptyMessage={search.trim() || !page ? undefined : emptyMessage}
      searchable
      searchValue={search}
      onSearchValueChange={setSearch}
      options={options}
      loading={loading}
      value={value || null}
      onValueChange={next => {
        const option = options.find(item => item.value === next);
        if (option) setKnown({ scope, option });
        onSelectionLabel?.(option?.label ?? "");
        onChange(next);
      }}
    />
    {error && <p role="status">{error}</p>}
  </>;
}
