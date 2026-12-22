"use client";

import { useEffect, useMemo, useState } from "react";
import { BookOpen, Bookmark, Check, ChevronDown, ChevronUp, Clipboard, Copy, FolderPlus, Library, MoreHorizontal, Pause, Play, Search, Settings2, Sparkles, Volume2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import { listAtlasVisionModels } from "@/lib/atlas-models";
import { formatTimecode, type NativeVideo, type SrtCue } from "@/lib/native-videos";

type Tab = "transcript" | "analysis" | "library";
type SavedKind = "Vocabulary" | "Sentences" | "Phrases" | "Notes";
type SavedItem = { id: string; kind: SavedKind; text: string; translation: string; explanation: string; collection: string; time: number; videoId: string; videoTitle: string; createdAt: number };
type Collection = { id: string; kind: SavedKind; name: string };
const KINDS: SavedKind[] = ["Vocabulary", "Sentences", "Phrases", "Notes"];
const STORE_KEY = "omnivid-native-learning-library-v1";

export function NativeVideoIntelligencePanel({ video, cues, current, onSeek }: { video: NativeVideo; cues: SrtCue[]; current: number; onSeek: (seconds: number) => void }) {
  const { activeProfile } = useOmnvid();
  const models = listAtlasVisionModels(activeProfile.id);
  const [tab, setTab] = useState<Tab>("transcript");
  const [query, setQuery] = useState("");
  const [sync, setSync] = useState(true);
  const [saved, setSaved] = useState<SavedItem[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [kind, setKind] = useState<SavedKind>("Vocabulary");
  const [collection, setCollection] = useState("Unorganized");
  const [saveTarget, setSaveTarget] = useState<SrtCue | null>(null);
  const [noteText, setNoteText] = useState("");
  const [newCollection, setNewCollection] = useState("");
  const [analysis, setAnalysis] = useState<{ overview: string; keyTakeaways: string; detailedAnalysis: string; faqs: string } | null>(null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const [readText, setReadText] = useState("");
  const [reading, setReading] = useState(false);
  const [readRate, setReadRate] = useState(1);
  const [showReadBar, setShowReadBar] = useState(false);
  const [showLibrarySettings, setShowLibrarySettings] = useState(false);
  const [itemMenu, setItemMenu] = useState<string | null>(null);

  useEffect(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORE_KEY) || "{}");
      setSaved(Array.isArray(parsed.saved) ? parsed.saved : []);
      setCollections(Array.isArray(parsed.collections) ? parsed.collections : []);
    } catch { setSaved([]); setCollections([]); }
  }, []);
  useEffect(() => {
    try { localStorage.setItem(STORE_KEY, JSON.stringify({ saved, collections })); } catch { /* Storage may be unavailable. */ }
  }, [saved, collections]);
  useEffect(() => {
    setAnalysis(null);
    setError("");
    setQuery("");
    stopReading();
    // Saved learning material is intentionally retained across videos.
  }, [video.id]);

  const filtered = useMemo(() => cues.filter(c => c.text.toLowerCase().includes(query.trim().toLowerCase())), [cues, query]);
  const filteredSaved = useMemo(() => saved.filter(item => item.videoId === video.id && item.kind === kind && (item.text + " " + item.translation + " " + item.explanation).toLowerCase().includes(query.trim().toLowerCase())), [saved, video.id, kind, query]);
  const availableCollections = collections.filter(c => c.kind === kind);
  const copy = async (text: string) => { try { await navigator.clipboard.writeText(text); } catch { setError("Clipboard access is unavailable in this browser."); } };
  function stopReading() { if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel(); setReading(false); setShowReadBar(false); }
  function speak(text: string) {
    if (!(typeof window !== "undefined" && "speechSynthesis" in window)) { setError("Read Aloud is not supported by this browser."); return; }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = readRate;
    utterance.onend = () => setReading(false);
    utterance.onerror = () => setReading(false);
    setReadText(text);
    setShowReadBar(true);
    setReading(true);
    window.speechSynthesis.speak(utterance);
  }
  function saveCue(cue: SrtCue, selectedKind: SavedKind = "Sentences") {
    setSaveTarget(cue);
    setKind(selectedKind);
    setCollection("Unorganized");
  }
  function confirmSave() {
    if (!saveTarget) return;
    setSaved(prev => [{ id: crypto.randomUUID(), kind, text: saveTarget.text, translation: "", explanation: "", collection, time: saveTarget.start, videoId: video.id, videoTitle: video.title, createdAt: Date.now() }, ...prev]);
    setSaveTarget(null);
    setTab("library");
  }
  function addNote() {
    if (!noteText.trim()) return;
    setSaved(prev => [{ id: crypto.randomUUID(), kind: "Notes", text: noteText.trim(), translation: "", explanation: "", collection: "Unorganized", time: current, videoId: video.id, videoTitle: video.title, createdAt: Date.now() }, ...prev]);
    setNoteText("");
    setKind("Notes");
  }
  async function generateAnalysis() {
    const model = models[0];
    if (!model) { setError("Add a compatible model in Atlas Discovery Agent settings before generating AI analysis."); return; }
    if (!cues.length) { setError("Attach an SRT/VTT transcript before generating analysis."); return; }
    setGenerating(true); setError("");
    const prompt = "You are an educational video analyst. Use only the transcript below. Return four clearly labeled sections: OVERVIEW, KEY TAKEAWAYS, DETAILED ANALYSIS, FAQs. Explain concepts accurately, preserve important details, and do not invent facts.\nVideo: " + video.title + "\nChannel: " + video.channel + "\nTranscript:\n" + cues.map(c => "[" + formatTimecode(c.start) + "] " + c.text).join("\n").slice(0, 24000);
    try {
      const response = await fetch("/api/atlas-model", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ baseUrl: model.baseUrl, model: model.model, apiKey: model.apiKey, prompt }) });
      const result = await response.json();
      if (!response.ok || !result.ok || typeof result.text !== "string") throw new Error(result.error || "AI analysis could not be generated.");
      const text = result.text as string;
      const extract = (label: string, next: string) => {
        const start = text.toLowerCase().indexOf(label.toLowerCase());
        if (start < 0) return "";
        const from = start + label.length;
        const end = next ? text.toLowerCase().indexOf(next.toLowerCase(), from) : -1;
        return text.slice(from, end < 0 ? undefined : end).replace(/^[:\s#*-]+/, "").trim();
      };
      setAnalysis({
        overview: extract("OVERVIEW", "KEY TAKEAWAYS") || text,
        keyTakeaways: extract("KEY TAKEAWAYS", "DETAILED ANALYSIS"),
        detailedAnalysis: extract("DETAILED ANALYSIS", "FAQs"),
        faqs: extract("FAQs", ""),
      });
    } catch (e) { setError(e instanceof Error ? e.message : "AI analysis failed."); }
    finally { setGenerating(false); }
  }
  const activeCue = sync ? cues.find(c => current >= c.start && current <= c.end) : null;

  return <section className="relative overflow-hidden rounded-xl border border-border bg-card/70 text-[15px]">
    <div className="grid grid-cols-3 border-b border-border bg-muted/40 p-1">
      {([{ id: "transcript", label: "Transcript" }, { id: "analysis", label: "AI Analysis" }, { id: "library", label: "Learning Library" }] as const).map(t => <button key={t.id} type="button" onClick={() => setTab(t.id)} aria-pressed={tab === t.id} className={"min-w-0 rounded-lg px-2 py-2.5 text-sm font-semibold transition-colors " + (tab === t.id ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}>{t.label}</button>)}
    </div>
    <div className="space-y-3 p-3 sm:p-4">
      {tab === "transcript" && <>
        <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-base font-semibold">Transcript</h3><p className="text-xs text-muted-foreground">{cues.length ? "Original transcript · uploaded subtitle track" : "No transcript track attached"}</p></div><Button variant="outline" size="sm" className="h-9 gap-1.5 text-sm" disabled={!cues.length} onClick={() => void copy(cues.map(c => "[" + formatTimecode(c.start) + "] " + c.text).join("\n"))}><Clipboard className="size-4" />Copy All</Button></div>
        <div className="flex gap-2"><div className="relative min-w-0 flex-1"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search transcript…" className="h-10 pl-9 text-sm" /></div><Button variant={sync ? "default" : "outline"} size="sm" className="h-10 shrink-0 text-sm" onClick={() => setSync(v => !v)} aria-pressed={sync}>Sync to Video</Button></div>
        <div className="flex items-center justify-between text-xs text-muted-foreground"><span>ORIGINAL LANGUAGE</span><span>Translation is not available for this subtitle track</span></div>
        {cues.length ? <div className="max-h-[390px] space-y-2 overflow-y-auto pr-1">{filtered.map((cue, i) => <article key={cue.start + "-" + i} className={"rounded-lg border p-3 " + (activeCue === cue ? "border-primary bg-primary/5" : "border-transparent bg-muted/30")}>
          <button type="button" onClick={() => onSeek(cue.start)} className="mb-1 block font-mono text-xs font-semibold tabular-nums text-primary">[{formatTimecode(cue.start)}]</button>
          <p className="select-text text-[15px] leading-7">{cue.text}</p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <Button variant="ghost" size="sm" className="h-8 px-2 text-xs" onClick={() => void copy(cue.text)}><Copy className="mr-1 size-3.5" />Copy</Button>
            <Button variant="ghost" size="sm" className="h-8 px-2 text-xs" onClick={() => saveCue(cue)}><Bookmark className="mr-1 size-3.5" />Save</Button>
            <Button variant="ghost" size="sm" className="h-8 px-2 text-xs" onClick={() => speak(cue.text)}><Volume2 className="mr-1 size-3.5" />Read Aloud</Button>
            <Button variant="ghost" size="sm" className="h-8 px-2 text-xs" onClick={() => setItemMenu(itemMenu === "cue-" + i ? null : "cue-" + i)}><MoreHorizontal className="size-4" />More</Button>
            {itemMenu === "cue-" + i && <span className="text-xs text-muted-foreground">Copy original · Explain with AI</span>}
          </div>
        </article>)}</div> : <p className="rounded-lg bg-muted/40 p-4 text-sm leading-6 text-muted-foreground">Attach an SRT/VTT subtitle track using the subtitle controls in the player. Timestamped, searchable transcript lines will appear here.</p>}
        <div className="sticky bottom-2 flex justify-end"><Button size="sm" variant={sync ? "default" : "outline"} className="h-9 rounded-full shadow-lg" onClick={() => setSync(v => !v)}><span className="mr-1.5 size-2 rounded-full bg-current" />{sync ? "Sync to Video: On" : "Sync to Video: Off"}</Button></div>
      </>}
      {tab === "analysis" && <>
        <div className="flex items-center justify-between gap-2"><div><h3 className="text-base font-semibold">AI Analysis</h3><p className="text-xs text-muted-foreground">Structured learning notes from this video's transcript</p></div><Button size="sm" className="h-9 gap-1.5 text-sm" onClick={() => void generateAnalysis()} disabled={generating || !cues.length}><Sparkles className="size-4" />{generating ? "Analyzing…" : analysis ? "Regenerate" : "Generate Analysis"}</Button></div>
        {!analysis ? <p className="rounded-lg bg-muted/40 p-4 text-sm leading-6 text-muted-foreground">{cues.length ? models.length ? "Generate an overview, key takeaways, detailed analysis, and FAQs using your configured Atlas model." : "Add a compatible model in Atlas Discovery Agent settings to generate analysis." : "Attach an SRT/VTT transcript first. AI analysis is grounded in the supplied transcript."}</p> : <div className="space-y-3">
          {([{ title: "Overview", value: analysis.overview }, { title: "Key Takeaways", value: analysis.keyTakeaways }, { title: "Detailed Analysis", value: analysis.detailedAnalysis }, { title: "FAQs", value: analysis.faqs }] as const).map(section => <article key={section.title} className="rounded-lg border border-border bg-background/50 p-3"><div className="mb-2 flex items-center justify-between gap-2"><h4 className="text-sm font-semibold">{section.title}</h4><div className="flex gap-1"><Button variant="ghost" size="icon" className="size-8" onClick={() => speak(section.value)} aria-label={"Read " + section.title}><Volume2 className="size-4" /></Button><Button variant="ghost" size="icon" className="size-8" onClick={() => void copy(section.value)} aria-label={"Copy " + section.title}><Copy className="size-4" /></Button></div></div><div className="whitespace-pre-wrap select-text text-[15px] leading-7">{section.value || "This section was not returned by the model."}</div></article>)}
          <Button variant="outline" className="w-full gap-2 text-sm" onClick={() => speak([analysis.overview, analysis.keyTakeaways, analysis.detailedAnalysis, analysis.faqs].join("\n\n"))}><Volume2 className="size-4" />Read Full AI Analysis</Button>
        </div>}
      </>}
      {tab === "library" && <>
        <div className="flex items-center justify-between gap-2"><div><h3 className="text-base font-semibold">Learning Library</h3><p className="text-xs text-muted-foreground">Only items you explicitly save are stored here</p></div><Button variant="outline" size="icon" className="size-9" onClick={() => setShowLibrarySettings(v => !v)} aria-label="Library settings"><Settings2 className="size-4" /></Button></div>
        <div className="relative"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search saved material…" className="h-10 pl-9 text-sm" /></div>
        <div className="grid grid-cols-4 gap-1 rounded-lg bg-muted/40 p-1">{KINDS.map(k => <button key={k} type="button" onClick={() => setKind(k)} aria-pressed={kind === k} className={"rounded-md px-1 py-2 text-xs font-semibold " + (kind === k ? "bg-background text-foreground shadow-sm" : "text-muted-foreground")}>{k}</button>)}</div>
        {showLibrarySettings && <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border p-3"><Input value={newCollection} onChange={e => setNewCollection(e.target.value)} placeholder={"New " + kind + " collection"} className="h-9 min-w-0 flex-1 text-sm" /><Button size="sm" className="h-9" disabled={!newCollection.trim()} onClick={() => { setCollections(p => [...p, { id: crypto.randomUUID(), kind, name: newCollection.trim() }]); setNewCollection(""); }}>Create</Button></div>}
        <div className="space-y-2">{filteredSaved.length ? filteredSaved.map(item => <article key={item.id} className="rounded-lg border border-border bg-background/50 p-3"><div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="select-text text-sm leading-6">{item.text}</p>{item.translation && <p className="mt-1 text-sm text-muted-foreground">{item.translation}</p>}<p className="mt-2 text-xs text-muted-foreground">{item.videoTitle} · {formatTimecode(item.time)} · {item.collection}</p></div><Button variant="ghost" size="icon" className="size-8 shrink-0" onClick={() => setItemMenu(itemMenu === item.id ? null : item.id)} aria-label="Item actions"><MoreHorizontal className="size-4" /></Button></div><div className="mt-2 flex flex-wrap gap-1"><Button variant="ghost" size="sm" className="h-8 text-xs" onClick={() => onSeek(item.time)}>Go to video</Button><Button variant="ghost" size="sm" className="h-8 text-xs" onClick={() => speak(item.text + (item.translation ? ". " + item.translation : ""))}><Volume2 className="mr-1 size-3.5" />Read Aloud</Button><Button variant="ghost" size="sm" className="h-8 text-xs" onClick={() => void copy(item.text)}>Copy</Button></div>{itemMenu === item.id && <div className="mt-2 flex flex-wrap gap-2 border-t border-border pt-2"><select aria-label="Move to collection" value={item.collection} onChange={e => setSaved(p => p.map(x => x.id === item.id ? { ...x, collection: e.target.value } : x))} className="h-9 rounded-md border border-border bg-background px-2 text-xs"><option>Unorganized</option>{availableCollections.map(c => <option key={c.id}>{c.name}</option>)}</select><Button variant="ghost" size="sm" className="h-9 text-xs text-destructive" onClick={() => setSaved(p => p.filter(x => x.id !== item.id))}>Delete</Button></div>}</article>) : <p className="rounded-lg bg-muted/40 p-4 text-sm text-muted-foreground">No saved {kind.toLowerCase()} for this video yet. Save a transcript sentence or add a note.</p>}</div>
        {kind === "Notes" && <div className="space-y-2 rounded-lg border border-border p-3"><textarea value={noteText} onChange={e => setNoteText(e.target.value)} placeholder="Write a note at the current video timestamp…" className="min-h-20 w-full resize-y rounded-md border border-border bg-background p-3 text-sm" /><Button size="sm" className="h-9" disabled={!noteText.trim()} onClick={addNote}>Save Note at {formatTimecode(current)}</Button></div>}
        <div className="space-y-2 border-t border-border pt-3"><h4 className="flex items-center gap-2 text-sm font-semibold"><Library className="size-4" />Collections</h4><div className="flex flex-wrap gap-2"><button type="button" onClick={() => setCollection("Unorganized")} className="rounded-full border border-border px-3 py-1.5 text-xs">Unorganized</button>{availableCollections.map(c => <button key={c.id} type="button" onClick={() => setCollection(c.name)} className="rounded-full border border-border px-3 py-1.5 text-xs">{c.name}</button>)}</div></div>
      </>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {saveTarget && <div className="rounded-lg border border-primary/40 bg-primary/5 p-3"><div className="mb-2 flex items-center justify-between"><h4 className="text-sm font-semibold">Save to Learning Library</h4><Button variant="ghost" size="icon" className="size-7" onClick={() => setSaveTarget(null)}><X className="size-4" /></Button></div><p className="mb-3 text-sm">{saveTarget.text}</p><div className="grid grid-cols-2 gap-2"><label className="text-xs text-muted-foreground">Category<select value={kind} onChange={e => setKind(e.target.value as SavedKind)} className="mt-1 h-9 w-full rounded-md border border-border bg-background px-2 text-sm">{KINDS.filter(k => k !== "Notes").map(k => <option key={k}>{k}</option>)}</select></label><label className="text-xs text-muted-foreground">Collection<select value={collection} onChange={e => setCollection(e.target.value)} className="mt-1 h-9 w-full rounded-md border border-border bg-background px-2 text-sm"><option>Unorganized</option>{collections.filter(c => c.kind === kind).map(c => <option key={c.id}>{c.name}</option>)}</select></label></div><Button className="mt-3 w-full" onClick={confirmSave}><Check className="mr-1 size-4" />Save Item</Button></div>}
      {showReadBar && <div className="sticky bottom-2 flex flex-wrap items-center gap-2 rounded-full border border-border bg-background/95 p-2 shadow-xl backdrop-blur"><Volume2 className="ml-1 size-4 text-primary" /><span className="max-w-[120px] flex-1 truncate text-xs">{reading ? "Reading aloud…" : "Read Aloud paused"}</span><Button size="icon" variant="ghost" className="size-8" onClick={() => { if (reading) { window.speechSynthesis.pause(); setReading(false); } else { window.speechSynthesis.resume(); setReading(true); } }} aria-label={reading ? "Pause reading" : "Resume reading"}>{reading ? <Pause className="size-4" /> : <Play className="size-4" />}</Button><select value={readRate} onChange={e => setReadRate(Number(e.target.value))} aria-label="Read aloud speed" className="h-8 rounded-md border border-border bg-background px-2 text-xs"><option value="0.75">0.75×</option><option value="1">1×</option><option value="1.25">1.25×</option><option value="1.5">1.5×</option><option value="2">2×</option></select><Button size="icon" variant="ghost" className="size-8" onClick={stopReading} aria-label="Stop reading"><X className="size-4" /></Button></div>}
    </div>
  </section>;
}
