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

import { useEffect, useMemo, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  ExternalLink,
  Globe,
  KeyRound,
  Monitor,
  Search,
  Trash2,
  Plus,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { PlatformBrowser } from "@/components/platform-browser";
import { UrlWebView } from "@/components/platform-web-view";
import { ProfileApiKeysDialog } from "@/components/omnvid/profile-api-keys-dialog";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import { useProviderStatus } from "@/hooks/use-feed";
import {
  CONTINENTS,
  GLOBAL_CODE,
  countriesInContinent,
  getCountry,
  type ContinentId,
} from "@/lib/countries";
import {
  countryPlatformCount,
  platformsForScope,
  platformsForContinent,
  type ScopePlatform,
} from "@/lib/country-platforms";
import {
  categories,
  readableColor,
  getPlatformType,
  PLATFORM_TYPE_LABELS,
  platformTypeForName,
  getPlatformTvSubtype,
  type PlatformTvSubtype,
  type Platform,
  type PlatformCategory,
  type PlatformType,
} from "@/lib/platforms";
import {
  getProfileApiConfig,
  canManageApiKeys,
  setProfileProviderDisabled,
  setProfileProvidersDisabled,
  setProfileApiKey,
  deleteProfileApiKey,
  listCustomPlatforms,
  addCustomPlatform,
  deleteCustomPlatform,
  type CustomPlatform,
} from "@/lib/profile-store";
import { cn } from "@/lib/utils";

/** Client-safe provider metadata (id + required/optional env), fetched via the API. */
type ProviderMeta = { requiredEnv: readonly string[]; optionalEnv: readonly string[] };

const ROW_BASE = "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors";
const ROW_IDLE = "text-sidebar-foreground hover:bg-sidebar-accent";
const ROW_ACTIVE = "bg-sidebar-primary/10 font-medium text-sidebar-primary";

/** Visual style for the per-platform action chips (clickable or inert). */
function chipClass(
  tone: "primary" | "ok" | "warn" | "muted",
  interactive = false,
) {
  return cn(
    "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold",
    interactive &&
      "cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
    tone === "primary" && "border-primary/40 text-primary hover:bg-primary/10",
    tone === "ok" &&
      "border-emerald-500/40 text-emerald-600 dark:text-emerald-400",
    tone === "warn" &&
      "border-amber-500/40 text-amber-600 dark:text-amber-400",
    tone === "muted" && "border-muted-foreground/40 text-muted-foreground",
  );
}

export function PlatformsTab({
  country,
  setCountry,
  platform,
  onSelectPlatform,
  mode = "normal",
}: {
  country: string;
  setCountry: (code: string) => void;
  platform: Platform | null;
  onSelectPlatform: (platform: Platform | null) => void;
  mode?: "normal" | "adult";
}) {
  const { activeProfile } = useOmnvid();
  const [apiKeysOpen, setApiKeysOpen] = useState(false);
  // A platform whose own website is loaded in the mainframe as an embedded
  // web page (the "Open in mainframe" option). When set, it replaces the
  // in-app PlatformBrowser view.
  const [webview, setWebview] = useState<Platform | null>(null);
  // Which provider the API-keys dialog is scoped to: null = full overview
  // (the header "Manage API Keys" button); a provider id = the specific
  // platform popup opened from a card's "API: Needs key" / "API: Key set" chip.
  const [apiKeysProvider, setApiKeysProvider] = useState<string | null>(null);
  // Bumped whenever a key is saved/cleared so the per-platform key chips
  // recompute their "Needs key" / "Key set" status without reopening.
  const [keyTick, setKeyTick] = useState(0);

  // The country picked in the left listing is a local selection. The main
  // portion shows platforms for it; "Set for Browse" applies it to the
  // Browse tab's feeds.
  const [localCountry, setLocalCountry] = useState<string>(country);

  // Sync the local selection to the Browse country whenever it changes from
  // elsewhere (e.g. the country selector in the left rail), so the Platforms
  // tab always reflects the active Browse country.
  useEffect(() => {
    setLocalCountry(country);
  }, [country]);

  // "Custom video platforms" is a selectable directory — a left-sidebar
  // entry just like Global. The add form and saved-platform cards live in
  // the main frame; adding/deleting bumps customTick so the sidebar count
  // and the merged platform list re-render.
  const [customView, setCustomView] = useState(false);
  const [customTick, setCustomTick] = useState(0);
  const onCustomChange = () => setCustomTick((t) => t + 1);
  const customCount = useMemo(
    () => listCustomPlatforms(activeProfile.id).length,
    [activeProfile.id, customTick],
  );

  // Provider metadata (id + requiredEnv) fetched client-safe via the API, so
  // we never import the server-only PROVIDERS list into the client bundle.
  const providerStatus = useProviderStatus(mode);
  const providerMap = useMemo(() => {
    const map = new Map<string, ProviderMeta>();
    for (const p of providerStatus.data?.providers ?? []) {
      map.set(p.id, { requiredEnv: p.requiredEnv, optionalEnv: p.optionalEnv });
    }
    return map;
  }, [providerStatus.data]);

  // Profile API-key config drives the per-platform key status badges.
  const apiConfig = useMemo(() => {
    try {
      return getProfileApiConfig(activeProfile.id);
    } catch {
      return { keys: {} as Record<string, string>, disabledProviders: [] as string[] };
    }
  }, [activeProfile.id, apiKeysOpen, keyTick]);

  // When a platform's website is loaded in the mainframe, show the embedded
  // web view (with the API-keys dialog still available behind it).
  if (webview) {
    return (
      <div className="flex h-full flex-col">
        <UrlWebView
          url={webview.url}
          title={webview.name}
          color={webview.color}
          icon={webview.icon}
          onBack={() => setWebview(null)}
        />
        <ProfileApiKeysDialog
          profile={activeProfile}
          open={apiKeysOpen}
          onOpenChange={setApiKeysOpen}
          providerId={apiKeysProvider}
          onChange={() => setKeyTick((t) => t + 1)}
        />
      </div>
    );
  }

  if (platform) {
    return (
      <div className="flex h-full flex-col">
        <PlatformBrowser
          platform={platform}
          onSelectPlatform={onSelectPlatform}
          onOpenWebview={(p) => setWebview(p)}
          country={country}
        />
        <ProfileApiKeysDialog
          profile={activeProfile}
          open={apiKeysOpen}
          onOpenChange={setApiKeysOpen}
          providerId={apiKeysProvider}
          onChange={() => setKeyTick((t) => t + 1)}
        />
      </div>
    );
  }

  const selectedContinentId = localCountry.startsWith("CONTINENT:") ? localCountry.slice("CONTINENT:".length) as ContinentId : null;
  const scope = selectedContinentId ? null : getCountry(localCountry);
  const scopeName = customView ? "Custom" : selectedContinentId ? CONTINENTS.find((item) => item.id === selectedContinentId)?.name ?? "Continent" : scope?.name ?? "Global";
  const isBrowseCountry = localCountry === country;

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
      </header>

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <RegionSelector
          selectedCountry={localCountry}
          onSelectCountry={(code) => {
            setCustomView(false);
            setLocalCountry(code);
          }}
          onSelectCustom={() => setCustomView(true)}
          customActive={customView}
          customCount={customCount}
          canManage={canManageApiKeys(activeProfile)}
          disabledProviders={apiConfig.disabledProviders}
          onToggleScope={(ids) => {
            if (!canManageApiKeys(activeProfile)) return;
            const shouldDisable = ids.some((id) => !apiConfig.disabledProviders.includes(id));
            setProfileProvidersDisabled(activeProfile.id, ids, shouldDisable);
            setKeyTick((tick) => tick + 1);
          }}
        />

        <div className="min-w-0 flex-1 overflow-auto p-4">
          <PlatformDirectory
            country={localCountry}
            browseCountry={country}
            apiConfig={apiConfig.keys}
            disabledProviders={apiConfig.disabledProviders}
            providerMap={providerMap}
            onSelect={onSelectPlatform}
            onOpenApiKeys={(p) => {
              setApiKeysProvider(p.id);
              setApiKeysOpen(true);
            }}
            onManageApiKeys={() => {
              setApiKeysProvider(null);
              setApiKeysOpen(true);
            }}
            onOpenWebview={(p) => setWebview(p)}
            onToggleProvider={(providerId, disabled) => {
              setProfileProviderDisabled(activeProfile.id, providerId, disabled);
              setKeyTick((t) => t + 1);
            }}
            onToggleGroup={(ids, disabled) => {
              setProfileProvidersDisabled(activeProfile.id, ids, disabled);
              setKeyTick((t) => t + 1);
            }}
            canManage={canManageApiKeys(activeProfile)}
            profileId={activeProfile.id}
            onChange={() => setKeyTick((t) => t + 1)}
            onSetForBrowse={() => setCountry(localCountry)}
            isBrowseCountry={isBrowseCountry}
            scopeName={scopeName}
            mode={customView ? "custom" : "country"}
            customTick={customTick}
            onCustomChange={onCustomChange}
          />
        </div>
      </div>

      <ProfileApiKeysDialog
        profile={activeProfile}
        open={apiKeysOpen}
        onOpenChange={setApiKeysOpen}
        providerId={apiKeysProvider}
        onChange={() => setKeyTick((t) => t + 1)}
      />
    </div>
  );
}

/* ------------------------------ region selector ------------------------------ */

function RegionSelector({
  selectedCountry,
  onSelectCountry,
  onSelectCustom,
  customActive,
  customCount,
  canManage,
  disabledProviders,
  onToggleScope,
}: {
  selectedCountry: string;
  onSelectCountry: (code: string) => void;
  onSelectCustom: () => void;
  customActive: boolean;
  customCount: number;
  canManage: boolean;
  disabledProviders: string[];
  onToggleScope: (ids: string[]) => void;
}) {
  const [query, setQuery] = useState("");
  const selectedContinentId = selectedCountry.startsWith("CONTINENT:") ? selectedCountry.slice("CONTINENT:".length) as ContinentId : null;
  const [openContinents, setOpenContinents] = useState<Set<ContinentId>>(() => {
    const initial = selectedContinentId ?? getCountry(selectedCountry).continent;
    return new Set(initial ? [initial] : []);
  });

  const needle = query.trim().toLowerCase();
  const globalProviderIds = useMemo(() => platformsForScope(GLOBAL_CODE).map((entry) => entry.platform?.id ?? ("scope-" + entry.name)), []);
  const globalAllOff = globalProviderIds.length > 0 && globalProviderIds.every((id) => disabledProviders.includes(id));
  const allPlatformIds = useMemo(() => [...new Set(CONTINENTS.flatMap((continent) => countriesInContinent(continent.id).flatMap((country) => platformsForScope(country.code).map((entry) => entry.platform?.id ?? ("scope-" + entry.name))).concat(globalProviderIds)))], [globalProviderIds]);
  const allPlatformsOff = allPlatformIds.length > 0 && allPlatformIds.every((id) => disabledProviders.includes(id));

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
            className="h-8 pl-8 pr-8 text-sm"
          />
          {query && <button type="button" aria-label="Clear platform search" onClick={() => setQuery("")} className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground"><X className="size-3.5" /></button>}
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="px-2 pb-4">
          <div className="mb-2 flex items-center justify-between rounded-md border border-border bg-background px-2 py-2">
            <span className="text-xs font-semibold">All platforms</span>
            <button type="button" disabled={!canManage} aria-pressed={!allPlatformsOff} onClick={() => onToggleScope(allPlatformIds)} className="rounded px-2 py-1 text-[10px] font-bold text-emerald-600 hover:bg-emerald-500/10 disabled:opacity-40">{allPlatformsOff ? "TURN ALL ON" : "TURN ALL OFF"}</button>
          </div>
          <div className="mb-1 flex items-center gap-1">
            <button type="button" aria-pressed={selectedCountry === GLOBAL_CODE} onClick={() => onSelectCountry(GLOBAL_CODE)} className={cn(ROW_BASE, "min-w-0 flex-1", selectedCountry === GLOBAL_CODE ? ROW_ACTIVE : ROW_IDLE)}>
              <Globe className="size-4 shrink-0" aria-hidden="true" /><span>Global</span><span className="ml-auto text-[10px] text-muted-foreground">Worldwide</span>
            </button>
            <button type="button" disabled={!canManage} title="Toggle all global API platforms" onClick={() => onToggleScope(globalProviderIds)} className="rounded px-1.5 py-2 text-[9px] font-semibold text-emerald-600 hover:bg-emerald-500/10">{globalAllOff ? "ALL OFF" : "ALL ON"}</button>
          </div>

          {/* Custom video platforms — a directory entry like Global. Selecting
              it shows the user's own custom platforms in the main frame. */}
          <button
            type="button"
            aria-pressed={customActive}
            onClick={onSelectCustom}
            className={cn(ROW_BASE, "mb-1", customActive ? ROW_ACTIVE : ROW_IDLE)}
          >
            <Plus className="size-4 shrink-0" aria-hidden="true" />
            <span>Custom video platforms</span>
            <span className="ml-auto shrink-0 text-[10px] text-muted-foreground">{customCount}</span>
          </button>

          <nav aria-label="Continents and countries">
            <p className="px-2 pt-1 pb-1.5 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
              Continents
            </p>
            {groups.map(({ continent, total, countries }) => {
              const expanded = needle ? true : openContinents.has(continent.id);
              const continentIds = [...new Set(countriesInContinent(continent.id).flatMap((c) => platformsForScope(c.code).map((entry) => entry.platform?.id ?? `scope-${entry.name}`)))];
              const continentAllOff = continentIds.length > 0 && continentIds.every((id) => disabledProviders.includes(id));
              return (
                <div key={continent.id} className="mb-0.5">
                  <div className="flex items-center gap-1">
                    <button type="button" aria-expanded={expanded} onClick={() => toggleContinent(continent.id)} className={cn(ROW_BASE, ROW_IDLE, "min-w-0 flex-1 font-medium")}>
                      {expanded ? <ChevronDown className="size-3.5 shrink-0" aria-hidden="true" /> : <ChevronRight className="size-3.5 shrink-0" aria-hidden="true" />}
                      <span>{continent.name}</span>
                      <span className="ml-auto text-[10px] text-muted-foreground">{total}</span>
                    </button>
                    <button type="button" disabled={!canManage} title={continentAllOff ? "Turn all platforms in this continent on" : "Turn all platforms in this continent off"} onClick={() => onToggleScope(continentIds)} className="rounded px-1.5 py-2 text-[9px] font-semibold text-emerald-600 hover:bg-emerald-500/10 disabled:opacity-40">{continentAllOff ? "ALL OFF" : "ALL ON"}</button>
                  </div>
                  {expanded &&
                    (total === 0 ? (
                      <p className="ml-6 px-2 py-1 text-xs text-muted-foreground">No sovereign countries</p>
                    ) : (
                      <ul className="ml-4 max-h-[320px] space-y-px overflow-y-auto border-l border-border pl-2">
                        <li>
                          <button type="button" aria-pressed={selectedContinentId === continent.id} onClick={() => onSelectCountry(`CONTINENT:${continent.id}`)} className={cn(ROW_BASE, "w-full py-1", selectedContinentId === continent.id ? ROW_ACTIVE : ROW_IDLE)}>
                            <Globe className="size-3.5 shrink-0" aria-hidden="true" />
                            <span>All {continent.name} platforms</span>
                          </button>
                        </li>
                        {countries.map((c) => {
                          const active = c.code === selectedCountry;
                          const count = countryPlatformCount(c.code);
                          const countryIds = [...new Set(platformsForScope(c.code).map((entry) => entry.platform?.id ?? `scope-${entry.name}`))];
                          const countryAllOff = countryIds.length > 0 && countryIds.every((id) => disabledProviders.includes(id));
                          return (
                            <li key={c.code}>
                              <div className="flex items-center gap-1">
                                <button type="button" aria-current={active ? "true" : undefined} onClick={() => onSelectCountry(c.code)} className={cn(ROW_BASE, "min-w-0 flex-1 py-1", active ? ROW_ACTIVE : ROW_IDLE)}>
                                  <span className="truncate">{c.name}</span>
                                  {count > 0 && <span className="ml-auto shrink-0 text-[10px] text-muted-foreground">{count}</span>}
                                </button>
                                {countryIds.length > 0 && <button type="button" disabled={!canManage} title={countryAllOff ? "Turn all " + c.name + " platforms on" : "Turn all " + c.name + " platforms off"} onClick={() => onToggleScope(countryIds)} className="rounded px-1 py-2 text-[9px] font-semibold text-emerald-600 hover:bg-emerald-500/10 disabled:opacity-40">{countryAllOff ? "OFF" : "ON"}</button>}
                              </div>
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

function customToPlatform(c: CustomPlatform): Platform {
  return {
    id: c.id,
    name: c.name,
    url: c.url,
    icon: c.icon,
    color: c.color,
    country: c.country,
    region: "global",
    category: c.category as Exclude<PlatformCategory, "all">[],
    description: c.description,
    type: c.type ?? "creator",
    tvSubtype: c.tvSubtype,
    access: "link" as const,
    accessNote: "Opens in a new tab.",
  };
}

/** Inline add-platform form used in both the country view (country pre-set to
 *  the current country) and the custom-directory view (country defaults to
 *  "Custom"). */
function CustomAddForm({
  open,
  onOpenChange,
  name,
  setName,
  url,
  setUrl,
  desc,
  setDesc,
  country,
  setCountry,
  defaultCountry,
  onAdd,
  countries,
  platformType,
  setPlatformType,
  tvSubtype,
  setTvSubtype,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  name: string;
  setName: (v: string) => void;
  url: string;
  setUrl: (v: string) => void;
  desc: string;
  setDesc: (v: string) => void;
  country: string;
  setCountry: (v: string) => void;
  defaultCountry: string;
  onAdd: () => void;
  countries: { code: string; name: string }[];
  platformType: PlatformType;
  setPlatformType: (v: PlatformType) => void;
  tvSubtype: PlatformTvSubtype;
  setTvSubtype: (v: PlatformTvSubtype) => void;
}) {
  if (!open) return null;
  return (
    <div className="mt-2 flex flex-col gap-2 rounded-lg border border-border bg-card/40 p-3">
      <div className="flex flex-col gap-2">
        <Label className="text-[10px] font-medium text-muted-foreground">
          Platform name
        </Label>
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. MyVideoHub"
          className="h-8 text-xs"
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label className="text-[10px] font-medium text-muted-foreground">
          URL
        </Label>
        <Input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://example.com"
          className="h-8 text-xs"
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label className="text-[10px] font-medium text-muted-foreground">
          Platform category
        </Label>
        <select value={platformType} onChange={(e) => setPlatformType(e.target.value as PlatformType)} className="h-8 rounded-md border border-border bg-background px-2 text-xs">
          <option value="creator">Video-sharing platforms</option>
          <option value="ott">OTT streaming services</option>
          <option value="tv">TV channels & broadcasters</option>
          <option value="education">Educational video platforms</option>
          <option value="animation">Animation platforms</option>
        </select>
      </div>
      {platformType === "tv" && (
        <div className="flex flex-col gap-2">
          <Label className="text-[10px] font-medium text-muted-foreground">TV subcategory</Label>
          <select value={tvSubtype} onChange={(e) => setTvSubtype(e.target.value as PlatformTvSubtype)} className="h-8 rounded-md border border-border bg-background px-2 text-xs">
            <option value="channels-networks">TV Channels & Networks</option>
            <option value="iptv">IPTV Providers</option>
          </select>
        </div>
      )}
      <div className="flex flex-col gap-2">
        <Label className="text-[10px] font-medium text-muted-foreground">
          Country
        </Label>
        <select
          value={country || defaultCountry}
          onChange={(e) => setCountry(e.target.value)}
          className="h-8 text-xs rounded-md border border-border bg-background px-2"
        >
          <option value="Custom">Custom (not country-specific)</option>
          {countries.map((c) => (
            <option key={c.code} value={c.name}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-2">
        <Label className="text-[10px] font-medium text-muted-foreground">
          Description (optional)
        </Label>
        <Input
          value={desc}
          onChange={(e) => setDesc(e.target.value)}
          placeholder="What is this platform?"
          className="h-8 text-xs"
        />
      </div>
      <div className="flex justify-end gap-1.5">
        <Button size="sm" variant="ghost" onClick={() => onOpenChange(false)}>
          Cancel
        </Button>
        <Button
          size="sm"
          onClick={onAdd}
          disabled={!name.trim() || !url.trim()}
        >
          Add
        </Button>
      </div>
    </div>
  );
}

/* ------------------------------ platform directory ------------------------------ */

function PlatformDirectory({
  country,
  browseCountry,
  apiConfig,
  disabledProviders,
  providerMap,
  onSelect,
  onOpenApiKeys,
  onManageApiKeys,
  onToggleProvider,
  onToggleGroup,
  onOpenWebview,
  canManage,
  profileId,
  onChange,
  onSetForBrowse,
  isBrowseCountry,
  scopeName,
  mode,
  customTick,
  onCustomChange,
}: {
  country: string;
  browseCountry: string;
  apiConfig: Record<string, string>;
  disabledProviders: string[];
  providerMap: Map<string, ProviderMeta>;
  onSelect: (platform: Platform) => void;
  onOpenApiKeys: (platform: Platform) => void;
  onManageApiKeys: () => void;
  onToggleProvider: (providerId: string, disabled: boolean) => void;
  onToggleGroup: (providerIds: string[], disabled: boolean) => void;
  onOpenWebview: (platform: Platform) => void;
  canManage: boolean;
  profileId: string;
  onChange?: () => void;
  onSetForBrowse: () => void;
  isBrowseCountry: boolean;
  scopeName: string;
  mode: "country" | "custom";
  customTick: number;
  onCustomChange: () => void;
}) {
  const [category, setCategory] = useState<PlatformCategory>("all");
  const [activeType, setActiveType] = useState<PlatformType>("creator");
  const [platformSearch, setPlatformSearch] = useState("");
  const platformTypes = ["creator", "ott", "tv", "education", "animation"] as const;

  const continentId = mode === "country" && country.startsWith("CONTINENT:") ? country.slice("CONTINENT:".length) as ContinentId : null;
  const scope = mode === "custom" || continentId ? null : getCountry(country);
  const scopeEntries = mode === "custom" ? [] : continentId ? platformsForContinent(continentId) : scope ? platformsForScope(scope.code) : [];
  const countryName = scope?.name ?? (continentId ? scopeName : "Custom");

  // Flat country list for the add-form's country selector.
  const countries = useMemo(
    () => CONTINENTS.flatMap((c) => countriesInContinent(c.id)),
    [],
  );

  // All saved custom platforms (for the custom directory view).
  const allCustom = useMemo(
    () => listCustomPlatforms(profileId),
    [profileId, customTick],
  );

  // Only country-scoped custom platforms belong in country/continent listings.
  // Legacy "Custom" entries remain available in the dedicated Custom directory,
  // never implicitly copied into every country.
  const scopeCountryNames = continentId ? countriesInContinent(continentId).map((item) => item.name) : [countryName];
  const scopeCustom = useMemo(
    () => mode === "country" ? allCustom.filter((item) => scopeCountryNames.includes(item.country)) : [],
    [mode, allCustom, scopeCountryNames],
  );

  // Platforms for the selected scope, merged with the profile's country-scoped
  // custom platforms so they appear in the same list.
  const scopePlatforms = useMemo(() => {
    const builtIn = scopeEntries.map((entry) => {
      if (entry.platform) return entry.platform;
      return makeScopePlatform(entry, countryName);
    });
    const custom: Platform[] = scopeCustom.map(customToPlatform);
    return [...builtIn, ...custom];
  }, [scopeEntries, country, profileId, customTick, scopeCustom]);

  // Custom-platform add form state.
  const [customOpen, setCustomOpen] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customUrl, setCustomUrl] = useState("");
  const [customDesc, setCustomDesc] = useState("");
  const [customCountry, setCustomCountry] = useState("");
  const [customType, setCustomType] = useState<PlatformType>("creator");
  const [customTvSubtype, setCustomTvSubtype] = useState<PlatformTvSubtype>("channels-networks");
  const [activeTvSubtype, setActiveTvSubtype] = useState<PlatformTvSubtype | "all">("all");

  // Default the country field to the current scope when the form opens.
  useEffect(() => {
    if (customOpen) {
      setCustomCountry(mode === "country" && !continentId ? countryName : "Custom");
    }
  }, [customOpen, mode, countryName, continentId, setCustomCountry]);

  const handleAddCustom = () => {
    if (!customName.trim() || !customUrl.trim()) return;
    addCustomPlatform(profileId, {
      name: customName,
      url: customUrl,
      description: customDesc.trim() || undefined,
      country: customCountry || undefined,
      type: customType,
      tvSubtype: customType === "tv" ? customTvSubtype : undefined,
    });
    setCustomName("");
    setCustomUrl("");
    setCustomDesc("");
    setCustomCountry("");
    setCustomType("creator");
    setCustomTvSubtype("channels-networks");
    setCustomOpen(false);
    onCustomChange();
  };

  const handleDeleteCustom = (id: string) => {
    deleteCustomPlatform(profileId, id);
    onCustomChange();
  };

  const visible = scopePlatforms.filter((platform) => {
    if (getPlatformType(platform) !== activeType) return false;
    if (activeType === "tv" && activeTvSubtype !== "all" && getPlatformTvSubtype(platform) !== activeTvSubtype) return false;
    if (category !== "all" && !platform.category.includes(category)) return false;
    if (platformSearch.trim() && !`${platform.name} ${platform.description} ${platform.country}`.toLowerCase().includes(platformSearch.trim().toLowerCase())) return false;
    return true;
  });

  const apiCount = visible.filter((v) => v.access === "api").length;
  const needsKeyCount = visible.filter((v) => {
    const provider = providerMap.get(v.id);
    return v.access === "api" && provider && provider.requiredEnv.length > 0;
  }).length;

  const customIds = new Set(allCustom.map((c) => c.id));
  const typeGroups = platformTypes.map((type) => {
    const entries = scopePlatforms.filter((item) => getPlatformType(item) === type);
    const ids = [...new Set(entries.map((item) => item.id))];
    const allOff = ids.length > 0 && ids.every((id) => disabledProviders.includes(id));
    return { type, entries, ids, allOff, label: PLATFORM_TYPE_LABELS[type].title };
  });

  return (
    <div className="flex flex-col gap-4">
      {mode === "custom" ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-col gap-0.5">
              <h2 className="text-base font-semibold text-foreground">
                Custom video platforms
              </h2>
              <p className="text-xs text-muted-foreground">
                {allCustom.length} saved · your own video platforms
              </p>
            </div>
            <Button size="sm" onClick={() => setCustomOpen((v) => !v)}>
              <Plus className="size-3.5" />
              Add platform
            </Button>
          </div>

          <CustomAddForm
            open={customOpen}
            onOpenChange={setCustomOpen}
            name={customName}
            setName={setCustomName}
            url={customUrl}
            setUrl={setCustomUrl}
            desc={customDesc}
            setDesc={setCustomDesc}
            country={customCountry}
            setCountry={setCustomCountry}
            defaultCountry="Custom"
            onAdd={handleAddCustom}
            countries={countries}
            platformType={customType}
            setPlatformType={setCustomType}
            tvSubtype={customTvSubtype}
            setTvSubtype={setCustomTvSubtype}
          />

          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Custom platform categories">
            {platformTypes.map((type) => (
              <Button key={type} role="tab" aria-selected={activeType === type} size="sm" variant={activeType === type ? "default" : "outline"} onClick={() => setActiveType(type)}>
                {PLATFORM_TYPE_LABELS[type].title} <span className="ml-1 opacity-70">({allCustom.filter((item) => (item.type ?? "creator") === type).length})</span>
              </Button>
            ))}
          </div>
          {activeType === "tv" && (
            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="TV platform subcategories">
              <Button size="sm" variant={activeTvSubtype === "all" ? "default" : "outline"} onClick={() => setActiveTvSubtype("all")}>All TV</Button>
              <Button size="sm" variant={activeTvSubtype === "channels-networks" ? "default" : "outline"} onClick={() => setActiveTvSubtype("channels-networks")}>TV Channels & Networks</Button>
              <Button size="sm" variant={activeTvSubtype === "iptv" ? "default" : "outline"} onClick={() => setActiveTvSubtype("iptv")}>IPTV Providers</Button>
            </div>
          )}
          <div className="relative max-w-md">
            <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input value={platformSearch} onChange={(e) => setPlatformSearch(e.target.value)} placeholder={`Search ${PLATFORM_TYPE_LABELS[activeType].title.toLowerCase()}…`} aria-label="Search custom platforms" className="h-9 w-full rounded-md border border-border bg-background pl-8 pr-8 text-sm" />
            {platformSearch && <button type="button" aria-label="Clear search" onClick={() => setPlatformSearch("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground"><X className="size-3.5" /></button>}
          </div>
          {allCustom.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border p-10 text-center">
              <Plus className="size-6 text-muted-foreground" />
              <p className="text-sm font-medium text-foreground">No custom video platforms yet</p>
              <p className="text-xs text-muted-foreground">
                Add your own video platform to get started.
              </p>
            </div>
          ) : (
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {allCustom.filter((item) => (item.type ?? "creator") === activeType && (activeType !== "tv" || activeTvSubtype === "all" || (item.tvSubtype ?? "channels-networks") === activeTvSubtype) && `${item.name} ${item.description ?? ""} ${item.country}`.toLowerCase().includes(platformSearch.trim().toLowerCase())).map((c) => (
                <PlatformCard key={c.id} platform={customToPlatform(c)} provider={providerMap.get(c.id)} apiConfig={apiConfig} disabled={disabledProviders.includes(c.id)} canManage={canManage} onSelect={onSelect} onOpenApiKeys={onOpenApiKeys} onToggleProvider={onToggleProvider} onOpenWebview={onOpenWebview} profileId={profileId} onChange={onChange} onDelete={() => handleDeleteCustom(c.id)} />
              ))}
            </ul>
          )}
        </>
      ) : (
        <>
          {/* Heading — platforms in the selected country */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-col gap-0.5">
              <h2 className="text-base font-semibold text-foreground">
                Platforms in {scopeName}
              </h2>
              <p className="text-xs text-muted-foreground">
                {visible.length} platforms · {apiCount} with feeds · {needsKeyCount} ask for an API key
              </p>
            </div>
            {!continentId && <Button size="sm" onClick={onSetForBrowse} variant={isBrowseCountry ? "default" : "outline"}>
              Set for Browse
            </Button>}
          </div>
          {isBrowseCountry && (
            <p className="-mt-2 text-xs text-emerald-600 dark:text-emerald-400">
              {scope?.code === GLOBAL_CODE
                ? "Global is active on the Browse tab."
                : `This country is active on the Browse tab.`}
            </p>
          )}

          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Platform categories">
            {platformTypes.map((type) => (
              <Button key={type} role="tab" aria-selected={activeType === type} size="sm" variant={activeType === type ? "default" : "outline"} onClick={() => setActiveType(type)}>
                {PLATFORM_TYPE_LABELS[type].title} <span className="ml-1 opacity-70">({scopePlatforms.filter((item) => getPlatformType(item) === type).length})</span>
              </Button>
            ))}
          </div>
          {mode === "country" && activeType === "creator" && canManage && (
            <div className="flex justify-end">
              <Button size="sm" variant="outline" onClick={onManageApiKeys}>
                <KeyRound className="size-4" />
                Manage API Keys
              </Button>
            </div>
          )}
          {activeType === "tv" && (
            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="TV platform subcategories">
              <Button size="sm" variant={activeTvSubtype === "all" ? "default" : "outline"} onClick={() => setActiveTvSubtype("all")}>All TV</Button>
              <Button size="sm" variant={activeTvSubtype === "channels-networks" ? "default" : "outline"} onClick={() => setActiveTvSubtype("channels-networks")}>TV Channels & Networks</Button>
              <Button size="sm" variant={activeTvSubtype === "iptv" ? "default" : "outline"} onClick={() => setActiveTvSubtype("iptv")}>IPTV Providers</Button>
            </div>
          )}
          <div className="relative max-w-md">
            <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input value={platformSearch} onChange={(e) => setPlatformSearch(e.target.value)} placeholder={`Search ${PLATFORM_TYPE_LABELS[activeType].title.toLowerCase()}…`} aria-label="Search platforms in category" className="h-9 w-full rounded-md border border-border bg-background pl-8 pr-8 text-sm" />
            {platformSearch && <button type="button" aria-label="Clear search" onClick={() => setPlatformSearch("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground"><X className="size-3.5" /></button>}
          </div>
          {/* Form filter — All / Long-form / Short-form / Live */}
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

          {/* Add a custom video platform, scoped to this country. */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              Add your own video platform for {countryName}
            </p>
            <Button size="sm" variant="outline" onClick={() => setCustomOpen((v) => !v)}>
              <Plus className="size-3.5" />
              Add platform
            </Button>
          </div>

          <CustomAddForm
            open={customOpen}
            onOpenChange={setCustomOpen}
            name={customName}
            setName={setCustomName}
            url={customUrl}
            setUrl={setCustomUrl}
            desc={customDesc}
            setDesc={setCustomDesc}
            country={customCountry}
            setCountry={setCustomCountry}
            defaultCountry={continentId ? "Custom" : countryName}
            onAdd={handleAddCustom}
            countries={countries}
            platformType={customType}
            setPlatformType={setCustomType}
            tvSubtype={customTvSubtype}
            setTvSubtype={setCustomTvSubtype}
          />

          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card/40 px-3 py-2">
            <span className="mr-1 text-xs font-semibold text-muted-foreground">Category access</span>
            {typeGroups.map(({ type, ids, allOff, label }) => (
              <button key={type} type="button" disabled={!canManage || ids.length === 0} aria-pressed={!allOff} onClick={() => onToggleGroup(ids, !allOff)}
                className={cn("rounded-md border px-2.5 py-1.5 text-[11px] font-semibold transition-colors disabled:opacity-40",
                  allOff ? "border-border text-muted-foreground hover:bg-accent" : "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400")}>
                {label}: {allOff ? "Off" : "On"}
              </button>
            ))}
          </div>
          {visible.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border p-10 text-center">
              <Globe className="size-6 text-muted-foreground" />
              <p className="text-sm font-medium text-foreground">No {PLATFORM_TYPE_LABELS[activeType].title.toLowerCase()} platforms found</p>
              <p className="text-xs text-muted-foreground">
                Try a different country or a different form filter.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <p className="text-xs text-muted-foreground">{PLATFORM_TYPE_LABELS[activeType].description}</p>
              <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {visible.map((platform) => (
                  <PlatformCard
                    key={platform.id}
                    platform={platform}
                    provider={providerMap.get(platform.id)}
                    apiConfig={apiConfig}
                    disabled={disabledProviders.includes(platform.id)}
                    canManage={canManage}
                    onSelect={onSelect}
                    onOpenApiKeys={onOpenApiKeys}
                    onToggleProvider={onToggleProvider}
                    onOpenWebview={onOpenWebview}
                    profileId={profileId}
                    onChange={onChange}
                    onDelete={customIds.has(platform.id) ? () => handleDeleteCustom(platform.id) : undefined}
                  />
                ))}
              </ul>
      </div>
          )}
        </>
      )}
    </div>
  );
}

function makeScopePlatform(entry: ScopePlatform, scopeName: string): Platform {
  const countryName = scopeName;
  return {
    id: `scope-${entry.name}`,
    name: entry.name,
    url: entry.url,
    icon: entry.name.slice(0, 2).toUpperCase(),
    color: "#64748b",
    country: countryName,
    region: "global",
    category: ["long-form"],
    description:
      entry.access === "api" ? "API-connected platform." : "Opens on its own website.",
    access: entry.access === "api" ? "api" : "link",
    accessNote: entry.access === "api" ? "Browse in-app." : "Opens in a new tab.",
    type: platformTypeForName(entry.name),
    tvSubtype: platformTypeForName(entry.name) === "tv" ? getPlatformTvSubtype({ name: entry.name }) : undefined,
  };
}

function PlatformCard({
  platform,
  provider,
  apiConfig,
  disabled,
  canManage,
  onSelect,
  onOpenApiKeys,
  onToggleProvider,
  onOpenWebview,
  profileId,
  onChange,
  onDelete,
}: {
  platform: Platform;
  provider: ProviderMeta | undefined;
  apiConfig: Record<string, string>;
  /** Whether this platform's access is currently OFF (deny-list). */
  disabled: boolean;
  canManage: boolean;
  onSelect: (platform: Platform) => void;
  onOpenApiKeys: (platform: Platform) => void;
  onToggleProvider: (providerId: string, disabled: boolean) => void;
  onOpenWebview: (platform: Platform) => void;
  profileId: string;
  onChange?: () => void;
  onDelete?: (id: string) => void;
}) {
  const isApi = platform.access === "api";
  const providerKeys = provider?.requiredEnv ?? [];
  const allKeysSet =
    providerKeys.length > 0 && providerKeys.every((v) => Boolean(apiConfig[v]));

  // API-key status per platform:
  //   - needs a key and it is missing  → "API: Needs key" (clickable → add key)
  //   - needs a key and it is set      → "API: Key set"  (clickable → manage)
  //   - API platform with no key req   → "API: no key needed" (inert)
  //   - non-API (link) platform        → "API key: not available" (inert)
  const keyChip = isApi
    ? providerKeys.length > 0
      ? {
          label: allKeysSet ? "API: Key set" : "API: Needs key",
          tone: allKeysSet ? ("ok" as const) : ("warn" as const),
          interactive: true,
        }
      : { label: "API: no key needed", tone: "muted" as const, interactive: false }
    : { label: "API key: not available", tone: "muted" as const, interactive: false };

  // Inline expandable API section — unfolds below the card so API details can
  // be filled without a popup. Each card manages its own open state + drafts.
  const [apiOpen, setApiOpen] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});

  // Pre-fill drafts from stored keys when the section opens (or the stored
  // config changes), so existing values show up ready to keep/edit.
  useEffect(() => {
    if (!apiOpen) return;
    setDrafts((prev) => {
      const next = { ...prev };
      for (const envVar of providerKeys) {
        if (!next[envVar]) next[envVar] = apiConfig[envVar] ?? "";
      }
      return next;
    });
  }, [apiOpen, providerKeys, apiConfig]);

  const handleSaveKey = (envVar: string) => {
    setProfileApiKey(profileId, platform.id, envVar, drafts[envVar] ?? "");
    onChange?.();
  };

  const handleClearKey = (envVar: string) => {
    deleteProfileApiKey(profileId, envVar);
    setDrafts((prev) => ({ ...prev, [envVar]: "" }));
    onChange?.();
  };

  return (
    <li>
      <div
        className={cn(
          "group rounded-xl border bg-card p-4 transition-colors hover:border-primary/40",
          disabled
            ? "border-border/50 opacity-60"
            : "border-border",
        )}
      >
        {/* Access on/off switch — top-right of the card. ON (default) means the
            platform's feed is included; OFF excludes it from feeds/search. */}
        <div className="mb-3 flex items-center justify-between gap-2">
          <span
            className={cn(
              "text-[10px] font-bold uppercase tracking-wider",
              disabled ? "text-muted-foreground/50" : "text-emerald-600 dark:text-emerald-400",
            )}
          >
            {disabled ? "Access off" : "Access on"}
          </span>
          <div className="flex items-center gap-1.5">
            {onDelete && (
              <button
                type="button"
                onClick={() => onDelete(platform.id)}
                aria-label={`Delete ${platform.name}`}
                className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-destructive"
              >
                <Trash2 className="size-4" />
              </button>
            )}
            <button
              type="button"
              role="switch"
              aria-checked={!disabled}
              aria-label={`${disabled ? "Enable" : "Disable"} access to ${platform.name}`}
              onClick={() => onToggleProvider(platform.id, !disabled)}
              disabled={!canManage}
              className={cn(
                "relative inline-flex h-6 w-11 select-none items-center rounded-full border p-0.5 transition-colors",
                disabled
                  ? "border-muted-foreground/40 bg-muted"
                  : "border-emerald-500/50 bg-emerald-500/30",
                canManage ? "cursor-pointer" : "cursor-not-allowed opacity-50",
                "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0",
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "absolute top-0.5 size-5 rounded-full bg-background shadow-sm transition-all duration-200",
                  disabled ? "left-0.5" : "left-[calc(100%-1.375rem)]",
                )}
              />
            </button>
          </div>
        </div>

        {/* Platform identity — clicking it opens the in-app feed (API) or the
            site view (link). */}
        <button
          type="button"
          onClick={() => onSelect(platform)}
          disabled={disabled}
          title={disabled ? "Platform access is turned off" : undefined}
          className="flex w-full items-start gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed"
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
          </span>
        </button>

        {/* Action chips — feed / In-app / API key / Open in new tab.
            "In-app" is a context tag and intentionally not clickable. */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {isApi ? (
            <button
              type="button"
              onClick={() => onSelect(platform)}
              disabled={disabled}
              className={chipClass("primary", true)}
            >
              feed
            </button>
          ) : (
            <span className={chipClass("muted")}>Opens on site</span>
          )}

          {isApi && <span className={chipClass("primary")}>In-app</span>}

          {keyChip.interactive ? (
            <button
              type="button"
              onClick={() => setApiOpen((v) => !v)}
              aria-expanded={apiOpen}
              className={chipClass(keyChip.tone, true)}
            >
              {keyChip.label}
            </button>
          ) : (
            <span className={chipClass(keyChip.tone)}>{keyChip.label}</span>
          )}

          {/* Open the platform's own website inside the mainframe as an
              embedded web page — for users without an API key. */}
          <button
            type="button"
            onClick={() => onOpenWebview(platform)}
            disabled={disabled}
            className={chipClass("primary", true)}
          >
            <Monitor className="size-3" aria-hidden="true" />
            Open in mainframe
          </button>

          <a
            href={disabled ? undefined : platform.url}
            aria-disabled={disabled}
            tabIndex={disabled ? -1 : 0}
            onClick={(event) => { if (disabled) event.preventDefault(); }}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(chipClass("muted", true), disabled && "pointer-events-none opacity-40")}
          >
            Open in new tab
            <ExternalLink className="size-3" aria-hidden="true" />
          </a>
        </div>

        {/* Inline expandable API section — unfolds below the card so API key
            details can be filled in-place without a popup. Redesigned to stack
            vertically within a padded container so nothing overflows the card. */}
        {isApi && providerKeys.length > 0 && (
          <div className="mt-3">
            <button
              type="button"
              onClick={() => setApiOpen((v) => !v)}
              aria-expanded={apiOpen}
              className="flex w-full items-center gap-1.5 rounded-md px-2 py-1 text-xs font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              {apiOpen ? (
                <ChevronDown className="size-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <ChevronRight className="size-3.5 shrink-0" aria-hidden="true" />
              )}
              API details
              {allKeysSet && (
                <span className="ml-auto inline-flex items-center gap-1 rounded-full border border-emerald-500/40 px-1.5 py-0.5 text-[9px] font-bold text-emerald-600 dark:text-emerald-400">
                  <Check className="size-2.5" /> configured
                </span>
              )}
            </button>

            {apiOpen && (
              <div className="mt-2 flex flex-col gap-2 rounded-lg border border-border/60 bg-muted/20 p-3">
                {providerKeys.map((envVar) => {
                  const value = drafts[envVar] ?? "";
                  const stored = Boolean(apiConfig[envVar]);
                  return (
                    <div key={envVar} className="flex flex-col gap-1.5">
                      <Label className="text-[10px] font-medium text-muted-foreground">
                        {envVar}
                      </Label>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Input
                          type={revealed[envVar] ? "text" : "password"}
                          value={value}
                          onChange={(e) =>
                            setDrafts((prev) => ({ ...prev, [envVar]: e.target.value }))
                          }
                          placeholder={stored ? "Stored (leave to keep)" : "Enter value"}
                          className="h-8 flex-1 min-w-0 text-xs"
                          disabled={!canManage}
                        />
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8 shrink-0"
                          onClick={() =>
                            setRevealed((prev) => ({ ...prev, [envVar]: !prev[envVar] }))
                          }
                          aria-label={revealed[envVar] ? "Hide value" : "Show value"}
                          disabled={!canManage}
                        >
                          {revealed[envVar] ? (
                            <EyeOff className="size-3.5" />
                          ) : (
                            <Eye className="size-3.5" />
                          )}
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 shrink-0 text-xs"
                          onClick={() => handleSaveKey(envVar)}
                          disabled={!canManage || !value.trim()}
                        >
                          Save
                        </Button>
                        {stored && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-8 shrink-0 text-destructive hover:text-destructive"
                            onClick={() => handleClearKey(envVar)}
                            disabled={!canManage}
                            aria-label="Clear value"
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
                {!canManage && (
                  <p className="text-[10px] text-muted-foreground">
                    Child profiles cannot manage API keys.
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </li>
  );
}
