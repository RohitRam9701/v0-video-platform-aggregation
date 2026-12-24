"use client";
import { useEffect, useMemo, useState } from "react";
import { AudioLines, Bookmark, BookOpen, BrainCircuit, Captions, Check, Clipboard, Copy, Edit3, FolderPlus, LibraryBig, MessageSquareText, MoreHorizontal, NotebookPen, Pause, Play, Quote, Search, Settings2, Sparkles, Trash2, Volume2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LearningLibraryPanel } from "@/components/learning-library-panel";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import { listAtlasVisionModels } from "@/lib/atlas-models";
import { formatTimecode, type NativeVideo, type SrtCue } from "@/lib/native-videos";

type Tab = "transcript" | "analysis" | "library" | "description";
type Kind = "Vocabulary" | "Sentences" | "Phrases" | "Notes";
type Item = { id:string; kind:Kind; text:string; translation:string; explanation:string; collections:string[]; time:number; videoId:string; videoTitle:string; createdAt:number };
type Collection = { id:string; kind:Kind; name:string };
type Analysis = { overview:string; keyTakeaways:string; detailedAnalysis:string; faqs:string; verification:string };
type TranslationEngine = "deepl" | "google" | "microsoft" | "sarvam" | "bhashini" | "lingvanex" | "baidu" | "yandex" | "gemini" | "openai" | "atlas";
type TranslationConfig = { engine:TranslationEngine; deeplKey:string; googleKey:string; microsoftKey:string; microsoftRegion:string; providerKeys:Record<string,string>; baiduAppId:string; baiduSecret:string; bhashiniServiceId:string; geminiModel:string; openaiModel:string };
const DEFAULT_TRANSLATION_CONFIG:TranslationConfig={engine:"deepl",deeplKey:"",googleKey:"",microsoftKey:"",microsoftRegion:"",providerKeys:{},baiduAppId:"",baiduSecret:"",bhashiniServiceId:"ai4bharat/indictrans-v2-all-gpu--t4",geminiModel:"gemini-2.5-flash",openaiModel:"gpt-4o-mini"};
const KINDS:Kind[]=["Vocabulary","Sentences","Phrases","Notes"];
const LANGUAGES=["English","Hindi","Bengali","Urdu","Spanish","French","German","Arabic","Chinese (Simplified)","Japanese","Korean","Tamil","Telugu","Marathi","Gujarati","Punjabi"];
const parseObject=(raw:string):Record<string,unknown>=>{const text=raw.trim().replace(/^\x60{3}(?:json)?\s*/i,"").replace(/\s*\x60{3}$/,"");const a=text.indexOf("{"),b=text.lastIndexOf("}");if(a<0||b<=a)throw new Error("The model returned invalid structured output.");return JSON.parse(text.slice(a,b+1));};

export function NativeVideoIntelligencePanel({video,cues,current,onSeek,sync,onSyncChange}:{video:NativeVideo;cues:SrtCue[];current:number;onSeek:(seconds:number)=>void;sync:boolean;onSyncChange:(enabled:boolean)=>void}) {
 const {activeProfile}=useOmnvid();
 const models=listAtlasVisionModels(activeProfile.id);
 const [tab,setTab]=useState<Tab>("transcript"),[analysisSection,setAnalysisSection]=useState<"overview"|"detailed"|"faqs"|"verification">("overview"),[query,setQuery]=useState("");
 const [sourceLanguage,setSourceLanguage]=useState("Auto-detect"),[targetLanguage,setTargetLanguage]=useState("English"),[translations,setTranslations]=useState<Record<string,string>>({}),[refinedCues,setRefinedCues]=useState<Record<string,string>>({});
 const [translationSettings,setTranslationSettings]=useState<{profileId:string;ready:boolean;config:TranslationConfig}>({profileId:"",ready:false,config:DEFAULT_TRANSLATION_CONFIG});
 const translationStorageKey="omnvid.subtitle-translation.v1."+activeProfile.id;
 const [analysis,setAnalysis]=useState<Analysis|null>(null),[explanations,setExplanations]=useState<Record<string,string>>({});const [sourceDrawerOpen,setSourceDrawerOpen]=useState(false),[analysisSource,setAnalysisSource]=useState("");const [faqOpen,setFaqOpen]=useState<Record<number,boolean>>({0:true});
 const [modelId,setModelId]=useState(""),[busy,setBusy]=useState(""),[error,setError]=useState(""),[settings,setSettings]=useState(false),[translationSecretVisible,setTranslationSecretVisible]=useState(false),[transcriptStatus,setTranscriptStatus]=useState("Original"),[transcriptEngine,setTranscriptEngine]=useState("Uploaded subtitle track"),[transcriptVersion,setTranscriptVersion]=useState(1),[librarySettings,setLibrarySettings]=useState(false),[displaySettingsOpen,setDisplaySettingsOpen]=useState(false),[languageMenuOpen,setLanguageMenuOpen]=useState(false),[showOriginal,setShowOriginal]=useState(true),[showTranslation,setShowTranslation]=useState(true),[textSize,setTextSize]=useState<"sm"|"md"|"lg">("md"),[bookmarks,setBookmarks]=useState<Record<string,boolean>>({}),[libraryMenu,setLibraryMenu]=useState(false),[sortOrder,setSortOrder]=useState("newest"),[sourceFilter,setSourceFilter]=useState("all");
 const [items,setItems]=useState<Item[]>([]),[collections,setCollections]=useState<Collection[]>([]),[loaded,setLoaded]=useState(false);
 const [kind,setKind]=useState<Kind>("Vocabulary"),[collectionFilter,setCollectionFilter]=useState("all");
 const [saveCue,setSaveCue]=useState<SrtCue|null>(null),[saveKind,setSaveKind]=useState<Kind>("Sentences"),[saveCollections,setSaveCollections]=useState<string[]>([]);
 const [note,setNote]=useState(""),[editId,setEditId]=useState(""),[editText,setEditText]=useState(""),[editTranslation,setEditTranslation]=useState("");
 const [newCollection,setNewCollection]=useState(""),[renameId,setRenameId]=useState(""),[renameText,setRenameText]=useState(""),[menuId,setMenuId]=useState(""),[reportCue,setReportCue]=useState(""),[reportText,setReportText]=useState("");
 const [voices,setVoices]=useState<SpeechSynthesisVoice[]>([]),[voiceName,setVoiceName]=useState(""),[rate,setRate]=useState(1);
 const [readText,setReadText]=useState(""),[readKey,setReadKey]=useState(""),[reading,setReading]=useState(false),[paused,setPaused]=useState(false),[readBar,setReadBar]=useState(false),[speechPos,setSpeechPos]=useState<{key:string;index:number;length:number}|null>(null);
 const storageKey="omnivid.learning-library.v2."+activeProfile.id;
 const bookmarkStorageKey="omnivid.transcript-bookmarks.v1."+activeProfile.id+"."+video.id;
 const model=models.find(m=>m.id===modelId)||models[0];
 const activeCue=sync?cues.find(c=>current>=c.start&&current<=c.end):undefined;
 const filteredCues=useMemo(()=>cues.map((cue,index)=>({cue,index})).filter(({cue})=>(cue.text+" "+(translations[String(cue.start)]||"")).toLowerCase().includes(query.toLowerCase().trim())),[cues,translations,query]);
 const filteredItems=useMemo(()=>items.filter(item=>item.kind===kind&&(sourceFilter==="all"||item.videoId===video.id)&&(collectionFilter==="all"||(collectionFilter==="unorganized"?item.collections.length===0:item.collections.includes(collectionFilter)))&&(item.text+" "+item.translation+" "+item.explanation+" "+item.videoTitle).toLowerCase().includes(query.toLowerCase().trim())).sort((a,b)=>sortOrder==="oldest"?a.createdAt-b.createdAt:sortOrder==="az"?a.text.localeCompare(b.text):b.createdAt-a.createdAt),[items,kind,sourceFilter,video.id,collectionFilter,query,sortOrder]);
 useEffect(()=>{try{const saved=JSON.parse(localStorage.getItem(translationStorageKey)||"{}") as Partial<TranslationConfig>;setTranslationSettings({profileId:activeProfile.id,ready:true,config:{...DEFAULT_TRANSLATION_CONFIG,...saved}});}catch{setTranslationSettings({profileId:activeProfile.id,ready:true,config:DEFAULT_TRANSLATION_CONFIG});}},[activeProfile.id,translationStorageKey]);
 useEffect(()=>{if(translationSettings.ready&&translationSettings.profileId===activeProfile.id){try{localStorage.setItem(translationStorageKey,JSON.stringify(translationSettings.config));}catch{setError("Translation settings could not be saved in browser storage.");}}},[translationSettings,activeProfile.id,translationStorageKey]);
 useEffect(()=>{setLoaded(false);try{const d=JSON.parse(localStorage.getItem(storageKey)||"{}");setItems(Array.isArray(d.items)?d.items:[]);setCollections(Array.isArray(d.collections)?d.collections:[]);}catch{setItems([]);setCollections([]);}setLoaded(true);},[storageKey]);
 useEffect(()=>{if(loaded){try{localStorage.setItem(storageKey,JSON.stringify({items,collections}));}catch{setError("Learning Library could not be saved in browser storage.");}}},[storageKey,items,collections,loaded]);
 useEffect(()=>{setAnalysis(null);setTranslations({});setRefinedCues({});setTranscriptStatus("Original");setTranscriptEngine("Uploaded subtitle track");setTranscriptVersion(1);setExplanations({});setQuery("");stopRead();},[video.id]);
 useEffect(()=>{setAnalysisSource(cues.map(c=>refinedCues[String(c.start)]||c.text).join("\n"));},[video.id,cues,refinedCues]);
 useEffect(()=>{try{const saved=JSON.parse(localStorage.getItem(bookmarkStorageKey)||"{}");setBookmarks(saved&&typeof saved==="object"?saved:{});}catch{setBookmarks({});}},[bookmarkStorageKey]);
 useEffect(()=>{if(!models.length)setModelId("");else if(!models.some(m=>m.id===modelId))setModelId(models[0].id);},[models,modelId]);
 useEffect(()=>{if(!("speechSynthesis" in window))return;const load=()=>setVoices(window.speechSynthesis.getVoices());load();window.speechSynthesis.addEventListener("voiceschanged",load);return()=>window.speechSynthesis.removeEventListener("voiceschanged",load);},[]);
 useEffect(()=>()=>{if("speechSynthesis" in window)window.speechSynthesis.cancel();},[]);
 async function copy(text:string){try{await navigator.clipboard.writeText(text);}catch{setError("Clipboard access is blocked. Select text and use Ctrl+C.");}}
 function toggleTranscriptBookmark(key:string){setBookmarks(old=>{const next={...old,[key]:!old[key]};try{localStorage.setItem(bookmarkStorageKey,JSON.stringify(next));}catch{}return next;});}
 function stopRead(){if(typeof window!=="undefined"&&"speechSynthesis"in window)window.speechSynthesis.cancel();setReading(false);setPaused(false);setReadBar(false);setSpeechPos(null);}
 function speak(text:string,key:string){if(!("speechSynthesis"in window)){setError("Read Aloud is not supported in this browser.");return;}if(!text.trim())return;window.speechSynthesis.cancel();setReadBar(false);const utterance=new SpeechSynthesisUtterance(text);const voice=voices.find(v=>v.name===voiceName);if(voice){utterance.voice=voice;utterance.lang=voice.lang;}utterance.rate=rate;utterance.onstart=()=>{setReadBar(true);setReading(true);setPaused(false);};utterance.onboundary=e=>setSpeechPos({key,index:e.charIndex,length:e.charLength||1});utterance.onend=()=>{setReadBar(false);setReading(false);setPaused(false);setSpeechPos(null);};utterance.onerror=()=>{setReadBar(false);setReading(false);setPaused(false);setSpeechPos(null);};setReadText(text);setReadKey(key);setReading(false);setPaused(false);window.speechSynthesis.speak(utterance);}
 async function ask(prompt:string,maxTokens=1800){if(!model)throw new Error("Add a vision-capable model in Atlas Discovery Agent settings first.");const r=await fetch("/api/atlas-model",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({baseUrl:model.baseUrl,model:model.model,apiKey:model.apiKey,prompt,maxTokens})});const d=await r.json();if(!r.ok||!d.ok||typeof d.text!=="string")throw new Error(d.error||"AI request failed.");return d.text as string;}
 async function translate(language=targetLanguage){
  if(!cues.length){setError("Attach an SRT/VTT transcript first.");return;}
  setBusy("translate");setError("");
  try{
   const next:Record<string,string>={};
   const config=translationSettings.config;
   for(let n=0;n<cues.length;n+=10){
    const batch=cues.slice(n,n+10);
    let translated:string[]=[];
    if(config.engine==="atlas"){
     const raw=await ask("Translate every line from "+sourceLanguage+" into "+language+". If source language is Auto-detect, infer it from the lines. Return only JSON with a translations array containing index and translation fields. Keep exact index alignment. Input: "+JSON.stringify(batch.map((c,index)=>({index,text:c.text}))),1500);
     const parsed=parseObject(raw);
     if(!Array.isArray(parsed.translations))throw new Error("Atlas returned no translations array.");
     translated=new Array(batch.length).fill("");
     for(const entry of parsed.translations){if(entry&&typeof entry==="object"){const x=entry as {index?:number;translation?:string};if(Number.isInteger(x.index)&&typeof x.translation==="string"&&x.index!==undefined&&x.index>=0&&x.index<batch.length)translated[x.index]=x.translation;}}
    }else{
     const apiKey=config.providerKeys?.[config.engine]||(config.engine==="deepl"?config.deeplKey:config.engine==="google"?config.googleKey:config.engine==="microsoft"?config.microsoftKey:"");
     const response=await fetch("/api/subtitle-translate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({engine:config.engine,apiKey,region:config.microsoftRegion,appId:config.baiduAppId,appSecret:config.baiduSecret,serviceId:config.bhashiniServiceId,model:config.engine==="gemini"?config.geminiModel:config.openaiModel,sourceLanguage,targetLanguage:language,texts:batch.map(c=>refinedCues[String(c.start)]||c.text)})});
     const data=await response.json();
     if(!response.ok||!data.ok)throw new Error(data.error||"Translation provider request failed.");
     translated=Array.isArray(data.translations)?data.translations:[];
    }
    for(let i=0;i<batch.length;i++){if(typeof translated[i]==="string"&&translated[i].trim())next[String(batch[i].start)]=translated[i];}
   }
   setTranslations(old=>({...old,...next}));
   if(Object.keys(next).length!==cues.length)setError("Some lines were not translated. Retry to fill the missing lines.");
  }catch(e){setError(e instanceof Error?e.message:"Translation failed.");}
  finally{setBusy("");}
 }
 async function explain(cue:SrtCue){try{const text=await ask("Explain this sentence for a learner. Define difficult terms and give a short example if useful. Do not invent context. Video: "+video.title+"\nSentence: "+(refinedCues[String(cue.start)]||cue.text)+"\nTranslation: "+(translations[String(cue.start)]||"not available"),900);setExplanations(old=>({...old,[String(cue.start)]:text}));}catch(e){setError(e instanceof Error?e.message:"Explanation failed.");}}
 async function generateAnalysis(){const source=analysisSource.trim();if(!source){setError("Load a subtitle transcript or enter source text first.");return;}setBusy("analysis");setError("");try{const raw=await ask("Analyze the supplied video transcript only. Return valid JSON with string fields overview, keyTakeaways, detailedAnalysis, faqs, verification. overview: concise summary of topic and purpose. keyTakeaways: 4-8 distinct takeaways, one per line. detailedAnalysis: explain the concepts, reasoning, examples and relationships in coherent paragraphs. faqs: 4-6 question and answer pairs formatted as Q: question\\nA: answer. verification: assess each important factual claim against the supplied transcript, one per line formatted as [Supported] or [Needs citation] followed by the claim, then a short explanation on the next line. Do not claim external fact-checking or invent citations. Distinguish what the transcript says from what is independently verified. Video: "+video.title+"\\nTranscript/source text:\\n"+source.slice(0,18000),4200);const d=parseObject(raw);const result={overview:String(d.overview||""),keyTakeaways:String(d.keyTakeaways||""),detailedAnalysis:String(d.detailedAnalysis||""),faqs:String(d.faqs||""),verification:String(d.verification||"")};if(!Object.values(result).some(v=>v.trim()))throw new Error("The model returned empty sections.");setAnalysis(result);setAnalysisSection("overview");setFaqOpen({0:true});setSourceDrawerOpen(false);}catch(e){setError(e instanceof Error?e.message:"AI analysis failed.");}finally{setBusy("");}}
 async function detectSourceLanguage(){
  if(!cues.length){setError("Load an SRT/VTT transcript before detecting its language.");return;}
  if(!model){setError("Add a vision-capable model in Atlas Discovery Agent settings to detect the source language.");return;}
  setBusy("detect");setError("");
  try{
   const sample=cues.slice(0,30).map(c=>c.text).join("\n");
   const raw=await ask("Identify the primary language in this subtitle transcript. Return only JSON: {\\"language\\":\\"one exact language name\\"}. Choose from: "+LANGUAGES.join(", ")+". If mixed, choose the dominant language. Transcript:\\n"+sample,300);
   const detected=String(parseObject(raw).language||"").trim();
   const match=LANGUAGES.find(l=>l.toLowerCase()===detected.toLowerCase());
   if(!match)throw new Error("Unsupported language returned: "+(detected||"empty"));
   setSourceLanguage(match);setError("Detected source language: "+match+".");
  }catch(e){setError(e instanceof Error?e.message:"Source-language detection failed.");}
  finally{setBusy("");}
 }
 async function refineTranscript(){
  if(!cues.length){setError("Load an SRT/VTT transcript before running the high-accuracy pass.");return;}
  if(!model){setError("Add a vision-capable model in Atlas Discovery Agent settings to refine the transcript.");return;}
  setBusy("refine");setError("");
  try{
   const next:Record<string,string>={};
   for(let n=0;n<cues.length;n+=12){
    const batch=cues.slice(n,n+12);
    const input=batch.map((cue,index)=>({index,text:refinedCues[String(cue.start)]||cue.text}));
    const raw=await ask("Perform conservative transcript refinement. Correct only clear speech-recognition errors, punctuation, capitalization and spacing. Do not paraphrase, summarize, add words, remove meaning, or invent missing speech. Return only JSON: {\\"segments\\":[{\\"index\\":0,\\"text\\":\\"refined line\\"}]}. Return exactly one segment for every input index, in order. Input:\\n"+JSON.stringify(input),1800);
    const parsed=parseObject(raw);
    if(!Array.isArray(parsed.segments))throw new Error("The refinement model returned no segments array.");
    for(const entry of parsed.segments){if(entry&&typeof entry==="object"){const row=entry as {index?:number;text?:string};if(Number.isInteger(row.index)&&typeof row.text==="string"&&row.index!==undefined&&row.index>=0&&row.index<batch.length)next[String(batch[row.index].start)]=row.text.trim();}}
    if(batch.some(cue=>!next[String(cue.start)]))throw new Error("The refinement model returned an incomplete batch. No partial refinement was applied.");
   }
   setRefinedCues(old=>({...old,...next}));setTranscriptStatus("AI enhanced");setTranscriptEngine("Atlas AI · "+model.model);setTranscriptVersion(v=>v+1);
   setError("High-accuracy refinement completed. Original cue timing was preserved.");
  }catch(e){setError(e instanceof Error?e.message:"Transcript refinement failed.");}
  finally{setBusy("");}
 }
 function saveLine(){if(!saveCue)return;setItems(old=>[{id:crypto.randomUUID(),kind:saveKind,text:saveCue.text,translation:translations[String(saveCue.start)]||"",explanation:explanations[String(saveCue.start)]||"",collections:saveCollections,time:saveCue.start,videoId:video.id,videoTitle:video.title,createdAt:Date.now()},...old]);setSaveCue(null);setTab("library");setKind(saveKind);setCollectionFilter("all");}
 function addNote(){if(!note.trim())return;setItems(old=>[{id:crypto.randomUUID(),kind:"Notes",text:note.trim(),translation:"",explanation:"",collections:[],time:current,videoId:video.id,videoTitle:video.title,createdAt:Date.now()},...old]);setNote("");setKind("Notes");setCollectionFilter("unorganized");}
 function saveEdit(){setItems(old=>old.map(i=>i.id===editId?{...i,text:editText,translation:editTranslation}:i));setEditId("");}
 function createCollection(){const name=newCollection.trim();if(!name||collections.some(c=>c.kind===kind&&c.name.toLowerCase()===name.toLowerCase()))return;setCollections(old=>[...old,{id:crypto.randomUUID(),kind,name}]);setNewCollection("");}
 function renameCollection(){if(!renameId||!renameText.trim())return;setCollections(old=>old.map(c=>c.id===renameId?{...c,name:renameText.trim()}:c));setRenameId("");}
 function removeCollection(id:string){setCollections(old=>old.filter(c=>c.id!==id));setItems(old=>old.map(i=>({...i,collections:i.collections.filter(x=>x!==id)})));if(collectionFilter===id)setCollectionFilter("all");}
 function toggleCollection(itemId:string,id:string){setItems(old=>old.map(i=>i.id!==itemId?i:{...i,collections:i.collections.includes(id)?i.collections.filter(x=>x!==id):[...i.collections,id]}));}
 function exportLibrary(){const blob=new Blob([JSON.stringify({items,collections,exportedAt:new Date().toISOString()},null,2)],{type:"application/json"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="omnivid-learning-library.json";a.click();URL.revokeObjectURL(url);setLibraryMenu(false);}
 function renderSpeech(text:string,key:string){if(speechPos?.key!==key||speechPos.index<0||speechPos.index>=text.length)return text;const end=Math.min(text.length,speechPos.index+Math.max(1,speechPos.length));return <>{text.slice(0,speechPos.index)}<mark className="rounded bg-primary/25">{text.slice(speechPos.index,end)}</mark>{text.slice(end)}</>;}
 return <section className="relative overflow-visible rounded-2xl border border-white/10 bg-black text-[15px] text-white shadow-sm">
  <div className="grid grid-cols-4 items-stretch gap-1 border-b border-white/10 bg-black px-2 pt-2 sm:px-3" role="tablist" aria-label="Video analysis tools">
   {([{id:"transcript",label:"Transcript"},{id:"analysis",label:"AI Analysis"},{id:"library",label:"Learning Library"},{id:"description",label:"Description"}] as const).map(t=><button key={t.id} type="button" role="tab" aria-selected={tab===t.id} onClick={()=>{setTab(t.id);setQuery("");}} className={"relative min-w-0 rounded-t-md border border-b-0 px-2 py-2 text-[11px] font-medium transition-colors sm:px-3 sm:text-sm "+(tab===t.id?"border-white/15 bg-white/[0.06] text-white":"border-transparent text-white/55 hover:bg-white/[0.035] hover:text-white/85")}>{t.label}{tab===t.id&&<span className="absolute inset-x-2 bottom-0 h-px bg-white/80 sm:inset-x-3"/>}</button>)}
  </div>
  <div className="space-y-4 bg-black p-3 text-white sm:p-4">
   {tab==="transcript"&&<>
    <div className="relative space-y-4">
     <div className="relative flex items-center justify-between gap-3">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
       <div className="flex flex-wrap items-center gap-2"><h3 className="text-lg font-semibold tracking-tight text-white">Transcript</h3><button type="button" onClick={()=>setSettings(v=>!v)} className="rounded-full border border-[#262626] bg-[#0a0a0a] px-2.5 py-1 text-[11.5px] font-medium text-[#d4d4d8] hover:border-[#3f3f46] hover:text-white" title="Inspect transcript source and translation engine">Status: {cues.length?"Subtitle loaded":"No transcript"}</button></div>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
       <Button size="icon" variant="ghost" className={"size-8 rounded-md text-[#d4d4d8] hover:border hover:border-[#262626] hover:bg-[#141414] hover:text-white "+(languageMenuOpen?"border border-[#262626] bg-[#141414] text-white":"")} onClick={()=>{setLanguageMenuOpen(v=>!v);setDisplaySettingsOpen(false);}} aria-label="Language settings" title="Language settings"><Captions className="size-[18px]"/></Button>
       <Button size="icon" variant="ghost" className={"size-8 rounded-md text-[#d4d4d8] hover:border hover:border-[#262626] hover:bg-[#141414] hover:text-white "+(displaySettingsOpen?"border border-[#262626] bg-[#141414] text-white":"")} onClick={()=>{setDisplaySettingsOpen(v=>!v);setLanguageMenuOpen(false);}} aria-label="Transcript display settings" title="Transcript settings"><Settings2 className="size-[18px]"/></Button>
      </div>
      {languageMenuOpen&&<div className="absolute right-10 top-10 z-40 max-h-80 w-56 overflow-y-auto rounded-xl border border-[#262626] bg-[#0a0a0a] p-2 shadow-2xl">
       <p className="px-2 pb-2 pt-1 text-[10px] font-semibold uppercase tracking-wider text-[#8b8b92]">Translated language</p>
       {LANGUAGES.filter(l=>l!=="Auto-detect").map(l=><button key={l} type="button" onClick={()=>{setTargetLanguage(l);setLanguageMenuOpen(false);}} className={"flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-[13px] hover:bg-[#171717] "+(targetLanguage===l?"border border-[#2a2a2a] bg-[#141414] text-white":"text-[#d4d4d8]")}>{l}{targetLanguage===l&&<Check className="size-3.5"/>}</button>)}
      </div>}
      {displaySettingsOpen&&<div className="absolute right-0 top-10 z-40 w-64 rounded-xl border border-[#262626] bg-[#0a0a0a] p-3 shadow-2xl">
       <p className="px-1 pb-2 text-[10px] font-semibold uppercase tracking-wider text-[#8b8b92]">Display settings</p>
       <label className="flex cursor-pointer items-center justify-between rounded-md px-1 py-2 text-[13px] text-[#e5e7eb]"><span>Show original</span><input type="checkbox" checked={showOriginal} onChange={e=>setShowOriginal(e.target.checked)} className="size-4 accent-white"/></label>
       <label className="flex cursor-pointer items-center justify-between rounded-md px-1 py-2 text-[13px] text-[#e5e7eb]"><span>Show translation</span><input type="checkbox" checked={showTranslation} onChange={e=>setShowTranslation(e.target.checked)} className="size-4 accent-white"/></label>
       <p className="px-1 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-[#8b8b92]">Text size</p>
       <div className="flex gap-1 rounded-lg border border-[#222] bg-[#141414] p-1">{([{id:"sm",label:"S"},{id:"md",label:"M"},{id:"lg",label:"L"}] as const).map(s=><button key={s.id} type="button" onClick={()=>setTextSize(s.id)} className={"flex-1 rounded-md py-1.5 text-xs font-medium "+(textSize===s.id?"bg-[#262626] text-white":"text-[#a1a1aa] hover:text-white")}>{s.label}</button>)}</div>
       <div className="my-2 h-px bg-[#1c1c1c]"/>
       <button type="button" onClick={()=>{setDisplaySettingsOpen(false);setSettings(v=>!v);}} className="w-full rounded-md px-2 py-2 text-left text-[13px] text-[#e5e7eb] hover:bg-[#1a1a1a]">Translation &amp; engine settings <span className="float-right text-[#a1a1aa]">›</span></button>
      </div>}
     </div>

     {settings&&<div className="space-y-3 rounded-xl border border-[#222226] bg-[#070709] p-3.5 sm:p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
       <div><p className="text-sm font-semibold text-white">Transcript source &amp; translation engine</p><p className="mt-0.5 text-xs leading-5 text-[#a1a1aa]">Transcript data comes from the subtitle track loaded in the video player. Translation uses the selected provider.</p></div>
       <span className="rounded-full border border-[#222226] bg-[#0b0b0e] px-2 py-1 text-[10px] text-[#a1a1aa]">{cues.length} subtitle cues</span>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#a1a1aa]"><span>Source language: <b className="font-medium text-[#e5e7eb]">{sourceLanguage}</b></span><span>Translation language: <b className="font-medium text-[#e5e7eb]">{targetLanguage}</b></span><span>Provider: <b className="font-medium text-[#e5e7eb]">{({deepl:"DeepL",google:"Google Cloud Translation",microsoft:"Microsoft Translator",sarvam:"Sarvam Translate",bhashini:"BHASHINI",lingvanex:"Lingvanex",baidu:"Baidu Translate",yandex:"Yandex Translate",gemini:"Google Gemini",openai:"OpenAI",atlas:"Atlas AI model"} as Record<string,string>)[translationSettings.config.engine]}</b></span></div>
      <div className="flex flex-wrap gap-2">
       <Button size="sm" variant="outline" className="h-8 border-[#27272a] bg-[#111114] text-xs text-[#e5e7eb] hover:bg-[#1c1c21]" onClick={()=>setSourceLanguage("Auto-detect")}>Auto-detect source</Button>
       <Button size="sm" variant="outline" className="h-8 border-[#27272a] bg-[#111114] text-xs text-[#e5e7eb] hover:bg-[#1c1c21]" disabled={!cues.length||!!busy} onClick={()=>void translate()}><Sparkles className="mr-1.5 size-3.5"/>{busy==="translate"?"Translating…":"Translate transcript"}</Button>
      </div>
      <div className="space-y-3 border-t border-[#1b1b1f] pt-3">
       <div><h4 className="text-sm font-semibold text-white">Subtitle translation engine</h4><p className="mt-0.5 text-xs leading-5 text-[#a1a1aa]">Choose a translation API. Each provider uses its own account, key and language coverage.</p></div>
       <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-xs text-[#e4e4e7]">Translation provider
         <select value={translationSettings.config.engine} onChange={e=>setTranslationSettings(old=>({...old,config:{...old.config,engine:e.target.value as TranslationEngine}}))} className="mt-1.5 h-9 w-full rounded-lg border border-[#27272a] bg-[#0d0d10] px-2.5 text-[13px] text-white outline-none focus:border-[#52525b]">
          <option value="microsoft">Microsoft Translator · Recommended default</option><option value="google">Google Cloud Translation</option><option value="sarvam">Sarvam Translate</option><option value="deepl">DeepL</option><option value="gemini">Google Gemini</option><option value="bhashini">BHASHINI</option><option value="lingvanex">Lingvanex</option><option value="baidu">Baidu Translate</option><option value="yandex">Yandex Translate</option><option value="openai">OpenAI</option><option value="atlas">Atlas AI model</option>
         </select>
        </label>
        {translationSettings.config.engine!=="atlas"&&translationSettings.config.engine!=="baidu"&&<label className="block text-xs text-[#e4e4e7]">{translationSettings.config.engine==="deepl"?"DeepL API key":translationSettings.config.engine==="google"?"Google Cloud API key":translationSettings.config.engine==="microsoft"?"Azure Translator key":translationSettings.config.engine==="sarvam"?"Sarvam API subscription key":translationSettings.config.engine==="bhashini"?"BHASHINI inference API key":translationSettings.config.engine==="lingvanex"?"Lingvanex API key":translationSettings.config.engine==="yandex"?"Yandex API key":translationSettings.config.engine==="gemini"?"Google AI Studio API key":"OpenAI API key"}
         <Input type="password" autoComplete="off" value={translationSettings.config.providerKeys?.[translationSettings.config.engine]||(translationSettings.config.engine==="deepl"?translationSettings.config.deeplKey:translationSettings.config.engine==="google"?translationSettings.config.googleKey:translationSettings.config.engine==="microsoft"?translationSettings.config.microsoftKey:"")} onChange={e=>setTranslationSettings(old=>({...old,config:{...old.config,providerKeys:{...old.config.providerKeys,[old.config.engine]:e.target.value}}}))} placeholder="Paste provider API key" className="mt-1.5 h-9 border-[#27272a] bg-[#0d0d10] text-[13px] text-white"/>
        </label>}
       </div>
       {translationSettings.config.engine==="baidu"&&<div className="grid gap-3 sm:grid-cols-2"><label className="block text-xs text-[#e4e4e7]">Baidu App ID<Input value={translationSettings.config.baiduAppId} onChange={e=>setTranslationSettings(old=>({...old,config:{...old.config,baiduAppId:e.target.value}}))} className="mt-1.5 h-9 border-[#27272a] bg-[#0d0d10] text-[13px]"/></label><label className="block text-xs text-[#e4e4e7]">Baidu Secret Key<Input type="password" autoComplete="off" value={translationSettings.config.baiduSecret} onChange={e=>setTranslationSettings(old=>({...old,config:{...old.config,baiduSecret:e.target.value}}))} className="mt-1.5 h-9 border-[#27272a] bg-[#0d0d10] text-[13px]"/></label></div>}
       {translationSettings.config.engine==="microsoft"&&<label className="block text-xs text-[#e4e4e7]">Azure resource region<Input value={translationSettings.config.microsoftRegion} onChange={e=>setTranslationSettings(old=>({...old,config:{...old.config,microsoftRegion:e.target.value}}))} placeholder="e.g. eastus" className="mt-1.5 h-9 border-[#27272a] bg-[#0d0d10] text-[13px]"/></label>}
       {translationSettings.config.engine==="bhashini"&&<label className="block text-xs text-[#e4e4e7]">Translation service ID<Input value={translationSettings.config.bhashiniServiceId} onChange={e=>setTranslationSettings(old=>({...old,config:{...old.config,bhashiniServiceId:e.target.value}}))} placeholder="ai4bharat/indictrans-v2-all-gpu--t4" className="mt-1.5 h-9 border-[#27272a] bg-[#0d0d10] text-[13px]"/></label>}
       {translationSettings.config.engine==="gemini"&&<label className="block text-xs text-[#e4e4e7]">Gemini model<Input value={translationSettings.config.geminiModel} onChange={e=>setTranslationSettings(old=>({...old,config:{...old.config,geminiModel:e.target.value}}))} className="mt-1.5 h-9 border-[#27272a] bg-[#0d0d10] text-[13px]"/></label>}
       {translationSettings.config.engine==="openai"&&<label className="block text-xs text-[#e4e4e7]">OpenAI model<Input value={translationSettings.config.openaiModel} onChange={e=>setTranslationSettings(old=>({...old,config:{...old.config,openaiModel:e.target.value}}))} className="mt-1.5 h-9 border-[#27272a] bg-[#0d0d10] text-[13px]"/></label>}
       {translationSettings.config.engine==="atlas"&&<label htmlFor="transcript-model" className="block text-xs text-[#e4e4e7]">Atlas model<select id="transcript-model" value={model?.id||""} onChange={e=>setModelId(e.target.value)} className="mt-1.5 h-9 w-full rounded-lg border border-[#27272a] bg-[#0d0d10] px-2.5 text-[13px] text-white">{models.map(m=><option key={m.id} value={m.id}>{m.provider} · {m.model}</option>)}</select>{!models.length&&<span className="mt-1 block text-[#a1a1aa]">Add a vision-capable model in Atlas Discovery Agent settings.</span>}</label>}
       <p className="text-[11px] leading-5 text-[#a1a1aa]">Provider keys are stored in this browser profile and sent to the OmniVid server route only when Translate is pressed. For shared production deployments, move credentials to encrypted server-side secrets. Provider quotas and supported language pairs vary.</p>
       <div className="flex flex-wrap items-center justify-between gap-2"><div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[#a1a1aa]"><a className="underline underline-offset-2 hover:text-white" href="https://developers.deepl.com/docs/api-reference/translate" target="_blank" rel="noreferrer">DeepL docs</a><a className="underline underline-offset-2 hover:text-white" href="https://cloud.google.com/translate/docs" target="_blank" rel="noreferrer">Google docs</a><a className="underline underline-offset-2 hover:text-white" href="https://learn.microsoft.com/azure/ai-services/translator/" target="_blank" rel="noreferrer">Microsoft docs</a><a className="underline underline-offset-2 hover:text-white" href="https://docs.sarvam.ai/api-reference/text/translate-text" target="_blank" rel="noreferrer">Sarvam docs</a><a className="underline underline-offset-2 hover:text-white" href="https://bhashini-developer-portal.bhashini.co.in/docs/api/overview" target="_blank" rel="noreferrer">BHASHINI docs</a></div><Button size="sm" className="h-8 bg-[#f4f4f5] text-xs font-semibold text-black hover:bg-white" disabled={!cues.length||!!busy} onClick={()=>void translate()}>{busy==="translate"?"Translating…":"Translate transcript"}</Button></div>
      </div>
     </div>}

     <div className="flex w-full items-center gap-2 rounded-[10px] border border-[#262626] bg-[#050505] px-3.5 py-3 focus-within:border-[#404040]">
      <Search className="size-4 shrink-0 text-[#d4d4d8]"/>
      <Input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search transcript..." className="h-6 border-0 bg-transparent p-0 text-sm text-white shadow-none placeholder:text-[#c4c4c8] focus-visible:ring-0"/>
     </div>

     <div className="flex items-center justify-between gap-3 px-0.5">
      <span className="text-[12.5px] font-medium uppercase tracking-[0.04em] text-[#d4d4d8]">{sourceLanguage==="Auto-detect"?"Original":sourceLanguage.toUpperCase()} · {targetLanguage.toUpperCase()}</span>
      <div className="flex items-center gap-3">
       <Button type="button" variant="ghost" className="h-8 gap-2 px-1.5 text-[13.5px] text-[#e5e7eb] hover:bg-transparent hover:text-white" disabled={!cues.length} onClick={()=>speak(cues.map(c=>[c.text,translations[String(c.start)]||""].filter(Boolean).join(". ")).join(". "),"transcript-full")} aria-label="Read all transcript" title="Read all"><Volume2 className="size-4"/>Read all</Button>
       <Button size="icon" variant="ghost" className="size-8 text-[#d4d4d8] hover:bg-[#141414] hover:text-white" disabled={!cues.length} onClick={()=>void copy(cues.map(c=>"["+formatTimecode(c.start)+"]\n"+c.text+(translations[String(c.start)]?"\n"+translations[String(c.start)]:"")).join("\n\n"))} aria-label="Copy all transcript" title="Copy all"><Copy className="size-4"/></Button>
      </div>
     </div>

     {cues.length?<div className="max-h-[520px] space-y-1 overflow-y-auto pr-1">
      {filteredCues.map(({cue,index})=>{const k=String(cue.start),originalText=refinedCues[k]||cue.text,translated=translations[k]||"",active=activeCue?.start===cue.start;return <article id={"transcript-cue-"+k} key={k+"-"+index} onClick={()=>onSeek(cue.start)} className={"group cursor-pointer rounded-xl border px-3.5 py-4 transition-colors "+(active?"border-[#262626] bg-[#050505]":"border-transparent hover:bg-[#080808]")}>
       <div className="mb-3 flex items-center justify-between gap-2">
        <button type="button" onClick={e=>{e.stopPropagation();onSeek(cue.start);}} className="font-mono text-[13px] tabular-nums text-[#d4d4d8] hover:text-white">{formatTimecode(cue.start)}{cue.end>cue.start?" – "+formatTimecode(cue.end):""}</button>
        <div className="flex items-center gap-1">
         <Button size="icon" variant="ghost" className="size-7 text-[#d4d4d8] hover:bg-[#141414] hover:text-white" onClick={e=>{e.stopPropagation();void copy([cue.text,translated].filter(Boolean).join("\n"));}} aria-label="Copy both languages" title="Copy both languages"><Copy className="size-3.5"/></Button>
         <Button size="icon" variant="ghost" className="size-7 text-[#d4d4d8] hover:bg-[#141414] hover:text-white" onClick={e=>{e.stopPropagation();setSaveCue(cue);setSaveKind("Sentences");setSaveCollections([]);}} aria-label="Save to Learning Library" title="Save to Learning Library"><Bookmark className={"size-3.5 "+(items.some(item=>item.videoId===video.id&&item.time===cue.start)?"fill-current":"")}/></Button>
         <div className="relative">
          <Button size="icon" variant="ghost" className="size-7 text-[#d4d4d8] hover:bg-[#141414] hover:text-white" onClick={e=>{e.stopPropagation();setMenuId(menuId===k?"":k);}} aria-label="More transcript actions" title="More actions"><MoreHorizontal className="size-4"/></Button>
          {menuId===k&&<div onClick={e=>e.stopPropagation()} className="absolute right-0 top-8 z-30 w-60 rounded-lg border border-[#262626] bg-[#0a0a0a] p-1 shadow-xl">
           <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-[#71717a]">Copy</p>
           <button type="button" className="w-full rounded px-3 py-2 text-left text-[13px] text-[#e5e7eb] hover:bg-[#1a1a1a]" onClick={()=>{void copy(originalText);setMenuId("");}}>Copy original</button>
           <button type="button" disabled={!translated} className="w-full rounded px-3 py-2 text-left text-[13px] text-[#e5e7eb] hover:bg-[#1a1a1a] disabled:opacity-40" onClick={()=>{void copy(translated);setMenuId("");}}>Copy translation</button>
           <button type="button" className="w-full rounded px-3 py-2 text-left text-[13px] text-[#e5e7eb] hover:bg-[#1a1a1a]" onClick={()=>{void copy([cue.text,translated].filter(Boolean).join("\n"));setMenuId("");}}>Copy both languages</button>
           <div className="my-1 h-px bg-[#1c1c1c]"/>
           <p className="px-3 pb-1 pt-1 text-[10px] font-semibold uppercase tracking-wider text-[#71717a]">Sentence actions</p>
           <button type="button" className="w-full rounded px-3 py-2 text-left text-[13px] text-[#e5e7eb] hover:bg-[#1a1a1a]" onClick={()=>{setLanguageMenuOpen(true);setMenuId("");}}>Change translated language</button>
           <button type="button" className="w-full rounded px-3 py-2 text-left text-[13px] text-[#e5e7eb] hover:bg-[#1a1a1a]" onClick={()=>{void explain(cue);setMenuId("");}}>Explain sentence</button>
           <button type="button" className="w-full rounded px-3 py-2 text-left text-[13px] text-[#e5e7eb] hover:bg-[#1a1a1a]" onClick={()=>{speak(originalText,"cue-"+k);setMenuId("");}}>Listen to pronunciation</button>
           <div className="my-1 h-px bg-[#1c1c1c]"/>
           <button type="button" className="w-full rounded px-3 py-2 text-left text-[13px] text-[#e5e7eb] hover:bg-[#1a1a1a]" onClick={()=>{setReportCue(k);setReportText("");setMenuId("");}}>Report translation issue</button>
          </div>}
         </div>
        </div>
       </div>
       {showOriginal&&<div className="mb-3 flex items-start gap-3">
        <p className={"select-text min-w-0 flex-1 font-semibold leading-[1.45] text-white "+(textSize==="sm"?"text-[14px]":textSize==="lg"?"text-[18px]":"text-[16.5px]")}>{renderSpeech(originalText,"original-"+k)}</p>
        <div className="flex shrink-0 items-center gap-0.5">
         <Button size="icon" variant="ghost" className="size-7 text-[#d4d4d8] hover:bg-[#141414] hover:text-white" onClick={e=>{e.stopPropagation();speak(originalText,"original-"+k);}} aria-label="Listen to original line" title="Listen to original"><Volume2 className="size-3.5"/></Button>
         <Button size="icon" variant="ghost" className="size-7 text-[#d4d4d8] hover:bg-[#141414] hover:text-white" onClick={e=>{e.stopPropagation();void copy(cue.text);}} aria-label="Copy original line" title="Copy original"><Copy className="size-3.5"/></Button>
         <Button size="icon" variant="ghost" className={"size-7 "+(bookmarks["original-"+k]?"text-white":"text-[#d4d4d8]")+" hover:bg-[#141414] hover:text-white"} onClick={e=>{e.stopPropagation();toggleTranscriptBookmark("original-"+k);}} aria-label="Bookmark original line" title="Bookmark original"><Bookmark className={"size-3.5 "+(bookmarks["original-"+k]?"fill-current":"")}/></Button>
        </div>
       </div>}
       {showTranslation&&<div className={"flex items-start gap-3 "+(showOriginal?"border-t border-[#1b1b1f] pt-3":"")}>
        <p className={"select-text min-w-0 flex-1 leading-[1.5] text-[#d4d4d8] "+(textSize==="sm"?"text-[13px]":textSize==="lg"?"text-[17px]":"text-[15.5px]")}>{translated||<span className="italic text-[#71717a]">Translation not generated yet.</span>}</p>
        {translated&&<div className="flex shrink-0 items-center gap-0.5">
         <Button size="icon" variant="ghost" className="size-7 text-[#d4d4d8] hover:bg-[#141414] hover:text-white" onClick={e=>{e.stopPropagation();speak(translated,"translated-"+k);}} aria-label="Listen to translated line" title="Listen to translation"><Volume2 className="size-3.5"/></Button>
         <Button size="icon" variant="ghost" className="size-7 text-[#d4d4d8] hover:bg-[#141414] hover:text-white" onClick={e=>{e.stopPropagation();void copy(translated);}} aria-label="Copy translated line" title="Copy translation"><Copy className="size-3.5"/></Button>
         <Button size="icon" variant="ghost" className={"size-7 "+(bookmarks["translated-"+k]?"text-white":"text-[#d4d4d8]")+" hover:bg-[#141414] hover:text-white"} onClick={e=>{e.stopPropagation();toggleTranscriptBookmark("translated-"+k);}} aria-label="Bookmark translated line" title="Bookmark translation"><Bookmark className={"size-3.5 "+(bookmarks["translated-"+k]?"fill-current":"")}/></Button>
        </div>}
       </div>}
       {explanations[k]&&<div className="mt-3 rounded-lg border border-[#222226] bg-[#0c0c0e] px-3 py-2.5 text-[13px] leading-6 text-[#d4d4d8]" onClick={e=>e.stopPropagation()}><div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-[#a1a1aa]"><span>SENTENCE EXPLANATION</span><Button size="icon" variant="ghost" className="size-6 text-[#a1a1aa] hover:text-white" onClick={()=>setExplanations(old=>{const next={...old};delete next[k];return next;})} aria-label="Close explanation"><X className="size-3.5"/></Button></div><p className="whitespace-pre-wrap">{explanations[k]}</p></div>}
       {reportCue===k&&<div className="mt-3 space-y-2 rounded-lg border border-[#27272a] bg-[#0d0d10] p-3" onClick={e=>e.stopPropagation()}><label className="block text-xs font-semibold text-[#e5e7eb]" htmlFor={"translation-report-"+k}>Describe the translation issue</label><textarea id={"translation-report-"+k} value={reportText} onChange={e=>setReportText(e.target.value)} className="min-h-16 w-full rounded-md border border-[#27272a] bg-black p-2 text-sm text-white" placeholder="What is incorrect or unclear?"/><div className="flex justify-end gap-2"><Button size="sm" variant="ghost" onClick={()=>setReportCue("")}>Cancel</Button><Button size="sm" disabled={!reportText.trim()} onClick={()=>{try{const key="omnivid.translation-reports.v1";const reports=JSON.parse(localStorage.getItem(key)||"[]") as unknown[];reports.push({videoId:video.id,videoTitle:video.title,time:cue.start,original:cue.text,translation:translated,report:reportText.trim(),createdAt:Date.now()});localStorage.setItem(key,JSON.stringify(reports));setReportCue("");setReportText("");setError("Translation issue saved locally on this device.");}catch{setError("Could not save the translation issue in browser storage.");}}}>Save report</Button></div></div>}
      </article>})}
      {!filteredCues.length&&<p className="rounded-xl border border-dashed border-[#222] px-3 py-7 text-center text-sm text-[#8b8b92]">No matching transcript lines.</p>}
     </div>:<p className="rounded-xl border border-dashed border-[#222] bg-[#050505] p-5 text-center text-sm leading-6 text-[#8b8b92]">Load an SRT/VTT file from the player's subtitle controls. Translation and transcript-based analysis require source transcript text.</p>}

     <div className="sticky bottom-3 z-20 flex justify-end pt-2">
      <Button type="button" size="sm" variant={sync ? "default" : "outline"} className={"h-10 gap-2 rounded-full border border-white/20 bg-black/90 px-4 text-sm font-semibold text-white shadow-xl backdrop-blur hover:bg-[#111] " + (sync ? "border-emerald-500/50 text-emerald-400" : "")} onClick={() => onSyncChange(!sync)} aria-pressed={sync} title={sync ? "Pause transcript synchronization" : "Sync transcript to video"}>
       <AudioLines className="size-4" />{sync ? "Sync to Video" : "Sync paused"}{sync?<Pause className="size-3.5"/>:<Play className="size-3.5"/>}
      </Button>
     </div>
    </div>
   </>}

{tab==="analysis"&&<>
     <div className="mx-auto w-full max-w-[780px] space-y-4 rounded-2xl border border-[#1f1f1f] bg-black px-4 py-5 text-white sm:px-5 sm:py-6">
      <div className="mb-4 flex items-center justify-between gap-3">
       <h3 className="text-[16.5px] font-semibold tracking-tight text-white">AI Analysis</h3>
       <Button size="icon" variant="ghost" className="size-8 rounded-md text-[#d4d4d8] hover:bg-[#1a1a1a] hover:text-white" onClick={()=>setSourceDrawerOpen(v=>!v)} title="Edit source text" aria-label="Edit analysis source text"><Settings2 className="size-[18px]"/></Button>
      </div>
      {sourceDrawerOpen&&<div className="mb-4 border-b border-[#1c1c1c] pb-4">
       <label htmlFor="analysis-source" className="mb-2 block text-xs font-semibold text-[#e5e7eb]">Source transcript / text</label>
       <textarea id="analysis-source" value={analysisSource} onChange={e=>setAnalysisSource(e.target.value)} className="mb-2 min-h-[100px] w-full resize-y rounded-[10px] border border-[#262626] bg-[#050505] px-3 py-2.5 text-sm leading-6 text-white outline-none focus:border-[#52525b]" placeholder="Transcript text used as the source for this analysis…"/>
       <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-[11px] text-[#a1a1aa]">{analysisSource.trim()?analysisSource.trim().split(/\s+/).length:0} words · source can be edited before analysis</span><Button size="sm" className="h-8 rounded-full bg-[#0a2540] px-4 text-xs font-semibold text-[#60a5fa] hover:bg-[#103456]" disabled={!analysisSource.trim()||!!busy} onClick={()=>void generateAnalysis()}><Sparkles className="mr-1.5 size-3.5"/>{busy==="analysis"?"Analyzing…":"Analyze text"}</Button></div>
      </div>}
      <div className="mb-4 grid grid-cols-4 gap-1.5" role="tablist" aria-label="AI analysis sections">
       {([{id:"overview",label:"Overview"},{id:"detailed",label:"Detailed Analysis"},{id:"faqs",label:"FAQs"},{id:"verification",label:"Sources & Verification"}] as const).map(item=><button key={item.id} type="button" role="tab" aria-selected={analysisSection===item.id} onClick={()=>setAnalysisSection(item.id)} className={"min-w-0 break-words rounded-full border-0 px-1.5 py-2 text-center text-[10px] font-medium leading-tight transition-colors sm:px-2 sm:text-xs "+(analysisSection===item.id?"bg-[#0a2540] font-semibold text-[#3b82f6]":"bg-[#171717] text-[#e5e7eb] hover:bg-[#222]")}>{item.label}</button>)}
      </div>
      <div className="h-px bg-[#1c1c1c]"/>
      {!analysis?<div className="space-y-3 py-2">
       <p className="text-sm leading-6 text-[#d4d4d8]">{cues.length?"Generate an analysis grounded in the current video's subtitle transcript. Overview includes the summary and key takeaways, followed by detailed analysis, FAQs, and source verification.":"Attach an SRT/VTT subtitle track or enter source text using the settings button. Analysis is based on provided text, not invented sample content."}</p>
       {!models.length&&<p className="text-xs leading-5 text-[#a1a1aa]">Add a vision-capable model in Atlas Discovery Agent settings to enable AI analysis.</p>}
       <div className="flex flex-wrap items-center gap-2"><Button size="sm" className="h-9 rounded-full bg-[#0a2540] px-4 text-xs font-semibold text-[#60a5fa] hover:bg-[#103456]" disabled={!analysisSource.trim()||!models.length||!!busy} onClick={()=>void generateAnalysis()}><Sparkles className="mr-1.5 size-3.5"/>{busy==="analysis"?"Analyzing…":"Generate Analysis"}</Button><span className="text-[11px] text-[#8b8b92]">{analysisSource.trim()?analysisSource.trim().split(/\s+/).length+" source words":"No source text loaded"}</span></div>
      </div>:<>
       {analysisSection==="overview"&&<section>
        <div className="mb-3 flex items-center justify-between gap-2"><h4 className="text-base font-semibold text-white">Overview</h4><div className="flex items-center gap-2"><Button size="icon" variant="ghost" className="size-8 text-[#d4d4d8] hover:bg-[#1a1a1a] hover:text-white" onClick={()=>speak(analysis.overview+"\n"+analysis.keyTakeaways,"analysis-overview")} title="Listen" aria-label="Listen to overview and key takeaways"><Volume2 className="size-4"/></Button><Button size="icon" variant="ghost" className="size-8 text-[#d4d4d8] hover:bg-[#1a1a1a] hover:text-white" onClick={()=>void copy([analysis.overview,analysis.keyTakeaways].filter(Boolean).join("\n\n"))} title="Copy" aria-label="Copy overview and key takeaways"><Copy className="size-4"/></Button></div></div>
        <p className="whitespace-pre-wrap text-[15px] leading-[1.55] text-[#e5e7eb]">{renderSpeech(analysis.overview,"analysis-overview")}</p>
        <ul className="mt-3 flex list-none flex-col gap-2 pl-1.5">{analysis.keyTakeaways.split(/\n+/).map(line=>line.trim()).filter(Boolean).map((line,i)=><li key={i} className="relative pl-[18px] text-[15px] leading-[1.5] text-[#e5e7eb] before:absolute before:left-0 before:text-[#d4d4d8] before:content-['•']">{line.replace(/^[-•*]\s*/,"")}</li>)}</ul>
       </section>}
       {analysisSection==="detailed"&&<section className="pl-[26px]">
        <div className="mb-3 flex items-center justify-between gap-2"><h4 className="text-base font-semibold text-white">Detailed Analysis</h4><div className="flex items-center gap-2"><Button size="icon" variant="ghost" className="size-8 text-[#d4d4d8] hover:bg-[#1a1a1a] hover:text-white" onClick={()=>speak(analysis.detailedAnalysis,"analysis-detailed")} title="Listen" aria-label="Listen to detailed analysis"><Volume2 className="size-4"/></Button><Button size="icon" variant="ghost" className="size-8 text-[#d4d4d8] hover:bg-[#1a1a1a] hover:text-white" onClick={()=>void copy(analysis.detailedAnalysis)} title="Copy" aria-label="Copy detailed analysis"><Copy className="size-4"/></Button></div></div>
        <div className="whitespace-pre-wrap text-[15px] leading-[1.55] text-[#e5e7eb]">{renderSpeech(analysis.detailedAnalysis,"analysis-detailed")}</div>
       </section>}
       {analysisSection==="faqs"&&<section className="pl-[26px]">
        <div className="mb-3 flex items-center justify-between gap-2"><h4 className="text-base font-semibold text-white">FAQs</h4><div className="flex items-center gap-2"><Button size="icon" variant="ghost" className="size-8 text-[#d4d4d8] hover:bg-[#1a1a1a] hover:text-white" onClick={()=>speak(analysis.faqs,"analysis-faqs")} title="Listen" aria-label="Listen to FAQs"><Volume2 className="size-4"/></Button><Button size="icon" variant="ghost" className="size-8 text-[#d4d4d8] hover:bg-[#1a1a1a] hover:text-white" onClick={()=>void copy(analysis.faqs)} title="Copy" aria-label="Copy FAQs"><Copy className="size-4"/></Button></div></div>
        <div className="divide-y divide-[#1c1c1c]">{analysis.faqs.split(/\n(?=Q\s*:)/i).map((pair,i)=>{const lines=pair.trim().split(/\n/);const question=(lines.find(x=>/^Q\s*:/i.test(x))||"").replace(/^Q\s*:/i,"").trim();const answer=lines.filter(x=>/^A\s*:/i.test(x)).map(x=>x.replace(/^A\s*:/i,"").trim()).join("\n")||lines.slice(1).join("\n").trim();return question?<div key={i} className="py-3"><button type="button" className="flex w-full items-center justify-between gap-3 py-0.5 text-left text-[15px] font-medium text-white" aria-expanded={!!faqOpen[i]} onClick={()=>setFaqOpen(old=>({...old,[i]:!old[i]}))}><span>{question}</span><span className="text-lg text-[#a1a1aa]">{faqOpen[i]?"−":"+"}</span></button>{faqOpen[i]&&<p className="mt-2 whitespace-pre-wrap text-[14.5px] leading-[1.5] text-[#d4d4d8]">{answer||lines.slice(1).join("\n")}</p>}</div>:<p key={i} className="whitespace-pre-wrap py-2 text-sm leading-6 text-[#d4d4d8]">{pair}</p>})}</div>
       </section>}
       {analysisSection==="verification"&&<section className="pl-[26px]">
        <div className="mb-3 flex items-center justify-between gap-2"><h4 className="text-base font-semibold text-white">Sources &amp; Verification</h4><div className="flex items-center gap-2"><Button size="icon" variant="ghost" className="size-8 text-[#d4d4d8] hover:bg-[#1a1a1a] hover:text-white" onClick={()=>speak(analysis.verification,"analysis-verification")} title="Listen" aria-label="Listen to source verification"><Volume2 className="size-4"/></Button><Button size="icon" variant="ghost" className="size-8 text-[#d4d4d8] hover:bg-[#1a1a1a] hover:text-white" onClick={()=>void copy(analysis.verification)} title="Copy" aria-label="Copy source verification"><Copy className="size-4"/></Button></div></div>
        <div className="divide-y divide-[#1c1c1c]">{analysis.verification.split(/\n(?=\[(?:Supported|Needs citation)\])/i).filter(line=>line.trim()).map((entry,i)=>{const [claim,...details]=entry.trim().split(/\n/);const match=claim.match(/^\[(Supported|Needs citation)\]\s*(.*)$/i);const supported=match?.[1].toLowerCase()==="supported";return <div key={i} className="py-3"><div className="mb-2 flex items-center justify-between gap-2"><span className={"rounded-full px-3 py-1 text-[12px] font-semibold "+(supported?"bg-[#0a2e1d] text-[#22c55e]":"bg-[#0a2540] text-[#3b82f6]")}>{match?match[1]:"Unclassified"}</span><span className="font-mono text-[12px] text-[#d4d4d8]">Claim {i+1}</span></div><p className="text-[14px] leading-[1.5] text-[#e5e7eb]">{match?.[2]||claim}</p>{details.length>0&&<p className="mt-1 text-[13px] leading-[1.5] text-[#a1a1aa]">{details.join(" ")}</p>}</div>})}</div>
        <p className="mt-3 text-[11px] leading-5 text-[#8b8b92]">Verification is based on the supplied transcript. “Supported” means the claim appears in the source, not that it has been independently fact-checked.</p>
       </section>}
       <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#1c1c1c] pt-3"><span className="text-[11px] text-[#8b8b92]">Generated from {analysisSource.trim().split(/\s+/).filter(Boolean).length} source words</span><div className="flex items-center gap-2"><Button size="sm" variant="ghost" className="h-8 text-xs text-[#d4d4d8] hover:bg-[#1a1a1a] hover:text-white" onClick={()=>speak([analysis.overview,analysis.keyTakeaways,analysis.detailedAnalysis,analysis.faqs,analysis.verification].join("\n\n"),"analysis-full")}><Volume2 className="mr-1.5 size-3.5"/>Read Full Analysis</Button><Button size="sm" variant="ghost" className="h-8 text-xs text-[#d4d4d8] hover:bg-[#1a1a1a] hover:text-white" onClick={()=>void generateAnalysis()} disabled={!analysisSource.trim()||!!busy}><Sparkles className="mr-1.5 size-3.5"/>Regenerate</Button></div></div>
      </>}
     </div>
    </>}{tab==="library"&&<LearningLibraryPanel items={items} setItems={setItems} collections={collections} setCollections={setCollections} kind={kind} setKind={setKind} video={video} cues={cues} current={current} translations={translations} explanations={explanations} onSeek={onSeek}/>}{tab==="description"&&<section className="mx-auto w-full max-w-[780px] space-y-4 py-1"><div className="flex items-center justify-between gap-3"><h3 className="text-[16.5px] font-semibold tracking-tight text-white">Description</h3><span className="text-[11px] text-[#8b8b92]">Video details</span></div><div className="rounded-xl border border-[#222] bg-[#050505] p-4"><p className="whitespace-pre-wrap text-[14px] leading-[1.6] text-[#e5e7eb]">{video.description?.trim()||"No description is available for this video."}</p>{video.tags.length>0&&<div className="mt-4 flex flex-wrap gap-2 border-t border-[#1c1c1c] pt-3">{video.tags.map(tag=><span key={tag} className="rounded-full border border-[#262626] bg-[#141414] px-2.5 py-1 text-[11.5px] text-[#d4d4d8]">#{tag}</span>)}</div>}</div></section>}
  </div>
  {saveCue&&<div className="absolute inset-x-3 bottom-3 z-30 rounded-xl border border-primary/40 bg-popover p-4 text-popover-foreground shadow-2xl"><div className="mb-2 flex justify-between"><b className="text-sm">Save to Learning Library</b><Button size="icon" variant="ghost" className="size-7" onClick={()=>setSaveCue(null)}><X className="size-4"/></Button></div><p className="mb-3 max-h-16 overflow-y-auto text-sm">{saveCue.text}</p><label className="mb-1 block text-xs font-semibold" htmlFor="save-kind">Category</label><select id="save-kind" value={saveKind} onChange={e=>setSaveKind(e.target.value as Kind)} className="mb-3 h-9 w-full rounded border bg-background px-2 text-sm">{KINDS.filter(k=>k!=="Notes").map(k=><option key={k}>{k}</option>)}</select><p className="mb-1 text-xs font-semibold">Collections</p><div className="mb-3 flex flex-wrap gap-3">{collections.filter(c=>c.kind===saveKind).map(c=><label key={c.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={saveCollections.includes(c.id)} onChange={()=>setSaveCollections(old=>old.includes(c.id)?old.filter(x=>x!==c.id):[...old,c.id])}/>{c.name}</label>)}</div><Button className="w-full" onClick={saveLine}><Check className="mr-1 size-4"/>Save Item</Button></div>}
  {readBar&&<div role="region" aria-label="Read Aloud mini-player" className="fixed bottom-5 right-5 z-[70] flex w-[min(390px,calc(100vw-2.5rem))] items-center gap-2 rounded-2xl border border-primary/25 bg-background/95 p-2.5 shadow-2xl backdrop-blur-xl"><span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Volume2 className="size-4"/></span><div className="min-w-0 flex-1"><p className="text-xs font-semibold">{paused?"Read Aloud paused":"Reading aloud"}</p><p className="truncate text-[11px] text-muted-foreground">{renderSpeech(readText,readKey)}</p></div><Button size="icon" variant="ghost" className="size-8 shrink-0" onClick={()=>{if(paused){window.speechSynthesis.resume();setPaused(false);setReading(true);}else{window.speechSynthesis.pause();setPaused(true);setReading(false);}}} aria-label={paused?"Resume":"Pause"}>{paused?<Play className="size-4"/>:<Pause className="size-4"/>}</Button><label className="sr-only" htmlFor="read-rate">Read speed</label><select id="read-rate" value={rate} onChange={e=>setRate(Number(e.target.value))} className="h-8 rounded-lg border bg-background px-2 text-xs"><option value="0.75">0.75×</option><option value="1">1×</option><option value="1.25">1.25×</option><option value="1.5">1.5×</option><option value="2">2×</option></select><Button size="icon" variant="ghost" className="size-8 shrink-0" onClick={stopRead} aria-label="Stop Read Aloud"><X className="size-4"/></Button></div>}
  {error&&<div role="status" className="mx-3 mb-3 rounded border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}<button type="button" className="ml-2 underline" onClick={()=>setError("")}>Dismiss</button></div>}
 </section>;
}
