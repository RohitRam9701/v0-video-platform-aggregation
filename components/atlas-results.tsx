"use client";

import { useEffect, useMemo, useState } from "react";
import { Video } from "lucide-react";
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

export function AtlasResults({ videos, articles, query, onAnalyse, analysing }: {
  videos: AtlasVideoResult[];
  articles: AtlasWebResult[];
  query: string;
  onAnalyse?: (rows: AtlasRow[]) => void;
  analysing: boolean;
}) {
  const [kind, setKind] = useState<"all" | "video" | "web">("video");
  const [site, setSite] = useState("");
  const [text, setText] = useState("");
  const [sort, setSort] = useState<AtlasSort>("best");
  const [limit, setLimit] = useState(PAGE_SIZE);

  const rows = useMemo(() => toRows(videos, articles), [videos, articles]);
  const shown = useMemo(() => selectRows(rows, { kind, site, text, sort, query }), [rows, kind, site, text, sort, query]);
  const sites = useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of rows) counts.set(rowSite(row), (counts.get(rowSite(row)) ?? 0) + 1);
    return [...counts].sort((a, b) => b[1] - a[1]);
  }, [rows]);
  useEffect(() => setLimit(PAGE_SIZE), [kind, site, text, sort, rows]);
  // A new search always opens on videos with no leftover filters.
  useEffect(() => { setKind("video"); setSite(""); setText(""); }, [rows]);

  return <div className="space-y-2">
    <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 rounded-xl border border-border bg-background p-2">
      {(["video", "web", "all"] as const).map(value => <Button key={value} size="sm" variant={kind === value ? "default" : "ghost"} onClick={() => setKind(value)}>{value === "all" ? "All" : value === "video" ? "Videos" : "Web"} ({value === "all" ? rows.length : rows.filter(row => row.kind === value).length})</Button>)}
      <input value={text} onChange={event => setText(event.target.value)} placeholder="Filter these results" aria-label="Filter results" className={field + " min-w-40 flex-1"} />
      <select value={site} onChange={event => setSite(event.target.value)} aria-label="Site" className={field}><option value="">All sites</option>{sites.map(([name, count]) => <option key={name} value={name}>{name} ({count})</option>)}</select>
      <select value={sort} onChange={event => setSort(event.target.value as AtlasSort)} aria-label="Sort" className={field}><option value="best">Best match</option><option value="agreement">Found by most sources</option><option value="newest">Newest</option><option value="views">Most viewed</option></select>
      <Button size="sm" variant="ghost" onClick={() => void navigator.clipboard.writeText(shown.map(row => row.url).join("\n"))}>Copy links</Button>
      <Button size="sm" variant="ghost" onClick={() => download("atlas-results.csv", "\ufeff" + toCsv(shown), "text/csv")}>CSV</Button>
      <Button size="sm" variant="ghost" onClick={() => download("atlas-results.json", JSON.stringify(shown, null, 2), "application/json")}>JSON</Button>
      {onAnalyse && <Button size="sm" disabled={analysing || !shown.length} onClick={() => onAnalyse(shown.slice(0, limit))}>{analysing ? "Analysing…" : `AI: analyse ${Math.min(limit, shown.length)} shown`}</Button>}
    </div>

    <p className="text-xs text-muted-foreground" aria-live="polite">Showing {Math.min(limit, shown.length)} of {shown.length} matching · {rows.length} unique links retrieved</p>

    {shown.slice(0, limit).map((row, index) => <article key={row.kind + row.url} className="flex gap-3 rounded-lg border border-border p-2">
      {row.kind === "video" && <a href={row.url} target="_blank" rel="noreferrer" className="flex aspect-video w-32 shrink-0 items-center justify-center self-start overflow-hidden rounded-md bg-muted">{row.thumbnail ? <img src={row.thumbnail} alt="" loading="lazy" className="size-full object-cover" /> : <Video className="size-5 text-muted-foreground" />}</a>}
      <div className="min-w-0 flex-1">
        <a href={row.url} target="_blank" rel="noreferrer" className="line-clamp-2 text-sm font-semibold hover:underline">{index + 1}. {row.title}</a>
        <p className="truncate text-[11px] text-muted-foreground">{rowSite(row)}{row.publishedAt ? ` · ${row.publishedAt}` : ""}{row.kind === "video" && row.views != null ? ` · ${row.views.toLocaleString()} views` : ""}</p>
        <p className="line-clamp-2 text-xs text-muted-foreground">{row.snippet}</p>
        <div className="mt-1 flex flex-wrap gap-1">{row.discoveredBy.map(name => <Badge key={name} variant="outline" className="text-[10px]">{name}</Badge>)}</div>
      </div>
    </article>)}

    {kind === "video" && !videos.length && <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No videos found in the sources that answered. Some sources may have been blocked or failed; check provider status. Web links, if any, are under the Web tab.</p>}
    {shown.length > limit && <Button variant="outline" className="w-full" onClick={() => setLimit(value => value + PAGE_SIZE)}>Show {Math.min(PAGE_SIZE, shown.length - limit)} more</Button>}
  </div>;
}
