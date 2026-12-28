import { DirectoryAliases } from "./MerchantAlias";
import { IdentityFields } from "./IdentityFields";
import { CrmProfileAction } from "./CrmProfileAction";
import { MergeBusinessEntity } from "./MergeBusinessEntity";
import { SupplierAssignments } from "./SupplierAssignments";
import { useEffect,useState } from "react";
import { Button,Input,Textarea,useFieldControlProps } from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationCard,ApplicationPageHeader,ApplicationPageStack } from "@dev-mainsequence/command-center-sdk/layout";
import { EntitySummary,ResourceDetailShell,ResourcePicker } from "@dev-mainsequence/command-center-sdk/views";
import { FormField } from "../FormField";
import { ReferencePicker } from "../ReferencePicker";
import { recordDisplayName } from "../reference-display";
import { ApiError,BaseApi,BUSINESS_ENTITY_KIND,ROOT,type BaseRecord,type FieldSchema,type ResourceInfo } from "./api";
import { partyDirectories, partyDirectoryForKind, type DirectoryNavigate, type PartyDirectory } from "./directory-routes";
import { businessEntityLabel,fieldCopy,recordNames } from "./editor-copy";
const relationships: Record<string,string>={ language_uid: "languages",currency_uid: "currencies",country_uid: "countries",subdivision_uid: "subdivisions",party_uid: "parties",person_uid: "parties",organization_uid: "parties",operating_company_uid: "operating-companies",parent_uid: "operating-companies" };
const labels: Record<string,string>={ language_uid: "Language",currency_uid: "Currency",country_uid: "Country",subdivision_uid: "Subdivision",party_uid: "Person or business entity",person_uid: "Person",operating_company_uid: "Operating company",parent_uid: "Parent company",minor_units: "Decimal places",started_period: "Start date",ended_period: "End date",postal_code: "Postal code",timezone: "Time zone" };
function Picker({ options,value,onChange,loading=false,onSearch,search,label }: { label: string; options: { value: string; label: string; }[]; value: string; onChange: (value: string) => void; loading?: boolean; onSearch?: (value: string) => void; search?: string; }) {
  const control=useFieldControlProps();
  return <ResourcePicker {...control} ariaLabel={label} fullWidth options={options} value={value||null} onValueChange={onChange} searchable loading={loading} searchValue={search} onSearchValueChange={onSearch} />;
}
function schemaType(schema: FieldSchema) { return schema.anyOf?.find(item => item.type!=="null")??schema; }
export function Editor({ api,info,directory,uid,back,crmApi,navigate }: { api: BaseApi; info: ResourceInfo; directory?: PartyDirectory; uid: string; back: () => void; crmApi?: BaseApi; navigate: DirectoryNavigate; }) {
  const [record,setRecord]=useState<BaseRecord|null>(null),[values,setValues]=useState<Record<string,unknown>>({}),[loading,setLoading]=useState(uid!=="new"),[error,setError]=useState(""),[pending,setPending]=useState(false),[blocked,setBlocked]=useState(false),[reload,setReload]=useState(0),[allocation,setAllocation]=useState("");
  const [requestUid,setRequestUid]=useState<string|null>(null);
  const [dirty, setDirty] = useState(false);
  const [roundInput,setRoundInput]=useState(""),[rounded,setRounded]=useState("");
  const properties=info.input_schema.properties;
  const listLabel = directory?.label ?? (info.key === "parties" ? "Business Directory" : info.label);
  const recordName = directory?.itemLabel ?? recordNames[info.key];
  useEffect(() => {
    const controller=new AbortController(); setError(""); setBlocked(false); setDirty(false);
    if(uid==="new") { setRecord(null); setValues(Object.fromEntries(Object.entries(properties).map(([key,schema]) => [key,key==="identity"? {}:schema.default??(schemaType(schema).type==="array"? []:"")]))); setLoading(false); return; }
    setLoading(true);
    void api.request<BaseRecord>({ path: `${ROOT}/${info.key}/${uid}/`,signal: controller.signal }).then(item => {
      if (controller.signal.aborted) return;
      if (info.key === "parties") {
        const canonical = partyDirectoryForKind(item.kind);
        if (!canonical) throw new Error("This directory record has an unsupported type.");
        if (canonical !== directory || item.uid !== uid) {
          navigate(`${canonical.path}/${encodeURIComponent(item.uid)}`, { replace: true });
          return;
        }
      }
      setRecord(item);
      setValues(Object.fromEntries(Object.keys(properties).map(key => [key, item[key] ?? ""])));
    }).catch(cause => { if(!controller.signal.aborted) setError(cause.message); }).finally(() => { if(!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  },[api,info.key,uid,reload,properties,directory,navigate]);
  const changed=(key: string,value: unknown) => {
    setDirty(true);
    setValues(current => ({ ...current,[key]: value }));
  };
  const perform=async (action: () => Promise<void>) => {
    if(pending) return; setPending(true); setError("");
    try {
      await action();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Operation failed");
      if (cause instanceof ApiError && cause.status === 409 && cause.code !== "person_email_conflict") {
        setBlocked(true);
      }
    } finally {
      setPending(false);
    }
  };
  const save=() => perform(async () => {
    const payload=Object.fromEntries(Object.entries(properties).map(([key,schema]) => {
      let value=values[key]; const type=schemaType(schema);
      if(key==="identity" && (!value || typeof value!=="object")) value={};
      if(value===""&&schema.anyOf?.some(item => item.type==="null")) value=null;
      else if(type.type==="array") value=Array.isArray(value)? value:String(value).split("\n").map(item => item.trim()).filter(Boolean);
      else if(type.type==="integer") value=value===""? null:Number(value);
      return [key,value];
    }));
    if(info.key==="affiliations") { delete payload.starts_on; delete payload.ends_on; }
    if (directory) payload.kind = directory.kind;
    if(record) payload.expected_version=record.version;
    await api.request({ path: `${ROOT}/${info.key}/${record? record.uid+"/":""}`,method: record? "PUT":"POST",body: payload }); back();
  });
  const archive=() => perform(async () => { if(!record) return; const result=await api.request<BaseRecord>({ path: `${ROOT}/${info.key}/${record.uid}/${record.archived_at? "restore":"archive"}/`,method: "POST",body: { expected_version: record.version } }); setRecord(result); });
  const allocate=() => perform(async () => {
    if(!record) return;
    const id=requestUid??crypto.randomUUID(); setRequestUid(id);
    const result=await api.request<{ value: string ;}>({ path: `${ROOT}/number-sequences/${record.uid}/allocate/`,method: "POST",body: { request_uid: id,expected_version: record.version } });
    setAllocation(result.value); setRequestUid(null); setReload(value => value+1);
  });
  const activeBusinessEntity = info.key === "parties" && record?.kind === BUSINESS_ENTITY_KIND && !record.archived_at;
  return <ResourceDetailShell loading={loading} error={loading||!record&&uid!=="new"? error||null:null} breadcrumbs={[{ id: info.key,label: listLabel,onSelect: back }]} summary={record? <EntitySummary summary={{ entity: { id: record.uid,type: info.key,title: recordDisplayName(record) ?? "Unnamed record" },badges: record.archived_at? [{ key: "archived",label: "Archived",tone: "warning" }]:[],inline_fields: [{ key: "version",label: "Version",value: record.version }],highlight_fields: [],stats: [] }} />:null}>
    {!loading&&(uid==="new"||record)&&<ApplicationPageStack>
      <ApplicationPageHeader title={recordName ? `${record ? "Edit" : "New"} ${recordName}` : listLabel} actions={<Button onClick={back}>Back to list</Button>} />
      {error&&<ApplicationCard><p role="alert">{error}</p>{blocked&&<Button onClick={() => setReload(value => value+1)}>Reload saved record</Button>}</ApplicationCard>}
      {record && activeBusinessEntity && <DirectoryAliases key={record.uid} api={api} party={record.uid}
        disabled={dirty || pending || blocked} />}
      {record && activeBusinessEntity && <SupplierAssignments
        key={record.uid + "/" + record.version} api={api} party={record} disabled={dirty || pending || blocked}
      />}
      {record && activeBusinessEntity && info.can_merge && <MergeBusinessEntity
        api={api}
        source={record}
        disabled={dirty || pending || blocked}
        onMerged={target => navigate(`${partyDirectories["business-entities"].path}/${encodeURIComponent(target.uid)}`, { replace: true })}
        onReload={() => setReload(value => value + 1)}
      />}
      {!!record?.alternate_names?.length && <ApplicationCard header={<h2>Alternate names</h2>}>
        <ul>{record.alternate_names.map(name => <li key={name}>{name}</li>)}</ul>
      </ApplicationCard>}
      <ApplicationCard><form onSubmit={event => { event.preventDefault(); void save(); }}><ApplicationPageStack>
        {Object.entries(properties).map(([key,original]) => {
          const schema=schemaType(original),required=info.input_schema.required?.includes(key)??false;
          if ((info.key === "affiliations" && ["starts_on", "ends_on"].includes(key)) || (info.key === "parties" && key === "kind")) return null;
          if(key==="identity") return <IdentityFields key={key} value={values.identity} kind={directory?.kind} emails={values.emails} phones={values.phones} disabled={!info.can_write||Boolean(record?.archived_at)||pending} onChange={identity => {
            setDirty(true);
            setValues(current => ({ ...current,identity,...(directory?.kind==="person"&&(identity.first_name||identity.last_name)? { name:[identity.first_name,identity.last_name].filter(Boolean).join(" ") }: {}) }));
          }} />;
          const derivedName=key==="name"&&directory?.kind==="person"&&Boolean((values.identity as Record<string,unknown>|undefined)?.first_name||(values.identity as Record<string,unknown>|undefined)?.last_name);
          const disabled=derivedName||!info.can_write||Boolean(record?.archived_at)||pending||(Boolean(record)&&["code",...(info.key==="operating-companies"? ["party_uid"]:[]),...(info.key==="number-sequences"? ["operating_company_uid"]:[])].includes(key));
          const value=values[key]??"";
          const businessEntityField=key==="organization_uid" || info.key==="operating-companies"&&key==="party_uid";
          const label=businessEntityField ? businessEntityLabel : labels[key]??original.title??key;
          const partyKind=businessEntityField ? BUSINESS_ENTITY_KIND : key==="person_uid" ? "person" : undefined;
          const copy=fieldCopy(info.key,key,directory?.kind);
          const referencePath=relationships[key] ? `${ROOT}/${relationships[key]}/` : undefined;
          const scope = partyKind ? { kind: partyKind } : undefined;
          return <FormField key={key} label={label} required={required} disabled={disabled} help={copy?.help} description={derivedName? "Built from the first and last names below.":undefined}>
            {referencePath? <ReferencePicker api={api} path={referencePath} detailPath={referencePath} query={scope} match={scope} label={label} value={String(value)} onChange={next => changed(key,next)} optional={!required} emptyLabel="Not specified"
              placeholder={businessEntityField ? "Select a business entity" : undefined}
              emptyMessage={businessEntityField ? `No business entities available. Add one under Business Directory → ${partyDirectories["business-entities"].label}.` : undefined} />:schema.enum? <Picker label={label} options={schema.enum.map(option => ({ value: option,label: option.replaceAll("_"," ") }))} value={String(value)} onChange={next => changed(key,next)} />:schema.type==="array"? <Textarea placeholder={copy?.placeholder} value={Array.isArray(value)? value.join("\n"):String(value)} onChange={event => changed(key,event.target.value)} rows={3} />:<Input placeholder={schema.format==="date" ? undefined : copy?.placeholder} required={required} value={String(value)} type={schema.type==="integer"? "number":schema.format==="date"? "date":"text"} min={schema.minimum} max={schema.maximum} minLength={schema.minLength} maxLength={schema.maxLength} onChange={event => changed(key,event.target.value)} />}
          </FormField>;
        })}
        {info.can_write&&<Button variant="primary" type="submit" pending={pending} disabled={blocked||Boolean(record?.archived_at)}>Save record</Button>}
        {record&&info.can_archive&&<Button variant={record.archived_at? "outline":"danger"} pending={pending} disabled={blocked} onClick={() => void archive()}>{record.archived_at? "Restore record":"Archive record"}</Button>}
      </ApplicationPageStack></form></ApplicationCard>
      {record&&info.key==="parties"&&crmApi&&<CrmProfileAction key={`${record.uid}:${reload}`} api={crmApi} record={record} navigate={navigate} reload={() => setReload(value => value+1)} />}
      {record&&info.key==="number-sequences"&&info.can_allocate&&<ApplicationCard header={<h2>Allocate a number</h2>}><p>Allocation reserves a number permanently. It does not issue a business document.</p><Button pending={pending} disabled={blocked||Boolean(record.archived_at)} onClick={() => void allocate()}>{requestUid? "Retry allocation":"Allocate next number"}</Button>{allocation&&<p role="status">Allocated: {allocation}</p>}</ApplicationCard>}
      {record&&info.key==="currencies"&&<ApplicationCard header={<h2>Check rounding</h2>}><FormField label="Amount" help="Enter a sample amount to see how this currency rounds it. Use a decimal point."><Input placeholder="e.g. 12.345" value={roundInput} onChange={event => setRoundInput(event.target.value)} inputMode="decimal" /></FormField><Button pending={pending} onClick={() => void perform(async () => { const result=await api.request<{ amount: string ;}>({ path: `${ROOT}/currencies/${record.uid}/round/`,method: "POST",body: { amount: roundInput } }); setRounded(result.amount); })}>Round amount</Button>{rounded&&<p role="status">Rounded amount: {rounded}</p>}</ApplicationCard>}
    </ApplicationPageStack>}
  </ResourceDetailShell>;
}
