"use client";
import {useCallback,useEffect,useMemo,useState} from "react";
import {Eye,KeyRound,Loader2,RefreshCw,Trash2} from "lucide-react";
import {Badge} from "@/components/ui/badge";
import {Button} from "@/components/ui/button";
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle} from "@/components/ui/dialog";
import {useOmnvid} from "@/hooks/use-omnvid-state";
import {deleteAtlasVisionModel,listAtlasVisionModels,saveAtlasVisionModels,type AtlasVisionModel} from "@/lib/atlas-models";
import {ATLAS_PROVIDER_CATALOG} from "@/lib/atlas-provider-catalog";
async function readJson<T>(response:Response):Promise<T>{
 const body=await response.text();let data:any={};try{data=body?JSON.parse(body):{};}catch{throw new Error(`Provider test returned a non-JSON response (HTTP ${response.status}).`);}
 if(!response.ok)throw new Error(typeof data.error==="string"?data.error:`Provider test failed (HTTP ${response.status}).`);return data as T;
}
type DiscoveryResult={status:string;models?:Array<{id:string;vision:boolean|null}>;checkedAt?:string;error?:string};
const CHECK_INTERVAL=6*60*60*1000;
export function AiModelSettingsDialog({open,onOpenChange}:{open:boolean;onOpenChange:(open:boolean)=>void}){
 const{activeProfile}=useOmnvid();const[models,setModels]=useState<AtlasVisionModel[]>([]);
 const[providerId,setProviderId]=useState(ATLAS_PROVIDER_CATALOG[0].id);const[apiKey,setApiKey]=useState("");const[cloudflareAccountId,setCloudflareAccountId]=useState("");const[testing,setTesting]=useState(false);const[message,setMessage]=useState("");const[checking,setChecking]=useState(false);const[lastCheck,setLastCheck]=useState("");
 const provider=useMemo(()=>ATLAS_PROVIDER_CATALOG.find(entry=>entry.id===providerId)??ATLAS_PROVIDER_CATALOG[0],[providerId]);
 const savedProviderModels=models.filter(entry=>entry.provider===provider.label);
 const refresh=useCallback(()=>setModels(listAtlasVisionModels(activeProfile.id)),[activeProfile.id]);
 useEffect(()=>{refresh();},[activeProfile.id,open,refresh]);
 useEffect(()=>{const handler=()=>refresh();window.addEventListener("omnvid:ai-models-updated",handler);return()=>window.removeEventListener("omnvid:ai-models-updated",handler);},[refresh]);
 useEffect(()=>{setApiKey(savedProviderModels[0]?.apiKey??"");},[providerId,models]);
 const checkProvider=useCallback(async(targetProvider:typeof ATLAS_PROVIDER_CATALOG[number],entries:AtlasVisionModel[])=>{
  const existing=entries.filter(entry=>entry.provider===targetProvider.label);if(!existing.length)return "No saved API key.";
  const key=existing[0].apiKey;const baseUrl=existing[0].baseUrl;
  const response=await fetch("/api/atlas-models",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({providerId:targetProvider.id,baseUrl,apiKey:key}),cache:"no-store"});
  const result=await readJson<DiscoveryResult>(response);
  if(result.status!=="ok"||!result.models)return result.error??"Catalogue could not be checked.";
  const remote=new Map(result.models.map(model=>[model.id,model]));
  const updated=entries.map(entry=>{
   if(entry.provider!==targetProvider.label)return entry;
   const found=remote.get(entry.model);
   return {...entry,availability:found?("available" as const):("missing" as const),lastCheckedAt:result.checkedAt,healthMessage:found?undefined:"Model ID was not returned by the provider catalogue."};
  });
  const known=new Set(existing.map(entry=>entry.model));
  const additions=result.models.filter(model=>!known.has(model.id)).map(model=>({
   id:`${targetProvider.id}:${model.id}`,provider:targetProvider.label,model:model.id,baseUrl,apiKey:key,
   visionCapable:model.vision===true,availability:"available" as const,lastCheckedAt:result.checkedAt,
   healthMessage:model.vision===null?"Modality not declared by provider; treated as text-only until verified.":undefined,
  }));
  saveAtlasVisionModels(activeProfile.id,[...updated,...additions]);refresh();window.dispatchEvent(new Event("omnvid:ai-models-updated"));
  return `Checked ${result.models.length} models. ${additions.length} new model(s) added; missing IDs marked without deleting them.`;
 },[activeProfile.id,refresh]);
 const checkAll=useCallback(async()=>{
  const current=listAtlasVisionModels(activeProfile.id);const providers=ATLAS_PROVIDER_CATALOG.filter(item=>current.some(entry=>entry.provider===item.label));
  if(!providers.length){setMessage("Add a provider API key first. Its models will then be checked automatically.");return;}
  setChecking(true);const outcomes:string[]=[];
  for(const item of providers){try{outcomes.push(`${item.label}: ${await checkProvider(item,current)}`);}catch(error){outcomes.push(`${item.label}: ${error instanceof Error?error.message:"check failed"}`);}}
  setLastCheck(new Date().toLocaleString());setMessage(outcomes.join(" | "));setChecking(false);
 },[activeProfile.id,checkProvider]);
 useEffect(()=>{
  if(!open)return;
  const current=listAtlasVisionModels(activeProfile.id);
  const latest=Math.max(0,...current.map(entry=>entry.lastCheckedAt?Date.parse(entry.lastCheckedAt):0));
  if(!latest||Date.now()-latest>CHECK_INTERVAL)void checkAll();
  const timer=window.setInterval(()=>void checkAll(),CHECK_INTERVAL);
  return()=>window.clearInterval(timer);
 },[open,activeProfile.id,checkAll]);
 const saveProvider=async()=>{
  const key=apiKey.trim();if(!key)return;const baseUrl=provider.id==="cloudflare"?provider.baseUrl.replace("{_CF_ACCOUNT_ID}",cloudflareAccountId.trim()):provider.baseUrl;if(baseUrl.includes("{_CF_ACCOUNT_ID}")){setMessage("Enter your Cloudflare account ID to complete its API endpoint.");return;}setTesting(true);setMessage("");
  try{
   const testModel=provider.models.find(entry=>entry.vision)??provider.models[0];if(!testModel)throw new Error("This provider has no preconfigured models.");
   await readJson<{ok?:boolean}>(await fetch("/api/atlas-model",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({baseUrl,model:testModel.id,apiKey:key,test:true,vision:testModel.vision})}));
   const entries:AtlasVisionModel[]=provider.models.map(entry=>({id:`${provider.id}:${entry.id}`,provider:provider.label,model:entry.id,baseUrl,apiKey:key,visionCapable:entry.vision}));
   saveAtlasVisionModels(activeProfile.id,entries);refresh();window.dispatchEvent(new Event("omnvid:ai-models-updated"));
   setMessage(`${provider.label} connected. Checking its live model catalogue...`);
   const outcome=await checkProvider(provider,listAtlasVisionModels(activeProfile.id));setMessage(`${provider.label} connected. ${outcome}`);
  }catch(cause){setMessage(cause instanceof Error?cause.message:"Provider key could not be verified.");}finally{setTesting(false);}
 };
 return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="w-[min(94vw,720px)] max-h-[88dvh] overflow-y-auto">
  <DialogHeader><DialogTitle className="flex items-center gap-2"><KeyRound className="size-4"/>Manage API Keys</DialogTitle><DialogDescription>Provider endpoints are preconfigured. Model catalogues are checked on opening and every six hours while this dialog is open. Only your provider API key is required (plus Cloudflare account ID).</DialogDescription></DialogHeader>
  <section className="space-y-3"><div className="flex items-center justify-between gap-2"><h3 className="text-sm font-semibold">Configured providers and models</h3><div className="flex items-center gap-2"><Badge variant="outline">{new Set(models.map(entry=>entry.provider)).size} providers · {models.length} models</Badge><Button size="sm" variant="outline" disabled={checking||!models.length} onClick={()=>void checkAll()}><RefreshCw className={`mr-1.5 size-3.5 ${checking?"animate-spin":""}`}/>Check now</Button></div></div>
   {lastCheck&&<p className="text-[10px] text-muted-foreground">Last check: {lastCheck}</p>}
   {models.length?<div className="max-h-56 space-y-1.5 overflow-y-auto">{models.map(entry=><div key={entry.id} className="flex min-w-0 items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs">
    {entry.visionCapable?<Eye className="size-4 shrink-0 text-primary"/>:<KeyRound className="size-4 shrink-0 text-muted-foreground"/>}<span className="min-w-0 flex-1 truncate" title={entry.healthMessage}>{entry.provider} · {entry.model}</span><Badge variant="secondary">{entry.visionCapable?"Text + Vision":"Text"}</Badge><Badge variant={entry.availability==="missing"?"destructive":entry.availability==="available"?"default":"outline"}>{entry.availability??"Not checked"}</Badge>
    <Button variant="ghost" size="icon" className="size-7 text-destructive" onClick={()=>{deleteAtlasVisionModel(activeProfile.id,entry.id);refresh();window.dispatchEvent(new Event("omnvid:ai-models-updated"));}} aria-label={`Remove ${entry.model}`}><Trash2 className="size-3.5"/></Button>
   </div>)}</div>:<p className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">No provider keys configured yet.</p>}
  </section>
  <section className="space-y-3 border-t border-border pt-4"><div><h3 className="text-sm font-semibold">Add or update a provider key</h3><p className="mt-1 text-[11px] text-muted-foreground">One key automatically registers the provider's predefined models, then checks its live catalogue.</p></div>
   <label className="block space-y-1.5 text-xs font-medium">Provider<select value={providerId} onChange={event=>{setProviderId(event.target.value);setMessage("");}} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">{ATLAS_PROVIDER_CATALOG.map(entry=><option key={entry.id} value={entry.id}>{entry.label} · {entry.note}</option>)}</select></label>
   <div className="rounded-lg border border-border bg-muted/20 p-3 text-xs"><div className="flex flex-wrap items-center justify-between gap-2"><strong>{provider.label} model presets</strong><a href={provider.keyUrl} target="_blank" rel="noreferrer" className="text-primary underline underline-offset-2">Get API key</a></div>
    <p className="mt-1 break-all text-[10px] text-muted-foreground">Base API URL: {provider.baseUrl}</p><div className="mt-2 grid gap-1 sm:grid-cols-2">{provider.models.map(entry=><div key={entry.id} className="flex min-w-0 items-center gap-2"><Badge variant="outline" className="shrink-0">{entry.vision?"Vision":"Text"}</Badge><span className="truncate font-mono text-[10px]" title={entry.id}>{entry.id}</span></div>)}</div>
   </div>
   {provider.id==="cloudflare"&&<input value={cloudflareAccountId} onChange={event=>setCloudflareAccountId(event.target.value)} placeholder="Cloudflare account ID (required for this provider)" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"/>}<input type="password" value={apiKey} onChange={event=>setApiKey(event.target.value)} placeholder={`${provider.label} API key`} autoComplete="new-password" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"/>
   <div className="flex flex-wrap items-center gap-2"><Button size="sm" disabled={testing||!apiKey.trim()||(provider.id==="cloudflare"&&!cloudflareAccountId.trim())} onClick={()=>void saveProvider()}>{testing?<Loader2 className="mr-1.5 size-3.5 animate-spin"/>:<KeyRound className="mr-1.5 size-3.5"/>}{savedProviderModels.length?"Verify and update key":"Verify and add provider"}</Button>{message&&<span role="status" className="text-xs text-muted-foreground">{message}</span>}</div>
   <p className="text-[10px] leading-relaxed text-muted-foreground">Catalogue checks use the API key stored for each provider. Missing model IDs are marked but not automatically deleted. A catalogue listing proves that the ID exists, not that inference is healthy or that the model accepts images. Providers without a compatible /models endpoint are left unchanged. Checks run while OmniVid is open, not while the app is fully closed.</p>
  </section>
 </DialogContent></Dialog>;
}