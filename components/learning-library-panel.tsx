"use client";

import { useMemo, useState, type Dispatch, type SetStateAction } from "react";
import { BookOpen, Check, ChevronDown, ChevronUp, Copy, Edit3, FolderPlus, MoreHorizontal, Plus, Search, Trash2, Volume2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatTimecode, type NativeVideo, type SrtCue } from "@/lib/native-videos";

type Kind = "Vocabulary" | "Sentences" | "Phrases" | "Notes";
type LibraryItem = { id:string; kind:Kind; text:string; translation:string; explanation:string; collections:string[]; time:number; videoId:string; videoTitle:string; createdAt:number };
type Collection = { id:string; kind:Kind; name:string };
type Props = {
  items:LibraryItem[];
  setItems:Dispatch<SetStateAction<LibraryItem[]>>;
  collections:Collection[];
  setCollections:Dispatch<SetStateAction<Collection[]>>;
  kind:Kind;
  setKind:Dispatch<SetStateAction<Kind>>;
  video:NativeVideo;
  cues:SrtCue[];
  current:number;
  translations:Record<string,string>;
  explanations:Record<string,string>;
  onSeek:(seconds:number)=>void;
};
const KINDS:Kind[]=["Vocabulary","Sentences","Phrases","Notes"];
function parseTime(value:string){const p=value.trim().split(":").map(Number);if(p.some(Number.isNaN))return 0;if(p.length===2)return p[0]*60+p[1];if(p.length===3)return p[0]*3600+p[1]*60+p[2];return 0;}

export function LearningLibraryPanel({items,setItems,collections,setCollections,kind,setKind,video,cues,current,translations,explanations,onSeek}:Props){
 const [query,setQuery]=useState("");
 const [selectedCollection,setSelectedCollection]=useState("ALL");
 const [sortAsc,setSortAsc]=useState(true);
 const [quickOpen,setQuickOpen]=useState(false);
 const [moreOpen,setMoreOpen]=useState(false);
 const [quickText,setQuickText]=useState("");
 const [quickTime,setQuickTime]=useState("00:00");
 const [quickCollection,setQuickCollection]=useState("");

 const [modalOpen,setModalOpen]=useState(false);
 const [editingId,setEditingId]=useState("");
 const [formKind,setFormKind]=useState<Kind>("Vocabulary");
 const [formText,setFormText]=useState("");
 const [formMeaning,setFormMeaning]=useState("");
 const [formTranslation,setFormTranslation]=useState("");
 const [formTime,setFormTime]=useState("00:00");
 const [formCollections,setFormCollections]=useState<string[]>([]);
 const [collectionModalOpen,setCollectionModalOpen]=useState(false);
 const [renameId,setRenameId]=useState("");
 const [renameName,setRenameName]=useState("");
 const [menuId,setMenuId]=useState("");
 const [message,setMessage]=useState("");
 const categoryCollections=collections.filter(c=>c.kind===kind);
 const visibleItems=useMemo(()=>{
  let result=items.filter(item=>item.kind===kind&&item.videoId===video.id);
  if(selectedCollection==="UNORGANIZED")result=result.filter(item=>item.collections.length===0);
  else if(selectedCollection!=="ALL")result=result.filter(item=>item.collections.includes(selectedCollection));
  const q=query.trim().toLowerCase();
  if(q)result=result.filter(item=>[item.text,item.translation,item.explanation,item.videoTitle,...item.collections.map(id=>collections.find(c=>c.id===id)?.name||"")].join(" ").toLowerCase().includes(q));
  return result.sort((a,b)=>sortAsc?a.time-b.time:b.time-a.time);
 },[items,kind,selectedCollection,query,collections,sortAsc,video.id]);
 const countFor=(id:string)=>items.filter(item=>item.kind===kind&&item.videoId===video.id&&(id==="UNORGANIZED"?item.collections.length===0:id==="ALL"||item.collections.includes(id))).length;
 function show(text:string){setMessage(text);window.setTimeout(()=>setMessage(""),1800);}
 function openAdd(){setEditingId("");setFormKind(kind);setFormText("");setFormMeaning("");setFormTranslation("");setFormTime(formatTimecode(current));setFormCollections([]);setModalOpen(true);}
 function openEdit(item:LibraryItem){setEditingId(item.id);setFormKind(item.kind);setFormText(item.text);setFormMeaning(item.explanation);setFormTranslation(item.translation);setFormTime(formatTimecode(item.time));setFormCollections([...item.collections]);setModalOpen(true);setMenuId("");}
 function saveForm(){
  if(!formText.trim()){show("Enter content before saving.");return;}
  const time=parseTime(formTime);
  if(editingId)setItems(old=>old.map(item=>item.id===editingId?{...item,kind:formKind,text:formText.trim(),explanation:formMeaning.trim(),translation:formTranslation.trim(),time,collections:formCollections}:item));
  else setItems(old=>[{id:crypto.randomUUID(),kind:formKind,text:formText.trim(),explanation:formMeaning.trim(),translation:formTranslation.trim(),collections:formCollections,time,videoId:video.id,videoTitle:video.title,createdAt:Date.now()},...old]);
  setKind(formKind);setSelectedCollection("ALL");setModalOpen(false);show(editingId?"Item updated":"Item saved");
 }
 function saveQuick(){
  if(!quickText.trim()){show("Enter a word, sentence, phrase or note.");return;}
  setItems(old=>[{id:crypto.randomUUID(),kind,text:quickText.trim(),translation:"",explanation:"",collections:quickCollection?[quickCollection]:[],time:parseTime(quickTime),videoId:video.id,videoTitle:video.title,createdAt:Date.now()},...old]);
  setSelectedCollection("ALL");setQuickText("");setQuickCollection("");show("Saved to Learning Library");
 }
 function openCollectionModal(id=""){
  setRenameId(id);
  setRenameName(id?(collections.find(c=>c.id===id)?.name||""):"");
  setCollectionModalOpen(true);
 }
 function saveCollectionModal(){
  const name=renameName.trim();
  if(!name){show("Enter a collection name.");return;}
  if(collections.some(c=>c.kind===kind&&c.name.toLowerCase()===name.toLowerCase()&&c.id!==renameId)){show("A collection with that name already exists.");return;}
  if(renameId)setCollections(old=>old.map(c=>c.id===renameId?{...c,name}:c));
  else setCollections(old=>[...old,{id:crypto.randomUUID(),kind,name}]);
  setCollectionModalOpen(false);setRenameId("");setRenameName("");show(renameId?"Collection renamed":"Collection created");
 }
 function deleteCollection(id:string){
  setCollections(old=>old.filter(c=>c.id!==id));
  setItems(old=>old.map(item=>({...item,collections:item.collections.filter(x=>x!==id)})));
  if(selectedCollection===id)setSelectedCollection("ALL");
 }
 function toggleMembership(item:LibraryItem,id:string){
  setItems(old=>old.map(row=>row.id!==item.id?row:{...row,collections:row.collections.includes(id)?row.collections.filter(x=>x!==id):[...row.collections,id]}));
 }
 async function copyItem(item:LibraryItem){
  try{await navigator.clipboard.writeText([item.text,item.explanation,item.translation,"["+formatTimecode(item.time)+"]"].filter(Boolean).join("\n"));show("Copied");}
  catch{show("Clipboard access was blocked.");}
 }
 function speak(text:string){if(!("speechSynthesis"in window)){show("Speech is unavailable in this browser.");return;}window.speechSynthesis.cancel();window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));}

 return <div className="mx-auto w-full max-w-[780px] space-y-4 rounded-2xl border border-[#1f1f1f] bg-black px-4 py-5 text-white sm:px-5 sm:py-6">
  <div className="flex items-center justify-between gap-3">
   <h3 className="text-[16.5px] font-semibold tracking-tight">Learning Library</h3>
   <div className="flex shrink-0 items-center gap-1">
    <Button size="icon" variant="ghost" className="size-8 text-[#d4d4d8] hover:bg-[#171717] hover:text-white" onClick={()=>{setQuickTime(formatTimecode(current));setQuickOpen(v=>!v);}} title="Save directly from Transcript" aria-label="Save directly from Transcript"><Plus className="size-4"/></Button>
    <div className="relative">
     <Button size="icon" variant="ghost" className="size-8 text-[#d4d4d8] hover:bg-[#171717] hover:text-white" onClick={()=>setMoreOpen(v=>!v)} title="More Learning Library actions" aria-label="More Learning Library actions"><MoreHorizontal className="size-4"/></Button>
     {moreOpen&&<div className="absolute right-0 top-9 z-30 w-44 rounded-lg border border-[#262626] bg-[#0b0b0b] p-1 shadow-xl">
      <button type="button" className="w-full rounded-md px-3 py-2 text-left text-[13px] text-[#e5e7eb] hover:bg-[#171717]" onClick={()=>{const blob=new Blob([JSON.stringify({items,collections,exportedAt:new Date().toISOString()},null,2)],{type:"application/json"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="omnivid-learning-library.json";a.click();URL.revokeObjectURL(url);setMoreOpen(false);show("Library exported");}}>Export library</button>
     </div>}
    </div>
   </div>
  </div>
  <div className="flex items-center gap-2 rounded-[10px] border border-[#242424] bg-[#050505] px-3.5 py-2.5 focus-within:border-[#404040]"><Search className="size-4 shrink-0 text-[#d4d4d8]"/><Input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search saved learning material..." className="h-6 border-0 bg-transparent p-0 text-[13.5px] text-white shadow-none placeholder:text-[#9ca3af] focus-visible:ring-0"/>{query&&<button type="button" onClick={()=>setQuery("")} aria-label="Clear search" className="text-xs text-[#a1a1aa] hover:text-white">Clear</button>}</div>
  <div className="flex flex-wrap gap-2" role="tablist" aria-label="Learning Library categories">{KINDS.map(k=><button key={k} type="button" role="tab" aria-selected={kind===k} onClick={()=>{setKind(k);setSelectedCollection("ALL");}} className={"rounded-full border px-4 py-1.5 text-[13px] font-medium transition-colors "+(kind===k?"border-white bg-white font-semibold text-black":"border-transparent bg-[#141414] text-[#e5e7eb] hover:bg-[#202020]")}>{k}</button>)}</div>
  {quickOpen&&<section className="space-y-3 rounded-xl border border-[#222] bg-[#050505] p-3.5">
   <div className="flex items-center justify-between"><h4 className="text-xs font-semibold text-[#d4d4d8]">Save from Transcript</h4><button type="button" onClick={()=>setQuickOpen(false)} aria-label="Close quick save" className="text-[#a1a1aa] hover:text-white"><X className="size-4"/></button></div>
   <div className="grid grid-cols-[76px_minmax(0,1fr)_auto] gap-2">
    <Input value={quickText} onChange={e=>setQuickText(e.target.value)} placeholder="Paste transcript line or word..." className="col-span-3 h-9 min-w-0 border-[#262626] bg-black text-[13px] text-white placeholder:text-[#71717a]"/>
    <Input value={quickTime} onChange={e=>setQuickTime(e.target.value)} placeholder="00:42" className="h-9 min-w-0 border-[#262626] bg-black text-[13px] text-white"/>
    <select value={quickCollection} onChange={e=>setQuickCollection(e.target.value)} className="h-9 min-w-0 rounded-lg border border-[#262626] bg-black px-2 text-[13px] text-white"><option value="">Unorganized</option>{collections.filter(c=>c.kind===kind).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>
    <Button size="sm" className="h-9 bg-white px-4 text-xs font-semibold text-black hover:bg-[#e5e5e5]" onClick={saveQuick}>Save</Button>
   </div>
  </section>}
  <section>
   <div className="flex items-center justify-between gap-3"><h4 className="text-[15.5px] font-semibold">Saved Items</h4><span className="text-[12.5px] tabular-nums text-[#a1a1aa]">{visibleItems.length} items</span></div>
   <div className="mb-3 mt-1 flex items-center justify-between gap-3"><span className="text-[12.5px] text-[#9ca3af]">Showing {kind.toLowerCase()} from this video</span><button type="button" onClick={()=>setSortAsc(v=>!v)} title="Sort by timestamp" aria-label={sortAsc?"Sort latest first":"Sort earliest first"} className="rounded-md p-1.5 text-[#d4d4d8] hover:bg-[#171717] hover:text-white">{sortAsc?<ChevronUp className="size-4"/>:<ChevronDown className="size-4"/>}</button></div>
   <div className="space-y-3">
    {visibleItems.length===0?<div className="rounded-xl border border-dashed border-[#242424] px-4 py-7 text-center text-[13px] text-[#9ca3af]">No {kind.toLowerCase()} in this view yet.</div>:visibleItems.map(item=>{
     const names=item.collections.map(id=>collections.find(c=>c.id===id)?.name).filter(Boolean);
     return <article key={item.id} className="rounded-xl border border-[#222] bg-[#050505] p-4 sm:p-[18px]">
      <div className="mb-2.5 flex items-center justify-between gap-2"><span className={"rounded-full border px-2.5 py-1 text-[11.5px] font-semibold "+(item.kind==="Vocabulary"?"border-[#12385d] bg-[#0a2540] text-[#60a5fa]":item.kind==="Sentences"?"border-[#14532d] bg-[#0a2e1d] text-[#22c55e]":"border-[#262626] bg-[#171717] text-[#e5e7eb]")}>{item.kind}</span><div className="flex min-w-0 items-center gap-2 text-[12px] tabular-nums text-[#a1a1aa]"><span className="max-w-[170px] truncate text-[#71717a]" title={item.videoTitle}>{item.videoTitle}</span><span>{formatTimecode(item.time)}</span></div></div>
      <p className="select-text text-[16.5px] font-semibold leading-[1.4] text-white">{item.text}</p>
      {item.explanation&&<p className="mt-1 text-[14px] leading-[1.45] text-[#d4d4d8]">{item.explanation}</p>}
      {item.translation&&<p className="mt-1.5 select-text text-[16px] leading-[1.5] text-[#e5e7eb]">{item.translation}</p>}
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#161616] pt-2.5"><span className="min-w-0 flex-1 truncate text-[12px] text-[#a1a1aa]">{names.length?names.join(", "):"Unorganized"}</span><div className="flex shrink-0 items-center gap-0.5">
       {item.kind!=="Notes"&&<Button size="icon" variant="ghost" className="size-7 text-[#d4d4d8] hover:bg-[#141414] hover:text-white" onClick={()=>speak([item.text,item.explanation,item.translation].filter(Boolean).join(". "))} aria-label="Play pronunciation" title="Listen"><Volume2 className="size-3.5"/></Button>}
       <Button size="icon" variant="ghost" className="size-7 text-[#d4d4d8] hover:bg-[#141414] hover:text-white" onClick={()=>void copyItem(item)} aria-label="Copy item" title="Copy"><Copy className="size-3.5"/></Button>
       <Button size="icon" variant="ghost" className="size-7 text-[#d4d4d8] hover:bg-[#141414] hover:text-white" onClick={()=>openEdit(item)} aria-label="Edit item" title="Edit"><Edit3 className="size-3.5"/></Button>
       {item.videoId===video.id&&<Button size="icon" variant="ghost" className="size-7 text-[#d4d4d8] hover:bg-[#141414] hover:text-white" onClick={()=>onSeek(item.time)} aria-label="Go to video timestamp" title="Go to video"><Check className="size-3.5"/></Button>}
       <Button size="icon" variant="ghost" className="size-7 text-[#d4d4d8] hover:bg-[#141414] hover:text-white" onClick={()=>setMenuId(menuId===item.id?"":item.id)} aria-label="More item actions" title="More actions"><MoreHorizontal className="size-4"/></Button>
      </div></div>
      {menuId===item.id&&<div className="mt-3 space-y-2 border-t border-[#222] pt-2.5">
       <div className="flex flex-wrap gap-2"><Button size="sm" variant="ghost" className="h-8 text-xs" onClick={()=>openEdit(item)}><Edit3 className="mr-1 size-3.5"/>Edit item</Button><Button size="sm" variant="ghost" className="h-8 text-xs text-red-300 hover:text-red-200" onClick={()=>{setItems(old=>old.filter(x=>x.id!==item.id));setMenuId("");show("Item deleted");}}><Trash2 className="mr-1 size-3.5"/>Delete item</Button></div>
       <p className="text-[11px] font-semibold uppercase tracking-wide text-[#71717a]">Collections</p>
       {collections.filter(c=>c.kind===item.kind).length?collections.filter(c=>c.kind===item.kind).map(c=><label key={c.id} className="flex items-center gap-2 py-0.5 text-[12.5px] text-[#e5e7eb]"><input type="checkbox" checked={item.collections.includes(c.id)} onChange={()=>toggleMembership(item,c.id)} className="accent-white"/>{c.name}</label>):<p className="text-xs text-[#a1a1aa]">No collections created for this category.</p>}
      </div>}
     </article>;
    })}
   </div>
   <div className="mt-3 flex flex-wrap items-center justify-between gap-2"><span className="text-[12px] text-[#71717a]">Saved items retain their source video and timestamp.</span><Button size="sm" variant="outline" className="h-8 border-[#262626] bg-[#050505] text-xs text-white hover:bg-[#141414]" onClick={openAdd}><Plus className="mr-1 size-3.5"/>Add item</Button></div>
  </section>
  <section className="border-t border-[#1c1c1c] pt-4">
   <div className="flex items-center justify-between gap-3"><h4 className="text-[15.5px] font-semibold">Collections</h4></div>
   <div className="mb-3 mt-1 flex items-center justify-between gap-3"><span className="text-[12.5px] text-[#9ca3af]">Organize your {kind.toLowerCase()}</span><Button size="sm" variant="outline" className="h-8 border-[#262626] bg-[#050505] text-xs text-white hover:bg-[#141414]" onClick={()=>openCollectionModal()}><FolderPlus className="mr-1 size-3.5"/>New collection</Button></div>
   <div className="space-y-2">
    <button type="button" onClick={()=>setSelectedCollection("ALL")} className={"flex w-full items-center justify-between rounded-[11px] border px-3.5 py-3 text-left transition-colors "+(selectedCollection==="ALL"?"border-white bg-[#0e0e0e]":"border-[#202020] bg-[#050505] hover:border-[#333]")}><span className="text-sm font-medium">All collections</span><span className="text-xs tabular-nums text-[#a1a1aa]">{countFor("ALL")} items ›</span></button>
    {categoryCollections.map(c=><div key={c.id} className={"flex items-center justify-between gap-2 rounded-[11px] border px-3.5 py-3 "+(selectedCollection===c.id?"border-white bg-[#0e0e0e]":"border-[#202020] bg-[#050505]")}>
     <button type="button" onClick={()=>setSelectedCollection(c.id)} className="min-w-0 flex-1 truncate text-left text-sm font-medium">{c.name}</button><div className="flex shrink-0 items-center gap-2 text-xs text-[#a1a1aa]"><span>{countFor(c.id)} items</span><button type="button" onClick={()=>openCollectionModal(c.id)} aria-label={"Rename "+c.name} className="hover:text-white">Rename</button><button type="button" onClick={()=>deleteCollection(c.id)} aria-label={"Delete "+c.name} className="hover:text-red-300">Delete</button></div>
    </div>)}
    <button type="button" onClick={()=>setSelectedCollection("UNORGANIZED")} className={"flex w-full items-center justify-between rounded-[11px] border px-3.5 py-3 text-left "+(selectedCollection==="UNORGANIZED"?"border-white bg-[#0e0e0e]":"border-[#202020] bg-[#050505] hover:border-[#333]")}><span className="text-sm font-medium">Unorganized</span><span className="text-xs tabular-nums text-[#a1a1aa]">{countFor("UNORGANIZED")} items ›</span></button>
   </div>
  </section>
  {modalOpen&&<div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/80 p-4" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setModalOpen(false);}}><section role="dialog" aria-modal="true" aria-labelledby="library-item-modal-title" className="max-h-[90vh] w-full max-w-[440px] overflow-y-auto rounded-[14px] border border-[#262626] bg-[#050505] p-5 shadow-2xl">
   <div className="mb-4 flex items-center justify-between"><h4 id="library-item-modal-title" className="text-[15.5px] font-semibold">{editingId?"Edit item":"Add item"}</h4><button type="button" onClick={()=>setModalOpen(false)} aria-label="Close dialog"><X className="size-4"/></button></div>
   <div className="space-y-3">
    <label className="block text-xs text-[#a1a1aa]">Category<select value={formKind} onChange={e=>{setFormKind(e.target.value as Kind);setFormCollections([]);}} className="mt-1 h-9 w-full rounded-lg border border-[#262626] bg-black px-2 text-sm text-white">{KINDS.map(k=><option key={k}>{k}</option>)}</select></label>
    <label className="block text-xs text-[#a1a1aa]">Title / word / sentence / phrase<input value={formText} onChange={e=>setFormText(e.target.value)} className="mt-1 h-9 w-full rounded-lg border border-[#262626] bg-black px-2.5 text-sm text-white"/></label>
    <label className="block text-xs text-[#a1a1aa]">Meaning / explanation (optional)<input value={formMeaning} onChange={e=>setFormMeaning(e.target.value)} className="mt-1 h-9 w-full rounded-lg border border-[#262626] bg-black px-2.5 text-sm text-white"/></label>
    <label className="block text-xs text-[#a1a1aa]">Translation / note detail<textarea value={formTranslation} onChange={e=>setFormTranslation(e.target.value)} className="mt-1 min-h-[68px] w-full rounded-lg border border-[#262626] bg-black px-2.5 py-2 text-sm text-white"/></label>
    <div className="grid grid-cols-2 gap-2"><label className="block text-xs text-[#a1a1aa]">Source video<input readOnly value={editingId?items.find(i=>i.id===editingId)?.videoTitle||video.title:video.title} className="mt-1 h-9 w-full rounded-lg border border-[#262626] bg-black px-2 text-sm text-white"/></label><label className="block text-xs text-[#a1a1aa]">Timestamp<input value={formTime} onChange={e=>setFormTime(e.target.value)} placeholder="00:30" className="mt-1 h-9 w-full rounded-lg border border-[#262626] bg-black px-2 text-sm text-white"/></label></div>
    <div><p className="mb-2 text-xs text-[#a1a1aa]">Collections (select one or more)</p><div className="flex flex-wrap gap-2">{collections.filter(c=>c.kind===formKind).map(c=><label key={c.id} className="inline-flex items-center gap-1.5 rounded-lg border border-[#262626] bg-[#111] px-2.5 py-1.5 text-xs text-[#e5e7eb]"><input type="checkbox" checked={formCollections.includes(c.id)} onChange={()=>setFormCollections(old=>old.includes(c.id)?old.filter(x=>x!==c.id):[...old,c.id])} className="accent-white"/>{c.name}</label>)}{!collections.some(c=>c.kind===formKind)&&<span className="text-xs text-[#71717a]">No custom collections yet. This item will stay Unorganized.</span>}</div></div>
   </div>
   <div className="mt-5 flex justify-end gap-2"><Button size="sm" variant="outline" className="border-[#262626] bg-[#050505] text-white" onClick={()=>setModalOpen(false)}>Cancel</Button><Button size="sm" className="bg-white font-semibold text-black hover:bg-[#e5e5e5]" onClick={saveForm}>Save</Button></div>
  </section></div>}
  {collectionModalOpen&&<div className="fixed inset-0 z-[95] flex items-center justify-center bg-black/80 p-4" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget){setCollectionModalOpen(false);setRenameId("");}}}><section role="dialog" aria-modal="true" aria-labelledby="library-collection-modal-title" className="w-full max-w-[440px] rounded-[14px] border border-[#262626] bg-[#050505] p-5 shadow-2xl">
   <div className="mb-4 flex items-center justify-between"><h4 id="library-collection-modal-title" className="text-[15.5px] font-semibold">{renameId?"Rename Collection":"New "+kind+" Collection"}</h4><button type="button" onClick={()=>{setCollectionModalOpen(false);setRenameId("");}} aria-label="Close dialog"><X className="size-4"/></button></div>
   <label className="block text-xs text-[#a1a1aa]">Collection name<Input autoFocus value={renameName} onChange={e=>setRenameName(e.target.value)} placeholder="e.g. Academic Terms" className="mt-1.5 h-9 border-[#262626] bg-black text-sm text-white"/></label>
   <div className="mt-5 flex justify-end gap-2"><Button size="sm" variant="outline" className="border-[#262626] bg-[#050505] text-white" onClick={()=>{setCollectionModalOpen(false);setRenameId("");}}>Cancel</Button><Button size="sm" className="bg-white font-semibold text-black hover:bg-[#e5e5e5]" onClick={saveCollectionModal}>Save</Button></div>
  </section></div>}
  {message&&<div role="status" className="fixed bottom-5 right-5 z-[100] rounded-full border border-[#2b2b2b] bg-[#141414] px-4 py-2 text-xs text-white shadow-xl">{message}</div>}
 </div>;
}
