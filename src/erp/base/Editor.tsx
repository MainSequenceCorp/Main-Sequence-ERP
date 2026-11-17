import { IdentityFields } from "./IdentityFields";
import { CrmProfileAction } from "./CrmProfileAction";
import { useEffect,useState } from "react";
import { Button,Field,Input,Textarea,useFieldControlProps } from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationCard,ApplicationPageHeader,ApplicationPageStack } from "@dev-mainsequence/command-center-sdk/layout";
import { EntitySummary,ResourceDetailShell,ResourcePicker } from "@dev-mainsequence/command-center-sdk/views";
import { ApiError,BaseApi,ROOT,type BaseRecord,type FieldSchema,type ResourceInfo } from "./api";
const relationships: Record<string,string>={ language_uid: "languages",currency_uid: "currencies",country_uid: "countries",subdivision_uid: "subdivisions",party_uid: "parties",person_uid: "parties",organization_uid: "parties",operating_company_uid: "operating-companies",parent_uid: "operating-companies" };
const labels: Record<string,string>={ language_uid: "Language",currency_uid: "Currency",country_uid: "Country",subdivision_uid: "Subdivision",party_uid: "Party",person_uid: "Person",organization_uid: "Organization",operating_company_uid: "Operating company",parent_uid: "Parent company",minor_units: "Decimal places",starts_on: "Starts on",ends_on: "Ends on",postal_code: "Postal code" };
function Picker({ options,value,onChange,loading=false,onSearch,search,label }: { label: string; options: { value: string; label: string; }[]; value: string; onChange: (value: string) => void; loading?: boolean; onSearch?: (value: string) => void; search?: string; }) {
  const control=useFieldControlProps();
  return <ResourcePicker {...control} ariaLabel={label} fullWidth options={options} value={value||null} onValueChange={onChange} searchable loading={loading} searchValue={search} onSearchValueChange={onSearch} />;
}
function ReferencePicker({ api,field,value,onChange,required }: { api: BaseApi; field: string; value: string; onChange: (value: string) => void; required: boolean; }) {
  const [options,setOptions]=useState<{ value: string; label: string ;}[]>([]),[search,setSearch]=useState(""),[loading,setLoading]=useState(false),[error,setError]=useState("");
  useEffect(() => {
    const controller=new AbortController(); setLoading(true); setError("");
    const resource=relationships[field];
    void api.request<{ items: BaseRecord[]; pageInfo: { hasNextPage: boolean ;} ;}>({ path: `${ROOT}/${resource}/`,query: { search,page_size: 100 },signal: controller.signal }).then(async result => {
      let rows=result.items;
      if(field==="person_uid") rows=rows.filter(row => row.kind==="person");
      if(field==="organization_uid") rows=rows.filter(row => row.kind==="organization");
      if(value&&!rows.some(row => row.uid===value)) {
        const selected=await api.request<BaseRecord>({ path: `${ROOT}/${resource}/${value}/`,signal: controller.signal }); rows=[selected,...rows];
      }
      if(!controller.signal.aborted) setOptions([...(required? []:[{ value: "",label: "Not specified" }]),...rows.map(row => ({ value: row.uid,label: row.name }))]);
      if(result.pageInfo.hasNextPage&&!controller.signal.aborted) setError("More results are available. Narrow your search.");
    }).catch(cause => { if(!controller.signal.aborted) setError(cause.message); }).finally(() => { if(!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  },[api,field,value,search,required]);
  return <><Picker label={labels[field]??field} options={options} value={value} onChange={onChange} loading={loading} onSearch={setSearch} search={search} />{error&&<p role="status">{error}</p>}</>;
}
function schemaType(schema: FieldSchema) { return schema.anyOf?.find(item => item.type!=="null")??schema; }
export function Editor({ api,info,uid,back,crmApi,navigate }: { api: BaseApi; info: ResourceInfo; uid: string; back: () => void; crmApi?: BaseApi; navigate: (path: string) => void; }) {
  const [record,setRecord]=useState<BaseRecord|null>(null),[values,setValues]=useState<Record<string,unknown>>({}),[loading,setLoading]=useState(uid!=="new"),[error,setError]=useState(""),[pending,setPending]=useState(false),[blocked,setBlocked]=useState(false),[reload,setReload]=useState(0),[allocation,setAllocation]=useState("");
  const [requestUid,setRequestUid]=useState<string|null>(null);
  const [roundInput,setRoundInput]=useState(""),[rounded,setRounded]=useState("");
  const properties=info.input_schema.properties;
  useEffect(() => {
    const controller=new AbortController(); setError(""); setBlocked(false);
    if(uid==="new") { setRecord(null); setValues(Object.fromEntries(Object.entries(properties).map(([key,schema]) => [key,key==="identity"? {}:schema.default??(schemaType(schema).type==="array"? []:"")]))); setLoading(false); return; }
    setLoading(true);
    void api.request<BaseRecord>({ path: `${ROOT}/${info.key}/${uid}/`,signal: controller.signal }).then(item => { if(!controller.signal.aborted) { setRecord(item); setValues(Object.fromEntries(Object.keys(properties).map(key => [key,item[key]??""]))); } }).catch(cause => { if(!controller.signal.aborted) setError(cause.message); }).finally(() => { if(!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  },[api,info.key,uid,reload,properties]);
  const changed=(key: string,value: unknown) => setValues(current => ({ ...current,[key]: value }));
  const perform=async (action: () => Promise<void>) => {
    if(pending) return; setPending(true); setError("");
    try { await action(); } catch(cause) { setError(cause instanceof Error? cause.message:"Operation failed"); if(cause instanceof ApiError&&cause.status===409) setBlocked(true); } finally { setPending(false); }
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
  return <ResourceDetailShell loading={loading} error={loading||!record&&uid!=="new"? error||null:null} breadcrumbs={[{ id: info.key,label: info.label,onSelect: back }]} summary={record? <EntitySummary summary={{ entity: { id: record.uid,type: info.key,title: record.name },badges: record.archived_at? [{ key: "archived",label: "Archived",tone: "warning" }]:[],inline_fields: [{ key: "version",label: "Version",value: record.version }],highlight_fields: [],stats: [] }} />:null}>
    {!loading&&(uid==="new"||record)&&<ApplicationPageStack>
      <ApplicationPageHeader title={record? "Edit record":"New record"} actions={<Button onClick={back}>Back to list</Button>} />
      {error&&<ApplicationCard><p role="alert">{error}</p>{blocked&&<Button onClick={() => setReload(value => value+1)}>Reload saved record</Button>}</ApplicationCard>}
      <ApplicationCard><form onSubmit={event => { event.preventDefault(); void save(); }}><ApplicationPageStack>
        {Object.entries(properties).map(([key,original]) => {
          const schema=schemaType(original),required=info.input_schema.required?.includes(key)??false;
          if(info.key==="affiliations"&&["starts_on","ends_on"].includes(key)) return null;
          if(key==="identity") return <IdentityFields key={key} value={values.identity} kind={values.kind} emails={values.emails} phones={values.phones} disabled={!info.can_write||Boolean(record?.archived_at)||pending} onChange={identity => {
            setValues(current => ({ ...current,identity,...(current.kind==="person"&&(identity.first_name||identity.last_name)? { name:[identity.first_name,identity.last_name].filter(Boolean).join(" ") }: {}) }));
          }} />;
          const derivedName=key==="name"&&info.key==="parties"&&values.kind==="person"&&Boolean((values.identity as Record<string,unknown>|undefined)?.first_name||(values.identity as Record<string,unknown>|undefined)?.last_name);
          const disabled=derivedName||!info.can_write||Boolean(record?.archived_at)||pending||(Boolean(record)&&["code","kind",...(info.key==="operating-companies"? ["party_uid"]:[]),...(info.key==="number-sequences"? ["operating_company_uid"]:[])].includes(key));
          const value=values[key]??"";
          return <Field key={key} label={labels[key]??original.title??key} required={required} disabled={disabled} description={derivedName? "Built from the first and last names below.":key.endsWith("_period")? "Use YYYY, YYYY-MM or YYYY-MM-DD to preserve the date precision you know.":schema.type==="array"? "One value per line.":undefined}>
            {relationships[key]? <ReferencePicker api={api} field={key} value={String(value)} onChange={next => changed(key,next)} required={required} />:schema.enum? <Picker label={labels[key]??original.title??key} options={schema.enum.map(option => ({ value: option,label: option.replaceAll("_"," ") }))} value={String(value)} onChange={next => changed(key,next)} />:schema.type==="array"? <Textarea value={Array.isArray(value)? value.join("\n"):String(value)} onChange={event => changed(key,event.target.value)} rows={3} />:<Input required={required} value={String(value)} type={schema.type==="integer"? "number":schema.format==="date"? "date":"text"} min={schema.minimum} max={schema.maximum} minLength={schema.minLength} maxLength={schema.maxLength} onChange={event => changed(key,event.target.value)} />}
          </Field>;
        })}
        {info.can_write&&<Button variant="primary" type="submit" pending={pending} disabled={blocked||Boolean(record?.archived_at)}>Save record</Button>}
        {record&&info.can_archive&&<Button variant={record.archived_at? "outline":"danger"} pending={pending} disabled={blocked} onClick={() => void archive()}>{record.archived_at? "Restore record":"Archive record"}</Button>}
      </ApplicationPageStack></form></ApplicationCard>
      {record&&info.key==="parties"&&crmApi&&<CrmProfileAction key={`${record.uid}:${reload}`} api={crmApi} record={record} navigate={navigate} reload={() => setReload(value => value+1)} />}
      {record&&info.key==="number-sequences"&&info.can_allocate&&<ApplicationCard header={<h2>Allocate a number</h2>}><p>Allocation reserves a number permanently. It does not issue a business document.</p><Button pending={pending} disabled={blocked||Boolean(record.archived_at)} onClick={() => void allocate()}>{requestUid? "Retry allocation":"Allocate next number"}</Button>{allocation&&<p role="status">Allocated: {allocation}</p>}</ApplicationCard>}
      {record&&info.key==="currencies"&&<ApplicationCard header={<h2>Check rounding</h2>}><Field label="Amount"><Input value={roundInput} onChange={event => setRoundInput(event.target.value)} inputMode="decimal" /></Field><Button pending={pending} onClick={() => void perform(async () => { const result=await api.request<{ amount: string ;}>({ path: `${ROOT}/currencies/${record.uid}/round/`,method: "POST",body: { amount: roundInput } }); setRounded(result.amount); })}>Round amount</Button>{rounded&&<p role="status">Rounded amount: {rounded}</p>}</ApplicationCard>}
    </ApplicationPageStack>}
  </ResourceDetailShell>;
}
