import { useEffect,useMemo,useState } from "react";
import { createStaticSiteIframeClient } from "@dev-mainsequence/command-center-sdk/embed";
import { ApplicationStatusScreen } from "@dev-mainsequence/command-center-sdk/feedback";
import { ApplicationPage } from "@dev-mainsequence/command-center-sdk/layout";
import { ApplicationNavigationPanelShell,defineNavigationApplication } from "@dev-mainsequence/command-center-sdk/navigation";
import { ResourceListPage } from "@dev-mainsequence/command-center-sdk/views";
import { CommandCenterLocalizationProvider } from "@dev-mainsequence/command-center-sdk/localization/react";
import { applyThemePresetToRoot,resolveCommandCenterThemeById,mainSequenceSpaceTheme,quartzLightTheme } from "@dev-mainsequence/command-center-sdk/theme";
import { BaseApi,ROOT,type ResourceInfo } from "./api";
import { Editor } from "./Editor";
function Icon({ className }: { className?: string ;}) { return <svg aria-hidden="true" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M4 4h16v16H4zM4 10h16M10 10v10" /></svg>; }
export default function App() {
  const [ready,setReady]=useState<{ api: BaseApi; resources: ResourceInfo[] ;}|null>(null),[error,setError]=useState(""),[attempt,setAttempt]=useState(0),[phase,setPhase]=useState(0),[locale,setLocale]=useState("en"),[menuOpen,setMenuOpen]=useState(false),[hasSingleton,setHasSingleton]=useState(false);
  const [path,setPath]=useState(window.location.hash.slice(1)||"/parties");
  useEffect(() => { const change=() => setPath(window.location.hash.slice(1)||"/parties"); window.addEventListener("hashchange",change); return () => window.removeEventListener("hashchange",change); },[]);
  const navigate=(next: string) => { window.location.hash=next; setMenuOpen(false); };
  useEffect(() => {
    const controller=new AbortController(); setReady(null); setError(""); setPhase(0);
    let client: ReturnType<typeof createStaticSiteIframeClient>|undefined;
    let generation=0;
    let startup: AbortController|undefined;
    let applicationReady=false;
    const begin=async (api: BaseApi,connect?: (signal: AbortSignal) => Promise<unknown>) => {
      startup?.abort();
      startup=new AbortController();
      const signal=AbortSignal.any([controller.signal,startup.signal,AbortSignal.timeout(30000)]);
      const current=++generation; applicationReady=false; setReady(null); setError(""); setPhase(1);
      try {
        await connect?.(signal);
        signal.throwIfAborted();
        setPhase(2); await api.request({ path: `${ROOT}/ready/`,signal });
        const catalog=await api.request<{ resources: ResourceInfo[] ;}>({ path: `${ROOT}/catalog/`,signal });
        if(!controller.signal.aborted&&current===generation) { applicationReady=true; setReady({ api,resources: catalog.resources }); setError(""); setPhase(3); }
      } catch(cause) { if(!controller.signal.aborted&&current===generation) setError(signal.reason?.name==="TimeoutError"? "Base did not become ready within 30 seconds. Check the connection and retry.":cause instanceof Error? cause.message:"Base is unavailable"); }
    };
    const local=import.meta.env.DEV&&window.parent===window&&["127.0.0.1","localhost","[::1]"].includes(window.location.hostname);
    if(local) { applyThemePresetToRoot(document.documentElement,{ theme: mainSequenceSpaceTheme }); void begin(new BaseApi((url,init) => fetch(url,init))); return () => controller.abort(); }
    const host=import.meta.env.VITE_COMMAND_CENTER_ORIGIN;
    const release=import.meta.env.VITE_BASE_FASTAPI_RELEASE_UID;
    if(!host||!release||window.parent===window) { setError("Open ERP Base through Command Center. This page has no authenticated host connection."); return () => controller.abort(); }
    let actor: string|null|undefined;
    const disconnected=new Set(["expired","authentication-failed","forbidden","missing-route","transient","cancelled","unavailable","unsupported","invalid","runtime-starting"]);
    client=createStaticSiteIframeClient({
channel: "mainsequence.erp-base",hostOrigin: host,parentWindow: window.parent,fastApiRetryPolicy: false,onContext: context => {
        setLocale(context.locale??"en");
        const preset=resolveCommandCenterThemeById(context.themeId)??(context.themeMode==="light"? quartzLightTheme:mainSequenceSpaceTheme);
        applyThemePresetToRoot(document.documentElement,{ theme: preset });
        if(actor===context.userUid) return;
        actor=context.userUid;
        if(!actor) { generation++; startup?.abort(); applicationReady=false; setReady(null); setError("Sign in through Command Center, then retry Base."); return; }
        void begin(new BaseApi((url,init) => client!.fetchFastApi({ resourceReleaseUid: release,path: url },init)),signal => client!.requestFastApiCredential({ resourceReleaseUid: release },{ signal }));
      },onFastApiStateChange: state => {
        if(applicationReady&&state.resourceReleaseUid===release&&disconnected.has(state.status)) {
          generation++; startup?.abort(); applicationReady=false; setReady(null); setPhase(1);
          setError("The Base connection changed. Retry to verify access and reload the application.");
        }
      },onProtocolError: message => { generation++; startup?.abort(); applicationReady=false; setReady(null); setError(message); }
});
    const listener=(event: MessageEvent) => client?.handleMessage(event);
    window.addEventListener("message",listener); client.announceReady();
    const timeout=setTimeout(() => { if(!actor) setError("Command Center did not initialize Base. Retry the connection."); },20000);
    return () => { controller.abort(); clearTimeout(timeout); window.removeEventListener("message",listener); client?.dispose(); };
  },[attempt]);
  const parts=path.split("/").filter(Boolean),resourceKey=parts[0]||"parties";
  const info=ready?.resources.find(resource => resource.key===resourceKey)??ready?.resources.find(resource => resource.key==="parties");
  useEffect(() => setHasSingleton(false),[resourceKey]);
  const definition=useMemo(() => ready&&info? ready.api.definition(info):null,[ready,info]);
  const application=useMemo(() => ready? defineNavigationApplication({ id: "base",label: "ERP Base",href: "#/parties",icon: Icon,defaultDestinationId: "parties",subApplications: [{ id: "base.main",label: "ERP Base",destinations: (ready?.resources??[]).map(resource => ({ id: resource.key,label: resource.label,href: `#/${resource.key}`,icon: Icon })) }] }):null,[ready]);
  return <CommandCenterLocalizationProvider locale={locale} translate={() => undefined}>
    {!ready||!info||!definition||!application? <ApplicationStatusScreen variant="viewport" state={error? "error":"loading"} title={error? "Base is unavailable":"Preparing ERP Base"} message={error||"Connecting to the shared business foundation."} stages={["Initialize session","Connect API","Verify Base readiness"].map((label,index) => ({ id: String(index),label,status: index<phase? "complete":index===phase? error? "error":"active":"pending" }))} action={error? { label: "Retry",onSelect: () => setAttempt(value => value+1) }:undefined} />:<ApplicationNavigationPanelShell application={application} activeDestinationId={info.key} menuOpen={menuOpen} onMenuOpenChange={setMenuOpen} onNavigate={intent => navigate(`/${intent.destinationId}`)} presentation="auto"><ApplicationPage maxWidth="wide" className="base-page">
      {parts[1]? <Editor key={`${info.key}/${parts[1]}`} api={ready.api} info={info} uid={parts[1]} back={() => navigate(`/${info.key}`)} />:<ResourceListPage key={info.key} definition={definition} tablePresentation="auto" searchable refreshable pageSize={25} navigation={{ open: intent => navigate(`/${intent.resource}/${intent.uid}`) }} onResult={result => setHasSingleton(result.pageInfo.totalItems>0)} primaryActions={[...(info.can_write&&!(hasSingleton&&["settings","preferences"].includes(info.key))? [{ id: "create",label: "New record",tone: "primary" as const,onSelect: () => navigate(`/${info.key}/new`) }]:[]),{ id: "help",label: "Help",onSelect: () => { window.location.href=`/docs/${info.key}/`; } }]} />}
    </ApplicationPage></ApplicationNavigationPanelShell>}
  </CommandCenterLocalizationProvider>;
}
