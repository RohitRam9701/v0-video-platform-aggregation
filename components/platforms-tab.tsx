"use client";

/**
 * Platforms tab — the single hub for regions, platforms and API sources.
 *
 * This merges what used to live in the left sidebar (country selection,
 * continents, platform details) and the separate API sources view into one
 * section, so there is no duplication across pages. For the selected country
 * it lists every video platform and shows, for each:
 *   - whether it needs an API or opens on its own site,
 *   - whether it opens in-app or in a new website,
 *   - whether it asks for an API key (and whether that key is set).
 * Clicking a platform opens its in-app feed (API platforms) or its site
 * (link platforms) inline — no separate platform-detail page.
 */

import { useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Globe,
  KeyRound,
  Search,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { PlatformBrowser } from "@/components/platform-browser";
import { ProfileApiKeysDialog } from "@/components/omnvid/profile-api-keys-dialog";
import { PlatformMark } from "@/components/platform-mark";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import { useProviderStatus } from "@/hooks/use-feed";
import {
  CONTINENTS,
  COUNTRIES,
  GLOBAL_CODE,
  countriesInContinent,
  getCountry,
  type ContinentId,
} from "@/lib/countries";
import {
  ACCESS_LABEL,
  countryPlatformCount,
  platformsForScope,
  type PlatformAccessKind,
  type ScopePlatform,
} from "@/lib/country-platforms";
import {
  categories,
  getAllPlatforms,
  readableColor,
  regions,
  type Platform,
  type PlatformCategory,
  type PlatformRegion,
} from "@/lib/platforms";
import { getProfileApiConfig, canManageApiKeys } from "@/lib/profile-store";
import { cn } from "@/lib/utils";

/** Client-safe provider metadata (id + requiredEnv), fetched via the API. */
type ProviderMeta = { requiredEnv: readonly string[] };

const ROW_BASE = "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors";
const ROW_IDLE = "text-sidebar-foreground hover:bg-sidebar-accent";
const ROW_ACTIVE = "bg-sidebar-primary/10 font-medium text-sidebar-primary";

function keyStatus(requiredEnv: readonly string[], keys: Record<string, string>) {
  if (requiredEnv.length === 0) return { label: "No key needed", tone: "muted" as const };
  const allSet = requiredEnv.every((v) => Boolean(keys[v]));
  return { label: allSet ? "Key set" : "Needs key", tone: allSet ? "ok" as const : "warn" as const };
}

function accessBadge(access: PlatformAccessKind) {
  if (access === "api") return { label: "API feed", tone: "primary" as const };
  if (access === "site") return { label: "Opens on site", tone: "muted" as const };
  return { label: "Search", tone: "muted" as const };
}

function opensLabel(access: PlatformAccessKind) {
  if (access === "api") return { label: "In-app", tone: "primary" as const };
  return { label: "New tab", tone: "muted" as const };
}

export function PlatformsTab({
  country,
  setCountry,
  platform,
  onSelectPlatform,
}: {
  country: string;
  setCountry: (code: string) => void;
  platform: Platform | null;
  onSelectPlatform: (platform: Platform | null) => void;
}) {
  const { activeProfile } = useOmnvid();
  const [apiKeysOpen, setApiKeysOpen] = useState(false);

  // Provider metadata (id + requiredEnv) fetched client-safe via the API, so
  // we never import the server-only PROVIDERS list into the client bundle.
  const providerStatus = useProviderStatus();
  const providerMap = useMemo(() => {
    const map = new Map<string, ProviderMeta>();
    for (const p of providerStatus.data?.providers ?? []) {
      map.set(p.id, { requiredEnv: p.requiredEnv });
    }
    return map;
  }, [providerStatus.data]);

  // Profile API-key config drives the per-platform key status badges.
  const apiConfig = useMemo(() => {
    try {
      return getProfileApiConfig(activeProfile.id);
    } catch {
      return { keys: {} as Record<string, string>, enabledProviders: [] as string[] };
    }
  }, [activeProfile.id, apiKeysOpen]);

  if (platform) {
    return (
      <div className="flex h-full flex-col">
        <PlatformBrowser platform={platform} onSelectPlatform={onSelectPlatform} country={country} />
        <ProfileApiKeysDialog
          profile={activeProfile}
          open={apiKeysOpen}
          onOpenChange={setApiKeysOpen}
          onChange={() => {}}
        />
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center gap-3 border-b border-border px-4 py-3">
        <Globe className="size-4 text-primary" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold text-foreground">Platforms</h2>
          <p className="truncate text-xs text-muted-foreground">
            Regions, platforms and API sources — all in one place.
          </p>
        </div>
        {canManageApiKeys(activeProfile) && (
          <Button size="sm" onClick={() => setApiKeysOpen(true)}>
            <KeyRound className="size-4" />
            Manage API Keys
          </Button>
        )}
      </header>

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <RegionSelector
          country={country}
          setCountry={setCountry}
        />

        <div className="min-w-0 flex-1 overflow-auto p-4">
          <PlatformDirectory
            country={country}
            apiConfig={apiConfig.keys}
            providerMap={providerMap}
            onSelect={onSelectPlatform}
          />
        </div>
      </div>

      <ProfileApiKeysDialog
        profile={activeProfile}
        open={apiKeysOpen}
        onOpenChange={setApiKeysOpen}
        onChange={() => {}}
      />
    </div>
  );
}

/* ------------------------------ region selector ------------------------------ */

function RegionSelector({
  country,
  setCountry,
}: {
  country: string;
  setCountry: (code: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [openContinents, setOpenContinents] = useState<Set<ContinentId>>(() => {
    const initial = getCountry(country).continent;
    return new Set(initial ? [initial] : []);
  });

  const needle = query.trim().toLowerCase();
  const scope = getCountry(country);
  const scopePlatforms = platformsForScope(scope.code);

  const groups = CONTINENTS.map((continent) => ({
    continent,
    total: countriesInContinent(continent.id).length,
    countries: countriesInContinent(continent.id).filter((c) =>
      c.name.toLowerCase().includes(needle),
    ),
  })).filter((group) => !needle || group.countries.length > 0);

  const toggleContinent = (id: ContinentId) => {
    setOpenContinents((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <aside
      aria-label="Regions"
      className="flex w-64 shrink-0 flex-col border-r border-border bg-card/30 lg:w-72"
    >
      <div className="px-3 pt-3 pb-2">
        <div className="relative">
          <Search className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            aria-label="Search countries"
            placeholder="Search countries…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="h-8 pl-8 text-sm"
          />
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="px-2 pb-4">
          <button
            type="button"
            aria-pressed={scope.code === GLOBAL_CODE}
            onClick={() => setCountry(GLOBAL_CODE)}
            className={cn(ROW_BASE, "mb-1", scope.code === GLOBAL_CODE ? ROW_ACTIVE : ROW_IDLE)}
          >
            <Globe className="size-4 shrink-0" aria-hidden="true" />
            <span>Global</span>
            <span className="ml-auto text-[10px] text-muted-foreground">Worldwide</span>
          </button>

          <section className="my-3 rounded-lg border border-border bg-card/50">
            <div className="flex items-center gap-2 px-3 pt-2.5 pb-1.5">
              <h3 className="text-xs font-semibold text-foreground">
                {scope.code === GLOBAL_CODE ? "Global platforms" : `Platforms in ${scope.name}`}
              </h3>
              <Badge variant="secondary" className="ml-auto font-mono text-[10px]">
                {scopePlatforms.length}
              </Badge>
            </div>
            {scopePlatforms.length === 0 ? (
              <p className="px-3 pb-3 text-xs leading-relaxed text-muted-foreground">
                No platforms are listed for {scope.name} yet.
              </p>
            ) : (
              <ul className="max-h-56 space-y-px overflow-y-auto px-1.5 pb-2">
                {scopePlatforms.map((entry) => (
                  <li key={entry.name}>
                    <button
                      type="button"
                      onClick={() => setCountry(scope.code)}
                      className={cn(ROW_BASE, ROW_IDLE)}
                    >
                      <PlatformMark entry={entry} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{entry.name}</span>
                        <span className="block text-[10px] text-muted-foreground">
                          {ACCESS_LABEL[entry.access]}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <nav aria-label="Continents and countries">
            <p className="px-2 pt-1 pb-1.5 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
              Continents
            </p>
            {groups.map(({ continent, total, countries }) => {
              const expanded = needle ? true : openContinents.has(continent.id);
              return (
                <div key={continent.id} className="mb-0.5">
                  <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() => toggleContinent(continent.id)}
                    className={cn(ROW_BASE, ROW_IDLE, "font-medium")}
                  >
                    {expanded ? (
                      <ChevronDown className="size-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <ChevronRight className="size-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span>{continent.name}</span>
                    <span className="ml-auto text-[10px] text-muted-foreground">{total}</span>
                  </button>
                  {expanded &&
                    (total === 0 ? (
                      <p className="ml-6 px-2 py-1 text-xs text-muted-foreground">No sovereign countries</p>
                    ) : (
                      <ul className="ml-4 max-h-[280px] space-y-px overflow-y-auto border-l border-border pl-2">
                        {countries.map((c) => {
                          const active = c.code === country;
                          const count = countryPlatformCount(c.code);
                          return (
                            <li key={c.code}>
                              <button
                                type="button"
                                aria-current={active ? "true" : undefined}
                                onClick={() => setCountry(c.code)}
                                className={cn(ROW_BASE, "py-1", active ? ROW_ACTIVE : ROW_IDLE)}
                              >
                                <span className="truncate">{c.name}</span>
                                {count > 0 && (
                                  <span className="ml-auto shrink-0 text-[10px] text-muted-foreground">{count}</span>
                                )}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    ))}
                </div>
              );
            })}
            {groups.length === 0 && (
              <p className="px-2 py-4 text-xs text-muted-foreground">No countries match {`"${query}"`}.</p>
            )}
          </nav>
        </div>
      </ScrollArea>
    </aside>
  );
}

/* ------------------------------ platform directory ------------------------------ */

function PlatformDirectory({
  country,
  apiConfig,
  providerMap,
  onSelect,
}: {
  country: string;
  apiConfig: Record<string, string>;
  providerMap: Map<string, ProviderMeta>;
  onSelect: (platform: Platform) => void;
}) {
  const [category, setCategory] = useState<PlatformCategory>("all");
  const [region, setRegion] = useState<PlatformRegion | "all">("all");
  const [onlyApi, setOnlyApi] = useState(false);

  const scope = getCountry(country);
  const scopeEntries = platformsForScope(scope.code);
  const scopeNames = new Set(scopeEntries.map((e) => e.name));

  // Combine the country's scope entries with the full catalogue, de-duplicated
  // by platform id, so every platform is listed with its access + key info.
  const all = useMemo(() => {
    const map = new Map<string, { platform: Platform; scopeEntry?: ScopePlatform }>();
    for (const p of getAllPlatforms()) {
      map.set(p.id, { platform: p });
    }
    // Country scope entries that aren't in the catalogue still appear.
    for (const entry of scopeEntries) {
      if (!entry.platform) {
        const existing = [...map.values()].find((v) => v.platform.name === entry.name);
        if (!existing) {
          map.set(`scope-${entry.name}`, { platform: makeScopePlatform(entry), scopeEntry: entry });
        }
      }
    }
    return [...map.values()];
  }, [scopeEntries]);

  const visible = all.filter((entry) => {
    const p = entry.platform;
    if (category !== "all" && !p.category.includes(category)) return false;
    if (region !== "all" && p.region !== region) return false;
    if (onlyApi && p.access !== "api") return false;
    return true;
  });

  const apiCount = visible.filter((v) => v.platform.access === "api").length;
  const needsKeyCount = visible.filter((v) => {
    const provider = providerMap.get(v.platform.id);
    return v.platform.access === "api" && provider && provider.requiredEnv.length > 0;
  }).length;

  return (
    <div className="flex flex-col gap-4">
      {/* Filters */}
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {categories.map((option) => (
            <Button
              key={option.value}
              type="button"
              size="sm"
              variant={category === option.value ? "default" : "outline"}
              className="h-7 text-xs"
              aria-pressed={category === option.value}
              onClick={() => setCategory(option.value)}
            >
              {option.label}
            </Button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant={region === "all" ? "secondary" : "ghost"}
            className="h-7 text-xs"
            aria-pressed={region === "all"}
            onClick={() => setRegion("all")}
          >
            All regions
          </Button>
          {regions.map((option) => (
            <Button
              key={option.value}
              type="button"
              size="sm"
              variant={region === option.value ? "secondary" : "ghost"}
              className="h-7 text-xs"
              aria-pressed={region === option.value}
              onClick={() => setRegion(option.value)}
            >
              {option.label}
            </Button>
          ))}
          <Button
            type="button"
            size="sm"
            variant={onlyApi ? "secondary" : "ghost"}
            className="h-7 text-xs"
            aria-pressed={onlyApi}
            onClick={() => setOnlyApi((v) => !v)}
          >
            API only
          </Button>
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        {visible.length} platforms · {apiCount} with API feeds · {needsKeyCount} ask for an API key
        {scopeNames.size > 0 ? ` · scope: ${scope.name}` : ""}
      </p>

      {visible.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border p-10 text-center">
          <Globe className="size-6 text-muted-foreground" aria-hidden="true" />
          <p className="text-sm font-medium text-foreground">No platforms match this filter</p>
          <p className="text-xs text-muted-foreground">
            Try a different country, category, region or turn off “API only”.
          </p>
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((entry) => (
            <PlatformCard
              key={entry.platform.id}
              platform={entry.platform}
              provider={providerMap.get(entry.platform.id)}
              apiConfig={apiConfig}
              onSelect={onSelect}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function makeScopePlatform(entry: ScopePlatform): Platform {
  return {
    id: `scope-${entry.name}`,
    name: entry.name,
    url: entry.url,
    icon: entry.name.slice(0, 2).toUpperCase(),
    color: "#64748b",
    country: getCountry(GLOBAL_CODE).name,
    region: "global",
    category: ["long-form"],
    description: entry.access === "api" ? "API-connected platform." : "Opens on its own website.",
    access: entry.access === "api" ? "api" : "link",
    accessNote: entry.access === "api" ? "Browse in-app." : "Opens in a new tab.",
  };
}

function PlatformCard({
  platform,
  provider,
  apiConfig,
  onSelect,
}: {
  platform: Platform;
  provider: ProviderMeta | undefined;
  apiConfig: Record<string, string>;
  onSelect: (platform: Platform) => void;
}) {
  const access = accessBadge(platform.access === "api" ? "api" : "site");
  const opens = opensLabel(platform.access === "api" ? "api" : "site");
  const providerKeys = provider?.requiredEnv ?? [];
  const key = keyStatus(providerKeys, apiConfig);

  return (
    <li>
      <button
        type="button"
        onClick={() => onSelect(platform)}
        className="flex w-full items-start gap-3 rounded-xl border border-border bg-card p-4 text-left transition-colors hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span
          className="flex size-10 shrink-0 items-center justify-center rounded-lg text-xs font-bold"
          style={{ backgroundColor: `${platform.color}26`, color: readableColor(platform.color) }}
          aria-hidden="true"
        >
          {platform.icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-foreground">{platform.name}</span>
          <span className="mt-0.5 block text-xs text-muted-foreground">{platform.country}</span>
          <span className="mt-1 line-clamp-2 block text-xs text-muted-foreground">
            {platform.description}
          </span>

          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <Badge
              variant="outline"
              className={cn(
                "text-[10px]",
                access.tone === "primary" ? "border-primary/40 text-primary" : "border-muted-foreground/40 text-muted-foreground",
              )}
            >
              {access.label}
            </Badge>
            <Badge
              variant="outline"
              className={cn(
                "text-[10px]",
                opens.tone === "primary" ? "border-primary/40 text-primary" : "border-muted-foreground/40 text-muted-foreground",
              )}
            >
              {opens.label}
            </Badge>
            {platform.access === "api" && (
              <Badge
                variant="outline"
                className={cn(
                  "text-[10px]",
                  key.tone === "ok"
                    ? "border-emerald-500/40 text-emerald-600 dark:text-emerald-400"
                    : key.tone === "warn"
                      ? "border-amber-500/40 text-amber-600 dark:text-amber-400"
                      : "border-muted-foreground/40 text-muted-foreground",
                )}
              >
                {providerKeys.length > 0 ? `API: ${key.label}` : "API: no key"}
              </Badge>
            )}
          </div>
        </span>
        {platform.access === "link" && (
          <ExternalLink className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
        )}
      </button>
    </li>
  );
}
