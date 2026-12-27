"use client";

import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { AtlasVideoResult, AtlasWebResult } from "@/lib/atlas-evidence";
import { VideoCard } from "@/components/video-card";
import { VideoPlayer } from "@/components/video-player";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import type { MediaItem } from "@/lib/aggregator/types";
import { platforms } from "@/lib/platforms";
import { deriveEmbedUrl, directVideoMime, resolvePlatformBadge } from "@/lib/media";
import { rowSite, selectRows, toCsv, toRows, type AtlasRow, type AtlasSort } from "@/lib/atlas-results";

const PAGE_SIZE = 50;
const field = "h-8 rounded-md border border-input bg-background px-2 text-xs";

const ATLAS_PLATFORM_HOST_ALIASES: Record<string, string> = {
  "youtu.be": "youtube",
  "m.youtube.com": "youtube",
  "youtube-nocookie.com": "youtube",
  "redd.it": "reddit-video",
  "reddit.com": "reddit-video",
  "old.reddit.com": "reddit-video",
  "twitter.com": "x-video",
  "x.com": "x-video",
  "fb.watch": "facebook-page-videos",
  "instagram.com": "instagram-reels",
  "tiktok.com": "tiktok",
  "twitch.tv": "twitch",
  "bigo.tv": "bigo-live",
  "archive.org": "internet-archive",
};

function cleanAtlasHost(host: string): string {
  return host.startsWith("www.") ? host.slice(4) : host;
}

function atlasPlatformId(url: string): string {
  let host = "";
  try { host = cleanAtlasHost(new URL(url).hostname.toLowerCase()); } catch { return "atlas-external"; }
  const alias = ATLAS_PLATFORM_HOST_ALIASES[host];
  if (alias) return alias;
  if (host.endsWith(".peertube.host") || host.endsWith(".tube")) return "peertube";

  const match = platforms
    .map(platform => {
      try { return { id: platform.id, host: cleanAtlasHost(new URL(platform.url).hostname.toLowerCase()) }; }
      catch { return null; }
    })
    .filter((entry): entry is { id: string; host: string } => Boolean(entry))
    .filter(entry => host === entry.host || host.endsWith("." + entry.host))
    .sort((a, b) => b.host.length - a.host.length)[0];
  return match?.id ?? "atlas-external";
}

function toAtlasMediaItem(row: AtlasRow): MediaItem {
  const platformId = atlasPlatformId(row.url);
  const item: MediaItem = {
    id: row.id || row.url,
    platformId,
    title: row.title,
    creator: row.creator ?? "",
    url: row.url,
    thumbnail: row.thumbnail,
    description: row.snippet,
    durationSeconds: row.durationSeconds,
    views: row.views,
    likes: row.likes,
    publishedAt: row.publishedAt,
    isLive: false,
    kind: row.durationSeconds !== undefined && row.durationSeconds <= 60 ? "short" : "long",
    directMime: directVideoMime(row.url),
  };
  if (platformId !== "atlas-external") {
    const embedUrl = deriveEmbedUrl(item);
    if (embedUrl) item.embedUrl = embedUrl;
    if (platformId === "twitch") {
      const channel = new URL(row.url).pathname.split("/").filter(Boolean)[0];
      if (channel && !["videos", "directory", "downloads"].includes(channel)) item.twitchChannel = channel;
    }
  }
  return item;
}


function download(name: string, content: string, type: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([content], { type }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export function AtlasResults({ videos, articles, query, sources, disabledEngines, disabledVideoProviders, canToggleSources, onToggleSource, onToggleAllSources, researchPanel }: {
  videos: AtlasVideoResult[];
  articles: AtlasWebResult[];
  query: string;
  sources: Array<{ id?: string; platformId?: string; name: string; state: string; count: number; durationMs?: number; message?: string }>;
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
  const [selectedVideo, setSelectedVideo] = useState<MediaItem | null>(null);
  const { openInMainframe } = useOmnvid();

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

  const videoCount = rows.filter(row => row.kind === "video" && row.discoveredVia?.includes("video-provider")).length;
  const webCount = rows.filter(row => row.kind === "video" && row.discoveredVia?.includes("search-engine")).length;
  const visibleRows = shown.slice(0, limit);
  const mediaItems = useMemo(() => visibleRows.map(toAtlasMediaItem), [visibleRows]);
  const openVideo = (item: MediaItem) => {
    if (resolvePlatformBadge(item.platformId)) setSelectedVideo(item);
    else openInMainframe(item.url, item.title);
  };
  const visibleSources = sources.filter(source => kind === "all" || (kind === "video" ? Boolean(source.platformId) : !source.platformId));
  return <div className="space-y-2">
    <div className="sticky top-0 z-40 flex w-full flex-wrap items-center gap-1.5 self-start rounded-lg border border-border/80 bg-background/95 p-1.5 shadow-md backdrop-blur">
      {(["video", "web", "all"] as const).map(value => <Button key={value} size="sm" variant={kind === value ? "default" : "ghost"} className="h-7 px-2.5 text-[11px]" onClick={() => setKind(value)}>{value === "all" ? "All" : value === "video" ? "Video Providers" : "Web"} ({value === "all" ? rows.length : value === "video" ? videoCount : webCount})</Button>)}

      <input value={text} onChange={event => setText(event.target.value)} placeholder="Filter these results" aria-label="Filter results" className={field + " h-7 min-w-32 flex-1 text-[11px]"} />
      <select value={sourceFilter} onChange={event => setSourceFilter(event.target.value)} aria-label="Discovery source" className={field + " h-7 text-[11px]"}><option value="all">All sources ({sources.filter(source => source.count > 0).length})</option>{[...new Set(rows.flatMap(row => row.discoveredBy))].sort().map(name => <option key={name} value={name}>{name}</option>)}</select>
      <select value={site} onChange={event => setSite(event.target.value)} aria-label="Hosted website" className={field}><option value="">All sites</option>{sites.map(([name, count]) => <option key={name} value={name}>{name} ({count})</option>)}</select>
      <select value={sort} onChange={event => setSort(event.target.value as AtlasSort)} aria-label="Sort" className={field}><option value="best">Best match</option><option value="agreement">Found by most sources</option><option value="newest">Newest</option><option value="views">Most viewed</option></select>
      <Button size="sm" variant="ghost" onClick={() => void navigator.clipboard.writeText(shown.map(row => row.url).join("\n"))}>Copy links</Button>
      <Button size="sm" variant="ghost" onClick={() => download("atlas-results.csv", "\ufeff" + toCsv(shown), "text/csv")}>CSV</Button>
      <Button size="sm" variant="ghost" onClick={() => download("atlas-results.json", JSON.stringify(shown, null, 2), "application/json")}>JSON</Button>
    </div>

    <details className="group rounded-lg border border-border/80 bg-card/70 px-3 py-2">
      <summary className="flex cursor-pointer list-none items-center gap-2 text-xs font-medium text-foreground [&::-webkit-details-marker]:hidden">
        <SlidersHorizontal className="size-3.5 text-muted-foreground" />
        <span>Manage providers</span>
        <span className="text-[10px] font-normal text-muted-foreground">{visibleSources.length} available · changes apply to the next search</span>
        <ChevronDown className="ml-auto size-3.5 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2">
        <p className="text-[10px] text-muted-foreground">Choose which video providers or search engines Atlas uses.</p>
        <div className="flex gap-1"><Button size="sm" variant="ghost" className="h-7 px-2 text-[10px]" disabled={!canToggleSources || !visibleSources.length} onClick={() => onToggleAllSources(visibleSources, true)}>All on</Button><Button size="sm" variant="ghost" className="h-7 px-2 text-[10px]" disabled={!canToggleSources || !visibleSources.length} onClick={() => onToggleAllSources(visibleSources, false)}>All off</Button></div>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">{visibleSources.map((source,index) => {
        const rawId=source.id ?? source.name; const id=source.platformId ?? (rawId.startsWith("brave-api-") ? "brave" : rawId==="searxng-configured" ? "searxng" : rawId);
        const enabled=source.platformId ? !disabledVideoProviders.includes(id) : !disabledEngines.includes(id);
        return <button key={id+index} type="button" title={source.name + " · " + source.state + (source.message ? " · " + source.message : "")} disabled={!canToggleSources} onClick={() => onToggleSource(source,!enabled)} aria-pressed={enabled} className={"rounded-full border px-2.5 py-1 text-[10px] transition-colors disabled:cursor-not-allowed disabled:opacity-60 "+(enabled?"border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300":"border-border bg-muted/30 text-muted-foreground")}><span className={"mr-1 inline-block size-1.5 rounded-full "+(enabled?"bg-emerald-500":"bg-muted-foreground")} />{source.name}<span className="ml-1 opacity-65">· {source.count}</span></button>;
      })}{!visibleSources.length && <p className="text-[10px] text-muted-foreground">No provider status is available for this category.</p>}</div>
    </details>
    <div className="grid min-w-0 gap-3 xl:grid-cols-[minmax(0,2.15fr)_minmax(250px,0.72fr)]">
      <div className="min-w-0 space-y-3">
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {shown.length.toLocaleString()} video{shown.length === 1 ? "" : "s"} · showing {Math.min(limit, shown.length).toLocaleString()}
        </p>
        <ul className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleRows.map((row, index) => <li key={row.id || row.url} className="min-w-0">
            <VideoCard item={mediaItems[index]} onPlay={openVideo} />
          </li>)}
        </ul>
        <VideoPlayer item={selectedVideo} onOpenChange={open => !open && setSelectedVideo(null)} />
        {!shown.length && <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">{kind === "web" ? "No videos were discovered through the enabled web search engines. Written pages remain available in Research & cross-verification." : "No videos match this view. Written sources are retained for research and cross-verification, not listed as main results."}</p>}
        {shown.length > limit && <Button variant="outline" className="w-full" onClick={() => setLimit(value => value + PAGE_SIZE)}>Show {Math.min(PAGE_SIZE, shown.length - limit)} more</Button>}
      </div>
      {researchPanel}
    </div>
  </div>;
}
