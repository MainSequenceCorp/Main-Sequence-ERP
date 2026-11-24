import './commerce.css';
import {useEffect,useMemo,useRef,useState} from 'react';
import {Button,Input} from '@dev-mainsequence/command-center-sdk/controls';
import {ApplicationCard,ApplicationPage,ApplicationPageStack} from '@dev-mainsequence/command-center-sdk/layout';
import {applyThemePresetToRoot,quartzLightTheme,mainSequenceSpaceTheme} from '@dev-mainsequence/command-center-sdk/theme';
import {FormField} from '../FormField';
import {ApiError,CommerceApi} from './api';
const ROOT='/api/commerce-public/v1';
type PageInfo={pageIndex:number;pageSize:number;totalItems:number;hasNextPage:boolean;hasPreviousPage:boolean};
type Offer={uid:string;version:number;name:string;description:string;unit_price:string;unit_name:string;increment:string};
type Site={uid:string;version:number;name:string;slug:string;body:string;currency_code:string;checkout_enabled:boolean;offers:Offer[];pageInfo:PageInfo};
type Order={uid:string;reference:string;state:string;net_total:string;currency_code:string;lines:{name:string;quantity:string;unit_name:string;unit_price:string}[];payment:Record<string,string>};
type Portal={site_uid:string;expires_at:string;items:Order[];pageInfo:PageInfo};
type BasketLine=Offer&{quantity:string};
export default function Storefront(){
 const local=window.parent===window&&window.location.port==='38762'&&['127.0.0.1','localhost','[::1]'].includes(window.location.hostname);
 const slug=decodeURIComponent(window.location.pathname.split('/')[2]??'');
 const [dark,setDark]=useState(false);
 const token=useRef(''),requestUid=useRef(crypto.randomUUID()),pendingRef=useRef(false),unsaved=useRef(false);
 const [site,setSite]=useState<Site|null>(null),[loading,setLoading]=useState(true),[loadError,setLoadError]=useState(''),[error,setError]=useState(''),[sitePage,setSitePage]=useState(0),[siteReload,setSiteReload]=useState(0),[code,setCode]=useState(''),[portal,setPortal]=useState<Portal|null>(null),[basket,setBasket]=useState<BasketLine[]>([]),[pending,setPending]=useState(false),[blocked,setBlocked]=useState<'uncertain'|'stale'|null>(null),[order,setOrder]=useState<Order|null>(null);
 const api=useMemo(()=>new CommerceApi((url,init)=>fetch(url,{...init,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',headers:{...init.headers,...(token.current&&url.startsWith(ROOT+'/checkouts')?{'X-Portal-Token':token.current}:{})}})),[]);
 useEffect(()=>{applyThemePresetToRoot(document.documentElement,{theme:dark?mainSequenceSpaceTheme:quartzLightTheme});},[dark]);
 useEffect(()=>{const unload=(event:BeforeUnloadEvent)=>{if(unsaved.current||pendingRef.current){event.preventDefault();event.returnValue='';}};window.addEventListener('beforeunload',unload);return()=>window.removeEventListener('beforeunload',unload);},[]);
 useEffect(()=>{unsaved.current=basket.length>0||blocked==='uncertain';},[basket,blocked]);
 useEffect(()=>{if(!local)return;const controller=new AbortController();setLoading(true);setLoadError('');void api.request<Site>({path:`${ROOT}/sites/${encodeURIComponent(slug)}/`,query:{page_index:sitePage,page_size:10},signal:controller.signal}).then(data=>{if(!controller.signal.aborted){setSite(data);document.title=data.name;}}).catch(cause=>{if(!controller.signal.aborted)setLoadError(cause.message);}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});return()=>controller.abort();},[api,slug,sitePage,siteReload,local]);
 const refreshPortal=async(page=portal?.pageInfo.pageIndex??0)=>{try{const data=await api.request<Portal>({path:ROOT+'/checkouts/',query:{page_index:page,page_size:10}});if(site&&data.site_uid!==site.uid)throw new Error('This access code belongs to a different website.');setPortal(data);if(order)setOrder(await api.request<Order>({path:`${ROOT}/checkouts/${order.uid}/`}));}catch(cause){if(cause instanceof ApiError&&cause.status===403){token.current='';setCode('');setPortal(null);setOrder(null);}throw cause;}};
 const openPortal=async()=>{if(pendingRef.current)return;pendingRef.current=true;setPending(true);setError('');token.current=code;try{await refreshPortal(0);setCode('');}catch(cause){token.current='';setPortal(null);setError(cause instanceof Error?cause.message:'Portal access failed');}finally{pendingRef.current=false;setPending(false);}};
 const endPortal=()=>{token.current='';setCode('');setPortal(null);setOrder(null);setBasket([]);setBlocked(null);setError('');requestUid.current=crypto.randomUUID();unsaved.current=false;};
 const accepted=async(row:Order)=>{setOrder(row);setBasket([]);setBlocked(null);unsaved.current=false;requestUid.current=crypto.randomUUID();try{const data=await api.request<Portal>({path:ROOT+'/checkouts/',query:{page_size:10}});setPortal(data);}catch{setError('The order is saved. Refresh portal history to see the latest list.');}};
 const checkout=async()=>{if(!site||!portal||pendingRef.current||blocked||!basket.length)return;pendingRef.current=true;setPending(true);setError('');try{const row=await api.request<Order>({path:ROOT+'/checkouts/',method:'POST',body:{request_uid:requestUid.current,expected_site_version:site.version,lines:basket.map(line=>({offer_uid:line.uid,expected_version:line.version,quantity:line.quantity}))}});await accepted(row);}catch(cause){const uncertain=!(cause instanceof ApiError)||cause.status>=500;setError(`${cause instanceof Error?cause.message:'Checkout failed'}${uncertain?' The result is uncertain. Check this checkout before another attempt.':''}`);if(uncertain)setBlocked('uncertain');else if(cause instanceof ApiError&&cause.status===409)setBlocked('stale');}finally{pendingRef.current=false;setPending(false);}};
 const recover=async()=>{if(pendingRef.current)return;pendingRef.current=true;setPending(true);try{const row=await api.request<Order>({path:`${ROOT}/checkouts/${requestUid.current}/`});await accepted(row);setError('');}catch(cause){if(cause instanceof ApiError&&cause.status===404){setBlocked(null);setError('No saved checkout was found for this attempt. You may retry the same basket.');}else setError(cause instanceof Error?cause.message:'Could not check the saved checkout');}finally{pendingRef.current=false;setPending(false);}};
 if(!local)return <ApplicationPage className="commerce-page" maxWidth="wide"><ApplicationCard><h1>Customer website unavailable</h1><p>This customer website has not been connected to a public deployment.</p></ApplicationCard></ApplicationPage>;
 return <ApplicationPage className="commerce-page" maxWidth="wide"><ApplicationPageStack>
 <ApplicationCard><ApplicationPageStack><h1>{site?.name??'Customer website'}</h1><p>Browse services and use your access code to place an order or review recorded payments.</p><Button onClick={()=>setDark(value=>!value)}>{dark?'Use light theme':'Use dark theme'}</Button><Button onClick={()=>window.open("/docs/commerce/grants/","_blank","noopener,noreferrer")}>Portal help</Button></ApplicationPageStack></ApplicationCard>
 {loading&&<p role="status">Loading website…</p>}{loadError&&<ApplicationCard><p role="alert">{loadError}</p><Button onClick={()=>setSiteReload(n=>n+1)}>Retry website</Button></ApplicationCard>}
 {site&&!loadError&&<><ApplicationCard><ApplicationPageStack>{site.body.split('\n').map((line,i)=><p key={i}>{line}</p>)}<p>Prices are in {site.currency_code} and exclude tax. Checkout places a service order; it does not process payment.</p></ApplicationPageStack></ApplicationCard>
 <h2>Services</h2>{site.offers.map(offer=><ApplicationCard key={offer.uid} header={<h3>{offer.name}</h3>}><ApplicationPageStack><p>{offer.description}</p><p>{offer.unit_price} {site.currency_code} per {offer.unit_name}</p><Button className="commerce-wrap" disabled={pending||!!blocked||!site.checkout_enabled||basket.some(line=>line.uid===offer.uid)||basket.length>=20} onClick={()=>setBasket(current=>[...current,{...offer,quantity:'1'}])}>Add {offer.name}</Button></ApplicationPageStack></ApplicationCard>)}
 {!site.offers.length&&<p>No services are currently published.</p>}{!site.checkout_enabled&&<p>Ordering is currently unavailable. You can still browse published services.</p>}
 <ApplicationCard><ApplicationPageStack><p>{site.pageInfo.totalItems} published services · page {site.pageInfo.pageIndex+1}</p><Button disabled={loading||!site.pageInfo.hasPreviousPage} onClick={()=>setSitePage(n=>n-1)}>Previous services</Button><Button disabled={loading||!site.pageInfo.hasNextPage} onClick={()=>setSitePage(n=>n+1)}>Next services</Button></ApplicationPageStack></ApplicationCard>
 <ApplicationCard header={<h2>Customer portal</h2>}><ApplicationPageStack>
  {!portal?<form onSubmit={e=>{e.preventDefault();void openPortal();}}><ApplicationPageStack>
   <FormField label="Access code" help="Paste the access code the merchant supplied for this website." required disabled={pending}>
    <Input placeholder="Paste your access code" type="password" autoComplete="off" value={code} maxLength={128} required onChange={e=>setCode(e.target.value)}/>
   </FormField>
   <p>The code stays in this tab and is cleared when you end portal access or reload.</p>
   <Button type="submit" pending={pending}>Open portal</Button>
  </ApplicationPageStack></form>:<>
   <p>Portal access expires {new Date(portal.expires_at).toLocaleString()}.</p>
   <Button disabled={pending} onClick={()=>void refreshPortal().catch(cause=>setError(cause.message))}>Refresh recorded orders</Button>
   <Button disabled={pending} onClick={endPortal}>End portal access</Button>
  </>}
 </ApplicationPageStack></ApplicationCard>
 {error&&<ApplicationCard><ApplicationPageStack><p role="alert">{error}</p>{blocked==='uncertain'&&<Button pending={pending} onClick={()=>void recover()}>Check saved checkout</Button>}{blocked==='stale'&&<Button onClick={()=>{setBasket([]);setBlocked(null);setError('Review the current offers and add services again.');setSiteReload(n=>n+1);requestUid.current=crypto.randomUUID();}}>Reload offers and review basket</Button>}</ApplicationPageStack></ApplicationCard>}
 <ApplicationCard header={<h2>Your basket</h2>}><form onSubmit={e=>{e.preventDefault();void checkout();}}><ApplicationPageStack>
  {basket.length?basket.map(line=><ApplicationCard key={line.uid}><ApplicationPageStack>
   <p>{line.name} · {line.unit_price} {site.currency_code} per {line.unit_name}</p>
   <FormField label={`Quantity — ${line.name}`} help={`Enter a positive quantity in multiples of ${line.increment}.`} required disabled={pending||!!blocked}>
    <Input placeholder={`e.g. ${line.increment}`} required inputMode="decimal" value={line.quantity} onChange={e=>setBasket(current=>current.map(x=>x.uid===line.uid?{...x,quantity:e.target.value}:x))}/>
   </FormField>
   <p>Quantity increment: {line.increment}</p>
   <Button className="commerce-wrap" disabled={pending||!!blocked} onClick={()=>setBasket(current=>current.filter(x=>x.uid!==line.uid))}>Remove {line.name}</Button>
  </ApplicationPageStack></ApplicationCard>):<p>Your basket is empty.</p>}
  <p>The saved order confirms the final rounded net amount. The merchant prepares tax and payment information separately.</p>
  <Button type="submit" variant="primary" pending={pending} disabled={!portal||!basket.length||!!blocked||!site.checkout_enabled}>Place service order</Button>
 </ApplicationPageStack></form></ApplicationCard>
 {order&&<ApplicationCard header={<h2>Order {order.reference}</h2>}><ApplicationPageStack><p>Order placed · net {order.net_total} {order.currency_code}</p>{order.lines.map((line,i)=><p key={i}>{line.name}: {line.quantity} {line.unit_name} at {line.unit_price} {order.currency_code}</p>)}<p>Recorded payment: {order.payment.status.replaceAll('_',' ')}</p>{order.payment.invoice_reference&&<p>{order.payment.invoice_reference} · total {order.payment.total}, recorded allocation {order.payment.allocated}, remaining {order.payment.remaining} {order.currency_code}</p>}<p>{order.payment.message}</p></ApplicationPageStack></ApplicationCard>}
 {portal&&<ApplicationCard header={<h2>Your recorded orders</h2>}><ApplicationPageStack>{portal.items.map(row=><Button className="commerce-wrap" key={row.uid} disabled={pending} onClick={()=>setOrder(row)}>{row.reference} · {row.net_total} {row.currency_code} · {row.payment.status.replaceAll('_',' ')}</Button>)}{!portal.items.length&&<p>No orders have been placed with this access code.</p>}<Button disabled={pending||!portal.pageInfo.hasPreviousPage} onClick={()=>void refreshPortal(portal.pageInfo.pageIndex-1).catch(cause=>setError(cause.message))}>Previous orders</Button><Button disabled={pending||!portal.pageInfo.hasNextPage} onClick={()=>void refreshPortal(portal.pageInfo.pageIndex+1).catch(cause=>setError(cause.message))}>Next orders</Button></ApplicationPageStack></ApplicationCard>}
 </>}
 </ApplicationPageStack></ApplicationPage>;
}
