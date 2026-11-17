import {useEffect,useState} from "react";
import {useFieldControlProps} from "@dev-mainsequence/command-center-sdk/controls";
import {ResourcePicker,type ResourcePickerOption} from "@dev-mainsequence/command-center-sdk/views";
import {FinanceApi,ROOT} from "./api";
export function Reference({api,resource,label,value,selectedLabel,onChange,optional=false}:{api:FinanceApi;resource:string;label:string;value:string;selectedLabel?:string;onChange:(value:string)=>void;optional?:boolean}) {
 const control=useFieldControlProps(); const [options,setOptions]=useState<ResourcePickerOption[]>([]),[search,setSearch]=useState(""),[loading,setLoading]=useState(false),[error,setError]=useState("");
 useEffect(()=>{const controller=new AbortController();setLoading(true);setError("");
 void api.request<{items:Record<string,unknown>[];pageInfo:{hasNextPage:boolean}}>({path:resource==="invoices"?`${ROOT}/invoices/`:`${ROOT}/references/${resource}/`,query:{search,page_size:100,...(resource==="invoices"?{state:"posted"}:{})},signal:controller.signal}).then(result=>{if(controller.signal.aborted)return;
 const choices=result.items.map(row=>({value:String(row.uid),label:String(row.name??row.title??row.uid),subtitle:row.party_name?`${row.party_name} · ${row.total} ${row.currency_code}`:row.code?String(row.code):undefined,disabled:!!row.archived_at}));
 if(value&&!choices.some(choice=>choice.value===value))choices.unshift({value,label:selectedLabel??value,subtitle:undefined,disabled:false});
 setOptions([...(optional?[{value:"",label:"Not linked"}]:[]),...choices]);if(result.pageInfo.hasNextPage)setError("More results are available. Narrow your search.");
 }).catch(cause=>{if(!controller.signal.aborted)setError(cause.message);}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
 return ()=>controller.abort();},[api,resource,search,value,selectedLabel,optional]);
 return <><ResourcePicker {...control} fullWidth ariaLabel={label} searchable searchValue={search} onSearchValueChange={setSearch} options={options} loading={loading} value={value||null} onValueChange={onChange}/>{error&&<p role="status">{error}</p>}</>;
}
