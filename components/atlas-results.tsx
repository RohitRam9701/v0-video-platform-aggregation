"use client";

import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Video, FileText, ChevronDown, MoreVertical } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { AtlasVideoResult, AtlasWebResult } from "@/lib/atlas-evidence";
import { rowSite, selectRows, toCsv, toRows, type AtlasRow, type AtlasSort } from "@/lib/atlas-results";

const PAGE_SIZE = 50;
const field = "h-8 rounded-md border border-input bg-background px-2 text-xs";

function download(name: string, content: string, type: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([content], { type }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export function AtlasResults({ videos, articles, query, onAnalyse, analysing, sources, disabledEngines, disabledVideoProviders, canToggleSources, onToggleSource, onToggleAllSources, searchDurationMs, enginesAttempted, researchPanel }: {
  videos: AtlasVideoResult[];
  articles: AtlasWebResult[];
  query: string;
  onAnalyse?: (rows: AtlasRow[]) => void;
  analysing: boolean;
  sources: Array<{ id?: string; platformId?: string; name: string; state: string; count: number; durationMs?: number; message?: string }>;
  searchDurationMs?: number;
  enginesAttempted?: number;
  disabledEngines: string[];
  disabledVideoProviders: string[];
  canToggleSources: boolean;
  onToggleSource: (source: { id?: string; platformId?: string; name: string; state: string; count: number; durationMs?: number }, enabled: boolean) => void;
  onToggleAllSources: (sources: Array<{ id?: string; platformId?: string; name: string; state: string; count: number; durationMs?: number }>, enabled: boolean) => void;
  researchPanel?: ReactNode;
}) {
  const [kind, setKind] = useState<"all" | "video" | "web">("video");
  const [site, setSite] = useState("");
  const [text, setText] = useState("");
  const [sort, setSort] = useState<AtlasSort>("best");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [sourceFilter, setSourceFilter] = useState("all");
  const [sourceStatusOpen, setSourceStatusOpen] = useState(false);

  const rows = useMemo(() => toRows(videos, articles), [videos, articles]);
  const shown = useMemo(() => selectRows(rows, { kind, site, text, sort, query }).filter(row => sourceFilter === "all" || row.discoveredBy.includes(sourceFilter)), [rows, kind, site, text, sort, query, sourceFilter]);
  const sites = useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of rows) counts.set(rowSite(row), (counts.get(rowSite(row)) ?? 0) + 1);
    return [...counts].sort((a, b) => b[1] - a[1]);
  }, [rows]);
  useEffect(() => setLimit(PAGE_SIZE), [kind, site, text, sort, rows]);
  // A new search always opens on videos with no leftover filters.
  useEffect(() => { setKind("video"); setSite(""); setText(""); setSourceFilter("all"); }, [rows]);

  const visibleSources = sources.filter(source => kind === "all" || (kind === "video" ? Boolean(source.platformId) : !source.platformId));
  const videoCount = rows.filter(row => row.kind === "video").length;
  const webCount = rows.filter(row => row.kind === "web").length;
  const sourcesWithResults = sources.filter(source => source.count > 0).length;
  const sourceSummary = `${sourcesWithResults} of ${sources.length} sources returned results${searchDurationMs == null ? "" : ` · ${(searchDurationMs / 1000).toFixed(1)}s`}`;
  return <div className="space-y-2">
    <section className="overflow-hidden rounded-xl border border-border bg-card/60">
      <button type="button" onClick={() => setSourceStatusOpen(value => !value)} aria-expanded={sourceStatusOpen} className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors hover:bg-muted/30">
        <span className="flex min-w-0 items-center gap-2"><ChevronDown className={"size-3.5 shrink-0 text-primary transition-transform " + (sourceStatusOpen ? "rotate-180" : "")} /><span className="truncate font-medium">{sourceSummary}</span></span>
        <span className="shrink-0 text-[10px] text-muted-foreground">Source status</span>
      </button>
      {sourceStatusOpen && <div className="flex flex-wrap gap-1.5 border-t border-border bg-background/50 px-3 py-2.5">
        {sources.map((source,index) => <span key={(source.id ?? source.name)+index} title={source.message ?? source.state} className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/30 px-2 py-1 text-[11px]">
          <span className={"size-1.5 rounded-full " + (source.state === "returned" ? "bg-emerald-400" : source.state === "empty" ? "bg-sky-400" : source.state === "blocked" || source.state === "error" ? "bg-amber-400" : "bg-muted-foreground")} />
          <span className="font-medium">{source.name}</span><span className="text-muted-foreground">{source.state} · {source.count}</span>
        </span>)}
        {!sources.length && <p className="text-xs text-muted-foreground">No source status was reported for this search.</p>}
      </div>}
    </section>
    <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 rounded-xl border border-border bg-background p-2">
      {(["video", "web", "all"] as const).map(value => <Button key={value} size="sm" variant={kind === value ? "default" : "ghost"} onClick={() => setKind(value)}>{value === "all" ? "All" : value === "video" ? "Videos" : "Web"} ({value === "all" ? rows.length : rows.filter(row => row.kind === value).length})</Button>)}
      <input value={text} onChange={event => setText(event.target.value)} placeholder="Filter these results" aria-label="Filter results" className={field + " min-w-40 flex-1"} />
      <select value={sourceFilter} onChange={event => setSourceFilter(event.target.value)} aria-label="Discovery source" className={field}><option value="all">All sources ({sources.filter(source => source.count > 0).length})</option>{[...new Set(rows.flatMap(row => row.discoveredBy))].sort().map(name => <option key={name} value={name}>{name}</option>)}</select>
      <select value={site} onChange={event => setSite(event.target.value)} aria-label="Hosted website" className={field}><option value="">All sites</option>{sites.map(([name, count]) => <option key={name} value={name}>{name} ({count})</option>)}</select>
      <select value={sort} onChange={event => setSort(event.target.value as AtlasSort)} aria-label="Sort" className={field}><option value="best">Best match</option><option value="agreement">Found by most sources</option><option value="newest">Newest</option><option value="views">Most viewed</option></select>
      <Button size="sm" variant="ghost" onClick={() => void navigator.clipboard.writeText(shown.map(row => row.url).join("\n"))}>Copy links</Button>
      <Button size="sm" variant="ghost" onClick={() => download("atlas-results.csv", "\ufeff" + toCsv(shown), "text/csv")}>CSV</Button>
      <Button size="sm" variant="ghost" onClick={() => download("atlas-results.json", JSON.stringify(shown, null, 2), "application/json")}>JSON</Button>
      {onAnalyse && <Button size="sm" disabled={analysing || !shown.length} onClick={() => onAnalyse(shown.slice(0, limit))}>{analysing ? "Analysing…" : `AI: analyse ${Math.min(limit, shown.length)} shown`}</Button>}
    </div>

    <section className="rounded-xl border border-border bg-card/60 p-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div><h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{kind === "video" ? "Video providers" : kind === "web" ? "Search engines" : "Sources"} · Click to toggle</h3><p className="text-[10px] text-muted-foreground">Active providers are highlighted. Changes apply to your next search.</p></div>
        <div className="flex gap-1.5"><Button size="sm" variant="ghost" disabled={!canToggleSources || !visibleSources.length} onClick={() => onToggleAllSources(visibleSources, true)}>All on</Button><Button size="sm" variant="ghost" disabled={!canToggleSources || !visibleSources.length} onClick={() => onToggleAllSources(visibleSources, false)}>All off</Button></div>
      </div>
      <div className="flex flex-wrap gap-1.5">{visibleSources.map((source,index) => {
        const rawId=source.id ?? source.name; const id=source.platformId ?? (rawId.startsWith("brave-api-") ? "brave" : rawId==="searxng-configured" ? "searxng" : rawId);
        const enabled=source.platformId ? !disabledVideoProviders.includes(id) : !disabledEngines.includes(id);
        return <button key={id+index} type="button" title={source.name + " · " + source.state + (source.message ? " · " + source.message : "")} disabled={!canToggleSources} onClick={() => onToggleSource(source,!enabled)} aria-pressed={enabled} className={"rounded-full border px-3 py-1.5 text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-60 "+(enabled?"border-emerald-500/40 bg-emerald-500/15 text-emerald-300":"border-border bg-muted/30 text-muted-foreground")}><span className={"mr-1.5 inline-block size-1.5 rounded-full "+(enabled?"bg-emerald-400":"bg-muted-foreground")} /><span className="mr-1 rounded px-1 text-[9px] font-bold opacity-70">{source.platformId ? "VID" : "WEB"}</span>{source.name} <span className="opacity-70">({source.count})</span></button>;
      })}{!visibleSources.length && <p className="text-xs text-muted-foreground">No provider status is available for this result category.</p>}</div>
    </section>
    <div className="grid min-w-0 gap-3 xl:grid-cols-[minmax(0,1.65fr)_minmax(280px,0.85fr)]">
      <div className="min-w-0 space-y-2">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{[["Video results",String(videoCount)],["Web results",String(webCount)],["Search engines attempted",String(enginesAttempted ?? 0)],["Search duration",searchDurationMs == null ? "Not reported" : (searchDurationMs/1000).toFixed(1)+"s"]].map(([label,value])=><div key={label} className="rounded-lg border border-border bg-card px-3 py-2"><span className="block text-[10px] text-muted-foreground">{label}</span><strong className="text-sm">{value}</strong></div>)}</div>
        <p className="text-xs text-muted-foreground" aria-live="polite">Showing {Math.min(limit, shown.length)} of {shown.length} matching · {rows.length} unique links retrieved</p>
        <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
          {shown.slice(0, limit).map((row, index) => <article key={row.kind + row.url} className="group flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-card p-3 transition-colors hover:border-primary/40 hover:bg-muted/20">
            <div className="flex min-w-0 items-center justify-between gap-2 text-[11px] text-muted-foreground">
              <div className="flex min-w-0 items-center gap-1.5 truncate"><span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-muted text-[9px] font-bold uppercase">{rowSite(row).charAt(0)}</span><span className="shrink-0 font-medium text-foreground">{rowSite(row)}</span><span className="truncate">› {row.kind === "video" ? "video" : "web"}</span></div>
              <span className="shrink-0 text-[10px]">{row.kind === "video" ? "VIDEO" : "WEB"}</span>
            </div>
            <a href={row.url} target="_blank" rel="noreferrer" className="line-clamp-2 text-sm font-semibold leading-snug text-foreground hover:text-primary hover:underline">{row.title}</a>
            <div className="flex min-w-0 items-start gap-3">
              {row.kind === "video" ? <a href={row.url} target="_blank" rel="noreferrer" aria-label={"Open video: " + row.title} className="relative flex aspect-video w-32 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted sm:w-36">{row.thumbnail ? <img src={row.thumbnail} alt="" loading="lazy" className="size-full object-cover" /> : <Video className="size-5 text-muted-foreground" />}<span className="absolute inset-0 flex items-center justify-center"><span className="flex size-8 items-center justify-center rounded-full border border-white/25 bg-black/65 text-white"><Video className="size-3.5" /></span></span>{row.durationSeconds != null && <span className="absolute bottom-1 left-1 rounded bg-black/80 px-1 py-0.5 text-[9px] text-white">{Math.floor(row.durationSeconds/60)}:{String(row.durationSeconds%60).padStart(2,"0")}</span>}</a> : <a href={row.url} target="_blank" rel="noreferrer" aria-label={"Open article: " + row.title} className="flex aspect-video w-32 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/60 text-muted-foreground sm:w-36"><FileText className="size-5" /><span className="ml-1 text-[9px] font-semibold uppercase">Article</span></a>}
              <div className="flex min-w-0 flex-1 flex-col justify-between gap-2 self-stretch">
                <p className="line-clamp-3 text-xs leading-relaxed text-muted-foreground">{row.snippet}</p>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-muted-foreground">
                  {row.kind === "video" && row.creator && <span className="truncate">{row.creator}</span>}
                  {row.publishedAt && <span>{row.publishedAt}</span>}
                  {row.kind === "video" && row.views != null && <span>{row.views.toLocaleString()} views</span>}
                  {row.score != null && <span className="ml-auto text-primary">{Math.round(row.score * 100)}% match</span>}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1 border-t border-border/70 pt-2">{row.discoveredBy.map(name => <Badge key={name} variant="outline" className="text-[10px]">{name}</Badge>)}</div>
          </article>)}
        </div>
        {kind === "video" && !videos.length && <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No videos found in the sources that answered. Some sources may have been blocked or failed; check provider status. Web links, if any, are under the Web tab.</p>}
        {shown.length > limit && <Button variant="outline" className="w-full" onClick={() => setLimit(value => value + PAGE_SIZE)}>Show {Math.min(PAGE_SIZE, shown.length - limit)} more</Button>}
      </div>
      {researchPanel}
    </div>
  </div>;
}
