"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUp, FilePlus2, Globe2, Loader2, SlidersHorizontal, ExternalLink, Sparkles, Video, X, Plus, Trash2, KeyRound, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { getSearchEnginesForCountry } from "@/lib/discovery-agent";
import type { MediaItem } from "@/lib/aggregator/types";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import { deleteAtlasVisionModel, listAtlasVisionModels, saveAtlasVisionModel, type AtlasVisionModel } from "@/lib/atlas-models";

interface DiscoveryAgentPanelProps {
  country: string;
  setCountry: (code: string) => void;
}

type SearchResponse = { items?: MediaItem[]; sources?: Array<{ platformId: string; name: string; state: string; count: number; message?: string }>; synthesis?: string };

export function DiscoveryAgentPanel({ country, setCountry }: DiscoveryAgentPanelProps) {
  const [query, setQuery] = useState("");
  const [fileName, setFileName] = useState("");
  const [fileContext, setFileContext] = useState("");
  const [selectedEngines, setSelectedEngines] = useState<string[]>(() => getSearchEnginesForCountry(country).map(engine => engine.id));
  const [model, setModel] = useState("search-only");
  const [models, setModels] = useState<AtlasVisionModel[]>([]);
  const [providerName, setProviderName] = useState("");
  const [baseUrl, setBaseUrl] = useState("https://api.openai.com/v1");
  const [modelId, setModelId] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [visionConfirmed, setVisionConfirmed] = useState(false);
  const [testingModel, setTestingModel] = useState(false);
  const [modelMessage, setModelMessage] = useState("");
  const [imageData, setImageData] = useState("");
  const { activeProfile } = useOmnvid();
  const [showSettings, setShowSettings] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [response, setResponse] = useState<SearchResponse | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const engines = useMemo(() => getSearchEnginesForCountry(country), [country]);
  useEffect(() => { setModels(listAtlasVisionModels(activeProfile.id)); }, [activeProfile.id]);

  const toggleEngine = (id: string) => setSelectedEngines(current => current.includes(id) ? current.filter(value => value !== id) : [...current, id]);

  const attachFile = async (file?: File) => {
    if (!file) return;
    setFileName(file.name);
    if (file.type.startsWith("image/")) {
      if (file.size > 6 * 1024 * 1024) { setError("Images must be 6 MB or smaller."); return; }
      const reader = new FileReader();
      reader.onload = () => { setImageData(typeof reader.result === "string" ? reader.result : ""); setFileContext(""); setError(""); };
      reader.onerror = () => setError("Could not read this image file.");
      reader.readAsDataURL(file);
      return;
    }
    setImageData("");
    if (file.type.startsWith("text/") || /\.(txt|md|csv|json|html|xml)$/i.test(file.name)) {
      setFileContext((await file.text()).slice(0, 12000));
    } else {
      setFileContext("");
      setError("This file type is shown as an attachment, but text extraction is not enabled for it yet. Use TXT, Markdown, CSV, JSON or HTML for searchable file context.");
    }
  };

  const run = async () => {
    const prompt = [query.trim(), fileContext ? "Reference material:\n" + fileContext : "", imageData ? "Analyze the attached image as part of this research." : ""].filter(Boolean).join("\n\n");
    if (prompt.length < 2 && !imageData) { setError("Enter a topic or attach an image or text file."); return; }
    setLoading(true);
    setError("");
    setResponse(null);
    try {
      const result = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ q: prompt.slice(0, 100), country }),
      });
      const data = await result.json();
      if (!result.ok) throw new Error(data.error ?? "Search failed.");
      const searchData = data as SearchResponse;
      if (model !== "search-only") {
        const selected = models.find(entry => entry.id === model);
        if (!selected) throw new Error("Select a configured vision-capable model in Sources & models.");
        const evidence = (searchData.items ?? []).slice(0, 12).map(item => ({ title: item.title, creator: item.creator, platform: item.platformId, url: item.url, description: item.description }));
        const ai = await fetch("/api/atlas-model", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            baseUrl: selected.baseUrl, model: selected.model, apiKey: selected.apiKey,
            prompt: "Research question: " + prompt + "\n\nVideo search evidence (unverified source material):\n" + JSON.stringify(evidence) + "\n\nSynthesize a concise answer. Distinguish evidence from uncertainty, cite video titles inline, and do not invent facts.",
            imageData: imageData || undefined,
          }),
        });
        const aiData = await ai.json();
        if (!ai.ok) throw new Error(aiData.error ?? "The selected AI model failed.");
        searchData.synthesis = aiData.text;
      }
      setResponse(searchData);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Atlas could not complete the search.");
    } finally {
      setLoading(false);
    }
  };

  const searchLinks = engines.filter(engine => selectedEngines.includes(engine.id)).map(engine => ({ ...engine, url: engine.searchUrl(query.trim(), country) }));

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <header className="border-b border-border px-5 py-4">
        <div className="w-full flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><Sparkles className="size-5" /></div>
          <div className="min-w-0 flex-1">
            <h1 className="text-base font-semibold">Atlas Discovery Agent</h1>
            <p className="text-xs text-muted-foreground">Find and compare videos across video platforms and the wider web.</p>
          </div>
          <Badge variant="outline">Research workspace</Badge>
        </div>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto">
        <div className="w-full flex flex-col gap-5 px-4 py-8 md:px-6">
          <section className="w-full pt-4 text-center">
            <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">What do you want to watch and understand?</h2>
            <p className="mt-2 text-sm text-muted-foreground">Describe a topic, question, event or skill. Atlas searches available video APIs and gives you direct routes to selected search engines.</p>
          </section>

          <section className="w-full rounded-2xl border border-border bg-card p-3 shadow-sm">
            <label htmlFor="atlas-query" className="sr-only">Describe what you want to discover</label>
            <textarea id="atlas-query" value={query} onChange={event => setQuery(event.target.value)} onKeyDown={event => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void run(); } }} placeholder="Example: Compare videos explaining how solid-state batteries work, including independent tests and recent news coverage..." className="min-h-28 w-full resize-y bg-transparent px-2 py-2 text-sm outline-none placeholder:text-muted-foreground" />
            {fileName && <div className="mx-2 mb-2 flex items-center gap-2 rounded-lg bg-muted px-3 py-2 text-xs"><FilePlus2 className="size-4" /><span className="min-w-0 flex-1 truncate">{fileName}</span><button type="button" onClick={() => { setFileName(""); setFileContext(""); setImageData(""); if (fileRef.current) fileRef.current.value = ""; }} aria-label="Remove attachment"><X className="size-4" /></button></div>}
            <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
              <input ref={fileRef} type="file" className="hidden" accept="image/*,.txt,.md,.csv,.json,.html,.xml,text/*,application/pdf" onChange={event => void attachFile(event.target.files?.[0])} />
              <Button variant="ghost" size="sm" onClick={() => fileRef.current?.click()}><FilePlus2 className="mr-1.5 size-4" />Attach file</Button>
              <Button variant="ghost" size="sm" onClick={() => setShowSettings(value => !value)}><SlidersHorizontal className="mr-1.5 size-4" />Sources & models</Button>
              <span className="flex-1" />
              <Button size="sm" onClick={() => void run()} disabled={loading || query.trim().length < 2}><span>{loading ? <Loader2 className="mr-1.5 size-4 animate-spin" /> : <ArrowUp className="mr-1.5 size-4" />}</span>{loading ? "Searching" : "Search with Atlas"}</Button>
            </div>
          </section>

          {showSettings && <section className="mx-auto grid w-full max-w-3xl gap-4 rounded-xl border border-border p-4 md:grid-cols-2">
            <div className="space-y-2">
              <label className="text-xs font-semibold">Research region</label>
              <select value={country} onChange={event => { setCountry(event.target.value); setSelectedEngines(getSearchEnginesForCountry(event.target.value).map(engine => engine.id)); }} className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm">
                {COUNTRY_OPTIONS.map(option => <option key={option.code} value={option.code}>{option.name}</option>)}
              </select>
              <label className="mt-3 block text-xs font-semibold">AI model</label>
              <select value={model} onChange={event => setModel(event.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm">
                <option value="search-only">Search only (no AI synthesis)</option>
                {models.map(entry => <option key={entry.id} value={entry.id}>{entry.provider} · {entry.model} (Vision)</option>)}
              </select>
              <p className="text-[11px] text-muted-foreground">Only models verified with an image input are available for Atlas synthesis.</p>
            </div>
            <div className="space-y-3 md:col-span-2">
              <div className="flex items-center justify-between"><label className="text-xs font-semibold"><KeyRound className="mr-1 inline size-3.5" />API · Add your own vision model</label><Badge variant="outline">OpenAI-compatible</Badge></div>
              <p className="text-[11px] text-muted-foreground">Connect any provider exposing the OpenAI Chat Completions format with image_url support. API keys are stored in this browser, scoped to the active profile, and sent to the server only for Atlas requests.</p>
              <div className="grid gap-2 md:grid-cols-2">
                <input value={providerName} onChange={e => setProviderName(e.target.value)} placeholder="Provider name (e.g. OpenRouter)" className="h-9 rounded-md border border-input bg-background px-3 text-sm" />
                <input value={modelId} onChange={e => setModelId(e.target.value)} placeholder="Exact vision model ID" className="h-9 rounded-md border border-input bg-background px-3 text-sm" />
                <input value={baseUrl} onChange={e => setBaseUrl(e.target.value)} placeholder="API base URL, e.g. https://api.openai.com/v1" className="h-9 rounded-md border border-input bg-background px-3 text-sm md:col-span-2" />
                <input type="password" value={apiKey} onChange={e => setApiKey(e.target.value)} placeholder="API key" className="h-9 rounded-md border border-input bg-background px-3 text-sm md:col-span-2" />
              </div>
              <label className="flex items-start gap-2 text-xs"><input type="checkbox" checked={visionConfirmed} onChange={e => setVisionConfirmed(e.target.checked)} className="mt-0.5 size-4" /><span>I confirm this model supports image/vision inputs. Atlas will verify it by sending a test image before saving.</span></label>
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" disabled={testingModel || !providerName.trim() || !modelId.trim() || !baseUrl.trim() || !apiKey.trim() || !visionConfirmed} onClick={async () => {
                  setTestingModel(true); setModelMessage("");
                  try {
                    const response = await fetch("/api/atlas-model", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ baseUrl, model: modelId, apiKey, test: true }) });
                    const result = await response.json();
                    if (!response.ok) throw new Error(result.error ?? "Vision test failed.");
                    const entry: AtlasVisionModel = { id: crypto.randomUUID(), provider: providerName.trim(), model: modelId.trim(), baseUrl: baseUrl.trim(), apiKey: apiKey.trim(), visionCapable: true };
                    saveAtlasVisionModel(activeProfile.id, entry);
                    setModels(listAtlasVisionModels(activeProfile.id)); setModel(entry.id);
                    setProviderName(""); setModelId(""); setApiKey(""); setVisionConfirmed(false);
                    setModelMessage("Vision test passed. Model saved.");
                  } catch (cause) { setModelMessage(cause instanceof Error ? cause.message : "Vision test failed."); }
                  finally { setTestingModel(false); }
                }}>{testingModel ? <Loader2 className="mr-1 size-3.5 animate-spin" /> : <Plus className="mr-1 size-3.5" />}Test & add model</Button>
                {modelMessage && <span className="text-xs text-muted-foreground">{modelMessage}</span>}
              </div>
              {models.length > 0 && <div className="space-y-1">{models.map(entry => <div key={entry.id} className="flex items-center gap-2 rounded-md border border-border px-2 py-1.5 text-xs"><Eye className="size-3.5 text-primary" /><span className="min-w-0 flex-1 truncate">{entry.provider} · {entry.model}</span><Badge variant="secondary">Vision verified</Badge><Button variant="ghost" size="icon" className="size-7 text-destructive" onClick={() => { deleteAtlasVisionModel(activeProfile.id, entry.id); setModels(listAtlasVisionModels(activeProfile.id)); if (model === entry.id) setModel("search-only"); }} aria-label={"Remove " + entry.model}><Trash2 className="size-3.5" /></Button></div>)}</div>}
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between"><label className="text-xs font-semibold">Search engines</label><span className="text-[11px] text-muted-foreground">{selectedEngines.length} selected</span></div>
              <div className="max-h-56 space-y-1 overflow-y-auto rounded-md border border-border p-2">
                {engines.map(engine => <label key={engine.id} className="flex cursor-pointer items-center gap-2 py-1 text-xs"><input type="checkbox" checked={selectedEngines.includes(engine.id)} onChange={() => toggleEngine(engine.id)} /><span className="flex-1">{engine.name}</span><span className="text-muted-foreground">{engine.kind ?? "web"}</span></label>)}
              </div>
              <p className="text-[11px] text-muted-foreground">External engines are opened as direct search links. Only configured video API providers return results inside OmniVid.</p>
            </div>
          </section>}

          {error && <p role="alert" className="w-full rounded-lg border border-destructive/30 p-3 text-sm text-destructive">{error}</p>}

          {query.trim().length > 1 && !showSettings && <section className="w-full">
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold"><Globe2 className="size-4" />Search the wider web</div>
            <div className="flex flex-wrap gap-2">{searchLinks.map(engine => <a key={engine.id} href={engine.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1.5 text-xs hover:bg-accent">{engine.name}<ExternalLink className="size-3" /></a>)}</div>
            <p className="mt-2 text-[11px] text-muted-foreground">{selectedEngines.length} selected search engines · open a search link to inspect their live web results.</p>
          </section>}

          {response && <section className="w-full space-y-4">
            {response.synthesis && <article className="rounded-xl border border-primary/30 bg-card p-4"><h3 className="mb-2 text-sm font-semibold">Atlas AI synthesis</h3><p className="whitespace-pre-wrap text-sm leading-relaxed">{response.synthesis}</p><p className="mt-2 text-[10px] text-muted-foreground">Generated by your selected vision-capable model. Verify important claims against linked sources.</p></article>}
            <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="flex items-center gap-2 text-base font-semibold"><Video className="size-4" />Video results</h3><Badge variant="secondary">{response.items?.length ?? 0} results</Badge></div>
            {response.sources?.length ? <div className="flex flex-wrap gap-1.5">{response.sources.map(source => <Badge key={source.platformId} variant="outline">{source.name}: {source.state} ({source.count})</Badge>)}</div> : null}
            {response.items?.length ? <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{response.items.map(item => <article key={item.id} className="overflow-hidden rounded-xl border border-border bg-card">
              <a href={item.url} target="_blank" rel="noreferrer" className="block aspect-video bg-muted">{item.thumbnail ? <img src={item.thumbnail} alt="" className="size-full object-cover" /> : <div className="flex size-full items-center justify-center"><Video className="size-8 text-muted-foreground" /></div>}</a>
              <div className="space-y-1 p-3"><a href={item.url} target="_blank" rel="noreferrer" className="line-clamp-2 text-sm font-semibold hover:underline">{item.title}</a><p className="text-xs text-muted-foreground">{item.creator} · {item.platformId}</p><p className="line-clamp-3 text-xs text-muted-foreground">{item.description}</p></div>
            </article>)}</div> : <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">No videos were returned by the currently configured video API providers. Try the external search links above or enable more providers in Manage → AI.</p>}
            <p className="text-xs text-muted-foreground">Atlas presents search results for inspection. It does not certify claims, endorse a source, or present generated opinions as facts.</p>
          </section>}
        </div>
      </main>
    </div>
  );
}

const COUNTRY_OPTIONS = [
  { code: "IN", name: "India" }, { code: "US", name: "United States" }, { code: "GB", name: "United Kingdom" },
  { code: "CA", name: "Canada" }, { code: "AU", name: "Australia" }, { code: "DE", name: "Germany" },
  { code: "FR", name: "France" }, { code: "JP", name: "Japan" }, { code: "KR", name: "South Korea" },
  { code: "CN", name: "China" }, { code: "BR", name: "Brazil" }, { code: "RU", name: "Russia" },
];
