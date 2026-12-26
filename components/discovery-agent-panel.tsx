"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp, ArrowDown, FilePlus2, Loader2, SlidersHorizontal, Sparkles, X, Plus, Trash2, KeyRound, Eye, Search, CheckCheck, XCircle, GripHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import { getProfileApiConfig, setProfileProviderDisabled, setProfileProvidersDisabled } from "@/lib/profile-store";
import { SEARCH_ENGINES } from "@/lib/discovery-agent";
import { PROVIDERS } from "@/lib/aggregator/providers";
import { deleteAtlasVisionModel, listAtlasVisionModels, saveAtlasVisionModel, type AtlasVisionModel } from "@/lib/atlas-models";
import { SourceStatus } from "@/components/atlas-source-status";
import { AtlasResults } from "@/components/atlas-results";
import type { AtlasRow } from "@/lib/atlas-results";

interface DiscoveryAgentPanelProps {
  unrestricted?: boolean;
  country: string;
  setCountry: (code: string) => void;
}

type SearchResponse = { videos?: Array<{ id: string; title: string; url: string; snippet: string; thumbnail?: string; creator?: string; platform: string; views?: number; likes?: number; durationSeconds?: number; publishedAt?: string; discoveredBy: string[] }>; articles?: Array<{ id: string; title: string; url: string; snippet: string; domain: string; publishedAt?: string; resultType: "article" | "website"; discoveredBy: string[]; originalSource: string }>; sources?: Array<{ platformId?: string; id?: string; name: string; state: string; count: number; durationMs?: number; message?: string }>; synthesis?: string; orchestration?: { provider: string; model: string; batchesProcessed: number; evidenceRecords: number; elapsedMs: number; rateLimitWaitMs: number; retries: number }; searchDurationMs?: number; coverage?: { directoryEnginesAttempted: number; directoryEnginesReturnedResults: number; directoryEnginesBlocked: number; directoryEnginesUnparsed: number; directoryEnginesEmpty: number; directoryEnginesErrors: number } };

export function DiscoveryAgentPanel({ country, setCountry, unrestricted = false }: DiscoveryAgentPanelProps) {
  const [query, setQuery] = useState("");
  const [notes, setNotes] = useState("");
  const [dockPosition, setDockPosition] = useState<"top" | "bottom">("top");
  const [queryHeight, setQueryHeight] = useState(116);
  const [notesHeight, setNotesHeight] = useState(84);
  const resizeStart = useRef<{ y: number; query: number; notes: number } | null>(null);
  const [disabledProviders, setDisabledProviders] = useState<string[]>([]);
  const [providerFilter, setProviderFilter] = useState("");
  const [providerGroup, setProviderGroup] = useState<"all" | "search" | "video">("all");
  const [fileName, setFileName] = useState("");
  const [fileContext, setFileContext] = useState("");
  const [model, setModel] = useState("search-only");
  const [models, setModels] = useState<AtlasVisionModel[]>([]);
  const [providerName, setProviderName] = useState("");
  const [baseUrl, setBaseUrl] = useState("https://api.openai.com/v1");
  const [modelId, setModelId] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [visionConfirmed, setVisionConfirmed] = useState(false);
  const [contextWindow, setContextWindow] = useState("");
  const [maxOutputTokens, setMaxOutputTokens] = useState("");
  const [maxInputTokensPerMinute, setMaxInputTokensPerMinute] = useState("");
  const [requestsPerMinute, setRequestsPerMinute] = useState("");
  const [testingModel, setTestingModel] = useState(false);
  const [modelMessage, setModelMessage] = useState("");
  const [imageData, setImageData] = useState("");
  const [braveKey, setBraveKey] = useState("");
  const [searxUrl, setSearxUrl] = useState("");
  const { activeProfile } = useOmnvid();
  const [showSettings, setShowSettings] = useState(false);
  const [loading, setLoading] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [error, setError] = useState("");
  const [response, setResponse] = useState<SearchResponse | null>(null);
  const [analysing, setAnalysing] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const applicableEngineCount = SEARCH_ENGINES.length;
  useEffect(() => {
    if (!loading) { setElapsedSeconds(0); return; }
    const startedAt = Date.now();
    const timer = window.setInterval(() => setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000)), 250);
    const searchProviders = SEARCH_ENGINES.map(engine => ({ id: engine.id, name: engine.name, group: "search" as const, detail: engine.kind ?? "search" }));
  const videoProviders = PROVIDERS.map(provider => ({ id: provider.id, name: provider.name, group: "video" as const, detail: "video platform" }));
  const allProviders = [
    ...searchProviders,
    ...videoProviders.filter(provider => !searchProviders.some(engine => engine.id === provider.id)),
    { id: "searxng", name: "Configured SearXNG", group: "search" as const, detail: "custom metasearch" },
  ];
  const filteredProviders = allProviders.filter(provider =>
    (providerGroup === "all" || provider.group === providerGroup) &&
    (provider.name + " " + provider.id).toLowerCase().includes(providerFilter.toLowerCase())
  );
  const toggleProvider = (id: string, enabled: boolean) => {
    setProfileProviderDisabled(activeProfile.id, id, !enabled);
    setDisabledProviders(current => enabled ? current.filter(value => value !== id) : [...new Set([...current, id])]);
  };
  const setProviderGroupEnabled = (enabled: boolean) => {
    const ids = allProviders.map(provider => provider.id);
    setProfileProvidersDisabled(activeProfile.id, ids, !enabled);
    setDisabledProviders(current => enabled ? current.filter(id => !ids.includes(id)) : [...new Set([...current, ...ids])]);
  };

  const queryPanel = (
    <section className="order-1 w-full overflow-hidden rounded-xl border border-border bg-card shadow-sm">
      <div className="border-b border-border/70 px-3 py-2" style={{ minHeight: queryHeight }}>
        <div className="mb-1 flex items-center justify-between gap-2">
          <label htmlFor="atlas-query" className="text-[10px] font-semibold uppercase tracking-wider text-primary">Section 1 · Primary query</label>
          <span className="text-[10px] text-muted-foreground">Main search intent</span>
        </div>
        <textarea id="atlas-query" value={query} onChange={event => setQuery(event.target.value)} onKeyDown={event => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void run(); } }} placeholder="What do you want Atlas to find? Example: independent video tests of solid-state batteries..." className="min-h-12 h-[calc(100%-20px)] w-full resize-none bg-transparent text-sm leading-relaxed outline-none placeholder:text-muted-foreground" />
      </div>
      <div
        role="separator"
        aria-orientation="horizontal"
        aria-label="Drag to resize query and notes"
        onPointerDown={event => { resizeStart.current = { y: event.clientY, query: queryHeight, notes: notesHeight }; event.currentTarget.setPointerCapture(event.pointerId); }}
        onPointerMove={event => { if (!resizeStart.current) return; const delta = event.clientY - resizeStart.current.y; setQueryHeight(Math.max(72, Math.min(260, resizeStart.current.query + delta))); setNotesHeight(Math.max(56, Math.min(220, resizeStart.current.notes - delta))); }}
        onPointerUp={() => { resizeStart.current = null; }}
        onPointerCancel={() => { resizeStart.current = null; }}
        className="flex h-5 touch-none cursor-row-resize items-center justify-between border-y border-border bg-muted/30 px-3 text-[10px] text-muted-foreground"
      >
        <span>Drag to resize sections</span><GripHorizontal className="size-4" />
        <button type="button" className="font-medium text-primary hover:underline" onClick={() => { setQuery(notes); setNotes(query); }}>Swap</button>
      </div>
      <div className="bg-muted/10 px-3 py-2" style={{ minHeight: notesHeight }}>
        <div className="mb-1 flex items-center justify-between gap-2">
          <label htmlFor="atlas-notes" className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Section 2 · Manual notes & constraints</label>
          <span className="text-[10px] text-muted-foreground">Follow-up / exclusions</span>
        </div>
        <textarea id="atlas-notes" value={notes} onChange={event => setNotes(event.target.value)} placeholder="Add required sources, date ranges, exclusions, comparison criteria or follow-up context..." className="min-h-10 h-[calc(100%-20px)] w-full resize-none bg-transparent text-xs leading-relaxed outline-none placeholder:text-muted-foreground" />
      </div>
      {fileName && <div className="flex items-center gap-2 border-t border-border px-3 py-2 text-xs"><FilePlus2 className="size-4" /><span className="min-w-0 flex-1 truncate">{fileName}</span><button type="button" onClick={() => { setFileName(""); setFileContext(""); setImageData(""); if (fileRef.current) fileRef.current.value = ""; }} aria-label="Remove attachment"><X className="size-4" /></button></div>}
      <div className="flex flex-wrap items-center gap-2 border-t border-border px-3 py-2">
        <input ref={fileRef} type="file" className="hidden" accept="image/*,.txt,.md,.csv,.json,.html,.xml,text/*,application/pdf" onChange={event => void attachFile(event.target.files?.[0])} />
        <Button variant="ghost" size="sm" onClick={() => fileRef.current?.click()}><FilePlus2 className="mr-1.5 size-4" />Attach file</Button>
        <Button variant="ghost" size="sm" onClick={() => setShowSettings(value => !value)}><SlidersHorizontal className="mr-1.5 size-4" />Sources & models</Button>
        <span className="flex-1" />
        <Button size="sm" onClick={() => void run()} disabled={loading || (query.trim().length < 2 && !imageData)}>{loading ? <Loader2 className="mr-1.5 size-4 animate-spin" /> : <ArrowUp className="mr-1.5 size-4" />}{loading ? `Searching · ${elapsedSeconds}s` : "Search with Atlas"}</Button>
      </div>
      {loading && <p className="px-3 pb-2 text-xs text-muted-foreground" aria-live="polite">Searching enabled providers. The source report will distinguish results, empty responses, blocked requests and failures.</p>}
    </section>
  );

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <header className="sticky top-0 z-30 flex h-12 shrink-0 items-center justify-between gap-2 border-b border-border bg-background/95 px-2.5 backdrop-blur">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><Sparkles className="size-4" /></div>
          <div className="min-w-0 leading-tight"><h1 className="truncate text-sm font-semibold">Atlas Discovery Agent</h1><p className="hidden truncate text-[10px] text-muted-foreground sm:block">Video-first discovery · Evidence-based cross-verification</p></div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <Button variant="outline" size="sm" className="h-8 px-2.5 text-[11px]" onClick={() => setDockPosition(value => value === "top" ? "bottom" : "top")} title="Move the search dock above or below results">
            {dockPosition === "top" ? <ArrowDown className="mr-1 size-3.5" /> : <ArrowUp className="mr-1 size-3.5" />}Dock: {dockPosition === "top" ? "Top" : "Bottom"}
          </Button>
          <Badge variant="outline" className="hidden sm:inline-flex">Research workspace</Badge>
        </div>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto">
        <div className="flex w-full flex-col gap-2 px-2 py-2 sm:px-3">
          <section className="order-0 py-1 text-center">
            <h2 className="text-base font-semibold tracking-tight sm:text-lg">What do you want to watch and understand?</h2>
            <p className="mx-auto mt-0.5 max-w-3xl text-[11px] text-muted-foreground">Search video providers and web engines together. Atlas reports what was actually queried and what each source returned.</p>
          </section>

          {dockPosition === "top" ? queryPanel : null}

          {showSettings && <section className="order-2 w-full rounded-xl border border-border bg-card p-3">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div><h3 className="text-sm font-semibold">Sources, providers & AI models</h3><p className="text-[11px] text-muted-foreground">Switch individual search engines and video providers on or off. Settings are saved to this profile.</p></div>
              <Button variant="ghost" size="sm" onClick={() => setShowSettings(false)}><X className="mr-1 size-3.5" />Close</Button>
            </div>
            <div className="mb-3 grid gap-3 md:grid-cols-2">
              <div className="space-y-1.5"><label className="text-xs font-semibold">Research region</label><div className="flex items-center gap-2"><select value={country} onChange={event => setCountry(event.target.value)} className="h-9 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-sm">{COUNTRY_OPTIONS.map(option => <option key={option.code} value={option.code}>{option.name} ({option.code})</option>)}</select><Badge variant="secondary">{country}</Badge></div></div>
              <div className="space-y-1.5"><label className="text-xs font-semibold">AI analysis model</label><select value={model} onChange={event => setModel(event.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"><option value="search-only">Search only (no AI synthesis)</option>{models.map(entry => <option key={entry.id} value={entry.id}>{entry.provider} · {entry.model} (Vision)</option>)}</select><p className="text-[10px] text-muted-foreground">AI analyses retrieved evidence. It does not perform web retrieval.</p></div>
            </div>
            <div className="mb-3 rounded-lg border border-border p-2.5">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><div><h4 className="text-xs font-semibold">Provider controls</h4><p className="text-[10px] text-muted-foreground">{allProviders.length - disabledProviders.filter(id => allProviders.some(provider => provider.id === id)).length} of {allProviders.length} enabled · toggles affect the next search</p></div><div className="flex gap-1"><Button size="sm" variant="outline" className="h-7 px-2 text-[10px]" onClick={() => setProviderGroupEnabled(true)}><CheckCheck className="mr-1 size-3" />All on</Button><Button size="sm" variant="outline" className="h-7 px-2 text-[10px]" onClick={() => setProviderGroupEnabled(false)}><XCircle className="mr-1 size-3" />All off</Button></div></div>
              <div className="mb-2 flex flex-wrap gap-1.5"><Button size="sm" variant={providerGroup === "all" ? "default" : "ghost"} className="h-7 px-2 text-[10px]" onClick={() => setProviderGroup("all")}>All ({allProviders.length})</Button><Button size="sm" variant={providerGroup === "search" ? "default" : "ghost"} className="h-7 px-2 text-[10px]" onClick={() => setProviderGroup("search")}>Search engines ({allProviders.filter(p => p.group === "search").length})</Button><Button size="sm" variant={providerGroup === "video" ? "default" : "ghost"} className="h-7 px-2 text-[10px]" onClick={() => setProviderGroup("video")}>Video providers ({allProviders.filter(p => p.group === "video").length})</Button><input value={providerFilter} onChange={event => setProviderFilter(event.target.value)} placeholder="Find a provider..." className="h-7 min-w-32 flex-1 rounded-md border border-input bg-background px-2 text-[11px]" /></div>
              <div className="grid max-h-64 gap-1 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
                {filteredProviders.map(provider => { const enabled = !disabledProviders.includes(provider.id); return <label key={provider.id} className="flex cursor-pointer items-center gap-2 rounded-md border border-border/70 px-2 py-1.5 text-xs hover:bg-muted/50"><input type="checkbox" checked={enabled} onChange={event => toggleProvider(provider.id, event.target.checked)} className="size-3.5 accent-primary" /><span className="min-w-0 flex-1 truncate">{provider.name}</span><span className="text-[9px] text-muted-foreground">{provider.detail}</span></label>; })}
              </div>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <div className="space-y-2 rounded-lg border border-border p-2.5 md:col-span-2">
                <div className="flex items-center justify-between gap-2"><label className="text-xs font-semibold"><KeyRound className="mr-1 inline size-3.5" />Add a vision-capable AI model</label><Badge variant="outline">OpenAI-compatible</Badge></div>
                <div className="grid gap-2 md:grid-cols-2">
                  <input value={providerName} onChange={e => setProviderName(e.target.value)} placeholder="Provider name" className="h-9 rounded-md border border-input bg-background px-3 text-sm" />
                  <input value={modelId} onChange={e => setModelId(e.target.value)} placeholder="Exact vision model ID" className="h-9 rounded-md border border-input bg-background px-3 text-sm" />
                  <input value={baseUrl} onChange={e => setBaseUrl(e.target.value)} placeholder="API base URL" className="h-9 rounded-md border border-input bg-background px-3 text-sm md:col-span-2" />
                  <input type="password" value={apiKey} onChange={e => setApiKey(e.target.value)} placeholder="API key" className="h-9 rounded-md border border-input bg-background px-3 text-sm md:col-span-2" />
                  <input type="number" min="2048" value={contextWindow} onChange={e => setContextWindow(e.target.value)} placeholder="Context window (optional)" className="h-9 rounded-md border border-input bg-background px-3 text-sm" />
                  <input type="number" min="256" value={maxOutputTokens} onChange={e => setMaxOutputTokens(e.target.value)} placeholder="Maximum output tokens" className="h-9 rounded-md border border-input bg-background px-3 text-sm" />
                  <input type="number" min="1" value={maxInputTokensPerMinute} onChange={e => setMaxInputTokensPerMinute(e.target.value)} placeholder="Input tokens/minute" className="h-9 rounded-md border border-input bg-background px-3 text-sm" />
                  <input type="number" min="1" value={requestsPerMinute} onChange={e => setRequestsPerMinute(e.target.value)} placeholder="Requests/minute" className="h-9 rounded-md border border-input bg-background px-3 text-sm" />
                </div>
                <label className="flex items-start gap-2 text-[11px]"><input type="checkbox" checked={visionConfirmed} onChange={e => setVisionConfirmed(e.target.checked)} className="mt-0.5 size-4" /><span>I confirm this model supports image inputs. Atlas verifies it with a test image before saving.</span></label>
                <div className="flex flex-wrap items-center gap-2"><Button size="sm" disabled={testingModel || !providerName.trim() || !modelId.trim() || !baseUrl.trim() || !apiKey.trim() || !visionConfirmed} onClick={async () => {
                  setTestingModel(true); setModelMessage("");
                  try {
                    const testResponse = await fetch("/api/atlas-model", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ baseUrl, model: modelId, apiKey, test: true }) });
                    const result = await testResponse.json();
                    if (!testResponse.ok) throw new Error(result.error ?? "Vision test failed.");
                    const entry: AtlasVisionModel = { id: crypto.randomUUID(), provider: providerName.trim(), model: modelId.trim(), baseUrl: baseUrl.trim(), apiKey: apiKey.trim(), visionCapable: true, contextWindow: Number(contextWindow) || undefined, maxOutputTokens: Number(maxOutputTokens) || undefined, maxInputTokensPerMinute: Number(maxInputTokensPerMinute) || undefined, requestsPerMinute: Number(requestsPerMinute) || undefined };
                    saveAtlasVisionModel(activeProfile.id, entry); setModels(listAtlasVisionModels(activeProfile.id)); setModel(entry.id);
                    setProviderName(""); setModelId(""); setApiKey(""); setVisionConfirmed(false); setContextWindow(""); setMaxOutputTokens(""); setMaxInputTokensPerMinute(""); setRequestsPerMinute(""); setModelMessage("Vision test passed. Model saved.");
                  } catch (cause) { setModelMessage(cause instanceof Error ? cause.message : "Vision test failed."); } finally { setTestingModel(false); }
                }}>{testingModel ? <Loader2 className="mr-1 size-3.5 animate-spin" /> : <Plus className="mr-1 size-3.5" />}Test & add model</Button>{modelMessage && <span className="text-xs text-muted-foreground">{modelMessage}</span>}</div>
                {models.map(entry => <div key={entry.id} className="flex items-center gap-2 rounded-md border border-border px-2 py-1.5 text-xs"><Eye className="size-3.5 text-primary" /><span className="min-w-0 flex-1 truncate">{entry.provider} · {entry.model}</span><Badge variant="secondary">Vision verified</Badge><Button variant="ghost" size="icon" className="size-7 text-destructive" onClick={() => { deleteAtlasVisionModel(activeProfile.id, entry.id); setModels(listAtlasVisionModels(activeProfile.id)); if (model === entry.id) setModel("search-only"); }} aria-label={"Remove " + entry.model}><Trash2 className="size-3.5" /></Button></div>)}
              </div>
              <div className="space-y-2 rounded-lg border border-border p-2.5 md:col-span-2">
                <label className="text-xs font-semibold">Live web API credentials</label>
                <input type="password" value={braveKey} onChange={event => { const value = event.target.value; setBraveKey(value); localStorage.setItem("omnvid.atlas.search.v1." + activeProfile.id, JSON.stringify({ braveKey: value, searxUrl })); }} placeholder="Brave Search API key (web + video)" className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm" />
                <input value={searxUrl} onChange={event => { const value = event.target.value; setSearxUrl(value); localStorage.setItem("omnvid.atlas.search.v1." + activeProfile.id, JSON.stringify({ braveKey, searxUrl: value })); }} placeholder="SearXNG HTTPS instance URL (optional)" className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm" />
                <p className="text-[10px] text-muted-foreground">Live API adapters: configured Brave Search and SearXNG, plus supported OmniVid video APIs. Other directory engines may be blocked or unparseable; their status is shown honestly.</p>
              </div>
            </div>
          </section>}

          {error && <p role="alert" className="order-3 rounded-lg border border-destructive/30 p-3 text-sm text-destructive">{error}</p>}

          {response && <section className="order-3 grid w-full items-start gap-2 lg:grid-cols-12">
            <div className="min-w-0 lg:col-span-7">
              <SourceStatus sources={response.sources ?? []} durationMs={response.searchDurationMs} />
              <div className="mt-2"><AtlasResults videos={response.videos ?? []} articles={response.articles ?? []} query={query} analysing={analysing} onAnalyse={model !== "search-only" ? rows => void analyse(rows) : undefined} /></div>
            </div>
            <aside className="min-w-0 rounded-xl border border-border bg-card p-3 lg:sticky lg:top-14 lg:col-span-5">
              <div className="mb-3 flex items-center justify-between gap-2 border-b border-border pb-2"><div><h3 className="text-xs font-semibold uppercase tracking-wider">Research & cross-verification</h3><p className="text-[10px] text-muted-foreground">Built only from this search's returned evidence</p></div><Badge variant="outline">{response.sources?.filter(source => source.count > 0).length ?? 0} sources with results</Badge></div>
              {response.synthesis ? <div className="space-y-2"><Badge variant="secondary">AI evidence assessment</Badge><p className="whitespace-pre-wrap text-xs leading-relaxed">{response.synthesis}</p>{response.orchestration && <p className="border-t border-border pt-2 text-[10px] text-muted-foreground">Model: {response.orchestration.provider} / {response.orchestration.model} · {response.orchestration.evidenceRecords} evidence records · {response.orchestration.batchesProcessed} batches · {response.orchestration.retries} retries</p>}<p className="text-[10px] text-muted-foreground">AI analysis of search-result metadata and snippets, not full-page verification.</p></div> : <div className="space-y-2 text-xs text-muted-foreground"><p>No AI cross-verification has been generated for this search yet.</p><p>Choose a vision-capable model and use “AI: analyse” in the results toolbar. Atlas will distinguish supported findings, conflicting claims and unresolved gaps.</p></div>}
              <div className="mt-3 border-t border-border pt-3"><h4 className="mb-2 text-[11px] font-semibold">Coverage summary</h4><dl className="grid grid-cols-2 gap-2 text-[11px]"><div className="rounded-md bg-muted/40 p-2"><dt className="text-muted-foreground">Search engines attempted</dt><dd className="font-semibold tabular-nums">{response.coverage?.directoryEnginesAttempted ?? 0}</dd></div><div className="rounded-md bg-muted/40 p-2"><dt className="text-muted-foreground">Returned results</dt><dd className="font-semibold tabular-nums">{response.coverage?.directoryEnginesReturnedResults ?? 0}</dd></div><div className="rounded-md bg-muted/40 p-2"><dt className="text-muted-foreground">Blocked</dt><dd className="font-semibold tabular-nums">{response.coverage?.directoryEnginesBlocked ?? 0}</dd></div><div className="rounded-md bg-muted/40 p-2"><dt className="text-muted-foreground">Unparsed / failed</dt><dd className="font-semibold tabular-nums">{(response.coverage?.directoryEnginesUnparsed ?? 0) + (response.coverage?.directoryEnginesErrors ?? 0)}</dd></div></dl></div>
          </aside>
          </section>}

          {dockPosition === "bottom" ? <div className="order-4">{queryPanel}</div> : null}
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
