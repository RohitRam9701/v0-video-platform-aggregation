"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Compass,
  Crosshair,
  Plus,
  RefreshCw,
  Satellite,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AGENT_NAME } from "@/lib/discovery-agent";
import type {
  DiscoverOptions,
  DiscoveryResult,
  DiscoverySummary,
} from "@/lib/discovery-agent";

interface DiscoveryAgentPanelProps {
  country: string;
  setCountry: (code: string) => void;
}

const CATEGORY_OPTIONS = [
  { id: "all", label: "All categories" },
  { id: "long-form", label: "Long-form" },
  { id: "short-form", label: "Short-form" },
  { id: "live", label: "Live" },
  { id: "video-platforms", label: "Adult: video platforms" },
  { id: "creator-platforms", label: "Adult: creator platforms" },
  { id: "live-cams", label: "Adult: live cams" },
  { id: "fetish-bdsm", label: "Adult: fetish & BDSM" },
  { id: "erotic-media", label: "Adult: erotic media" },
  { id: "content-themes", label: "Adult: content themes" },
  { id: "sex-education-health", label: "Adult: sex education" },
];

export function DiscoveryAgentPanel({ country, setCountry }: DiscoveryAgentPanelProps) {
  const [mode, setMode] = useState<"normal" | "adult">("normal");
  const [category, setCategory] = useState("all");
  const [results, setResults] = useState<DiscoveryResult[] | null>(null);
  const [summary, setSummary] = useState<DiscoverySummary | null>(null);
  const [ran, setRan] = useState(false);
  const [discovered, setDiscovered] = useState(0);

  const run = () => {
    const opts: DiscoverOptions = { mode, category, countryCode: country };
    // Dynamic import keeps the discovery logic decoupled and lazy-loaded.
    import("@/lib/discovery-agent").then((mod) => {
      const { results, summary } = mod.discoverWebsites(opts);
      setResults(results);
      setSummary(summary);
      setRan(true);
      setDiscovered(mod.listDiscoveredSites().length);
    });
  };

  const onAdd = (result: DiscoveryResult) => {
    import("@/lib/discovery-agent").then((mod) => {
      mod.addDiscoveredSite(result);
      setDiscovered(mod.listDiscoveredSites().length);
      setResults((prev) =>
        prev?.map((r) => (r.id === result.id ? { ...r, alreadyAdded: true } : r)) ?? prev,
      );
    });
  };

  const onRemove = (id: string) => {
    import("@/lib/discovery-agent").then((mod) => {
      mod.removeDiscoveredSite(id);
      setDiscovered(mod.listDiscoveredSites().length);
    });
  };

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex items-center gap-3 border-b border-border px-4 py-3">
        <span
          className="flex size-10 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400"
          aria-hidden="true"
        >
          <Satellite className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
            {AGENT_NAME} Discovery Agent
            <Badge variant="secondary" className="text-[10px]">
              Active
            </Badge>
          </h2>
          <p className="truncate text-xs text-muted-foreground">
            Searches all country & continent search engines for new video platforms
          </p>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-auto">
        <div className="p-4 lg:p-6">
          {/* Controls */}
          <div className="space-y-4">
            <div className="rounded-xl border border-border bg-muted/30 p-4">
              <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <Crosshair className="size-3.5" />
                Search configuration
              </div>

              <div className="space-y-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
                    Country
                  </label>
                  <select
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
                  >
                    {COUNTRY_OPTIONS.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
                    Mode
                  </label>
                  <Tabs
                    value={mode}
                    onValueChange={(v) => setMode(v as "normal" | "adult")}
                  >
                    <TabsList className="grid w-full grid-cols-2">
                      <TabsTrigger value="normal">Normal Mode</TabsTrigger>
                      <TabsTrigger value="adult">Adult Mode</TabsTrigger>
                    </TabsList>
                  </Tabs>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
                  >
                    {CATEGORY_OPTIONS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <Button type="button" onClick={run} className="w-full gap-2">
                  <RefreshCw className="size-4" />
                  Run {AGENT_NAME} search
                </Button>
              </div>
            </div>

            {/* Engine info */}
            <EngineInfo summary={summary} country={country} ran={ran} />

            {/* My discovered */}
            <div className="rounded-xl border border-border p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <Compass className="size-4 text-indigo-400" />
                  My discovered sites
                </h3>
                <Badge variant="outline" className="text-xs">
                  {discovered} added
                </Badge>
              </div>
              <DiscoveredList onRemove={onRemove} />
            </div>

            {/* Results */}
            {results && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    <Satellite className="size-4 text-indigo-400" />
                    Discovery results
                    <Badge variant="secondary" className="text-xs">
                      {results.length} found
                    </Badge>
                  </h3>
                </div>
                {results.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                    No new platforms found for this country, continent and category.
                    Try a different country or category.
                  </div>
                ) : (
                  <div className="grid gap-3">
                    {results.map((r) => (
                      <ResultCard
                        key={r.id}
                        result={r}
                        onAdd={() => onAdd(r)}
                        onRemove={() => onRemove(r.id)}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Local stand-in note */}
            <p className="flex items-start gap-2 rounded-lg bg-muted/40 p-3 text-xs text-muted-foreground">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
              {AGENT_NAME} is a client-side stand-in (like the rule-based AI
              customization): it runs a personalised, country-code-driven search
              over a built-in catalog of video platforms — the way a real
              cross-engine, cross-country search would. It uses no external
              services or API keys; results persist locally.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function EngineInfo({
  summary,
  country,
  ran,
}: {
  summary: DiscoverySummary | null;
  country: string;
  ran: boolean;
}) {
  const engines = summary?.enginesUsed ?? [];
  return (
    <div className="rounded-xl border border-border p-4">
      <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        <Satellite className="size-3.5" />
        Search engines used
      </div>
      {!ran ? (
        <p className="text-xs text-muted-foreground">
          Run a search to see which country- and continent-specific engines
          {AGENT_NAME} searches through for the selected country.
        </p>
      ) : (
        <>
          <div className="mb-3 text-xs text-muted-foreground">
            {summary?.country} ({summary?.countryCode}) · {summary?.continent} ·{" "}
            {engines.length} search engines selected
          </div>
          <div className="flex flex-wrap gap-1.5">
            {engines.map((e) => (
              <Badge key={e} variant="secondary" className="text-[11px] font-normal">
                {e}
              </Badge>
            ))}
          </div>
        </>
      )}
      {!ran && (
        <div className="mt-2 flex flex-wrap gap-1.5 opacity-60">
          {["Google", "Bing", "Baidu", "Yandex", "Naver", "DuckDuckGo", "Brave"].map(
            (e) => (
              <Badge key={e} variant="secondary" className="text-[11px] font-normal">
                {e}
              </Badge>
            ),
          )}
        </div>
      )}
    </div>
  );
}

function ResultCard({
  result,
  onAdd,
  onRemove,
}: {
  result: DiscoveryResult;
  onAdd: () => void;
  onRemove: () => void;
}) {
  return (
    <div className="rounded-xl border border-border p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-sm font-semibold text-foreground">{result.name}</h4>
            <Badge variant={result.mode === "adult" ? "destructive" : "default"} className="text-[10px]">
              {result.mode === "adult" ? "Adult" : "Normal"}
            </Badge>
            <Badge variant="outline" className="text-[10px]">
              {result.category}
            </Badge>
            <Badge variant="outline" className="text-[10px]">
              {result.continent}
            </Badge>
          </div>
          <a
            href={result.url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 block truncate text-xs text-muted-foreground hover:text-foreground"
          >
            {result.url}
          </a>
          <p className="mt-1 text-xs text-muted-foreground">{result.description}</p>
          <div className="mt-2 flex flex-wrap gap-1">
            <span className="text-[10px] text-muted-foreground">
              {result.country} · matched by:
            </span>
            {result.engines.slice(0, 4).map((e) => (
              <span key={e} className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                {e}
              </span>
            ))}
            {result.engines.length > 4 && (
              <span className="text-[10px] text-muted-foreground">
                +{result.engines.length - 4} more
              </span>
            )}
          </div>
        </div>
        <div className="shrink-0">
          {result.alreadyAdded ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="gap-1 text-destructive"
              onClick={onRemove}
            >
              <Trash2 className="size-3.5" />
              Remove
            </Button>
          ) : (
            <Button type="button" variant="outline" size="sm" className="gap-1" onClick={onAdd}>
              <Plus className="size-3.5" />
              Add
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function DiscoveredList({ onRemove }: { onRemove: (id: string) => void }) {
  const [items, setItems] = useState<
    { id: string; name: string; mode: string; country: string }[]
  >([]);

  const load = () => {
    import("@/lib/discovery-agent").then((mod) => {
      setItems(
        mod.listDiscoveredSites().map((s) => ({
          id: s.id,
          name: s.name,
          mode: s.mode,
          country: s.country,
        })),
      );
    });
  };

  // Load on mount.
  useEffect(() => {
    load();
  }, []);

  if (items.length === 0) {
    return (
      <p className="text-xs text-muted-foreground">
        No discovered sites yet. Run a search and add platforms to your list.
      </p>
    );
  }

  return (
    <div className="space-y-1.5">
      {items.map((s) => (
        <div
          key={s.id}
          className="flex items-center justify-between rounded-lg bg-muted/40 px-3 py-2"
        >
          <div className="min-w-0">
            <div className="truncate text-xs font-medium text-foreground">{s.name}</div>
            <div className="text-[10px] text-muted-foreground">
              {s.mode} · {s.country}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onRemove(s.id)}
            className="text-muted-foreground transition-colors hover:text-destructive"
            aria-label={`Remove ${s.name}`}
          >
            <X className="size-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}

/* ----------------------------- country options ------------------------------- */

const COUNTRY_OPTIONS = [
  { code: "US", name: "United States (global)" },
  { code: "IN", name: "India" },
  { code: "CN", name: "China" },
  { code: "JP", name: "Japan" },
  { code: "KR", name: "South Korea" },
  { code: "GB", name: "United Kingdom" },
  { code: "DE", name: "Germany" },
  { code: "FR", name: "France" },
  { code: "RU", name: "Russia" },
  { code: "BR", name: "Brazil" },
  { code: "CA", name: "Canada" },
  { code: "MX", name: "Mexico" },
  { code: "AU", name: "Australia" },
  { code: "NZ", name: "New Zealand" },
  { code: "ZA", name: "South Africa" },
  { code: "ID", name: "Indonesia" },
  { code: "MY", name: "Malaysia" },
  { code: "NL", name: "Netherlands" },
  { code: "IT", name: "Italy" },
  { code: "ES", name: "Spain" },
];

