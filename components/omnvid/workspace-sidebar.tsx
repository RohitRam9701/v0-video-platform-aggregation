"use client";

import { useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Globe,
  Library,
  Search,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { PlatformMark, openScopePlatform } from "@/components/platform-mark";
import {
  CONTINENTS,
  COUNTRIES,
  GLOBAL_CODE,
  countriesInContinent,
  getCountry,
  type ContinentId,
} from "@/lib/countries";
import { ACCESS_LABEL, countryPlatformCount, platformsForScope } from "@/lib/country-platforms";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import { WORKSPACES } from "@/lib/workspaces";
import { setWorkspaceCategories } from "@/lib/profile-store";
import type { Platform } from "@/lib/platforms";
import { cn } from "@/lib/utils";

interface WorkspaceSidebarProps {
  isOpen: boolean;
  selectedCountry: string;
  onSelectCountry: (code: string) => void;
  onBrowsePlatform: (platform: Platform) => void;
  onOpenLibrary: () => void;
}

const ROW_BASE = "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors";
const ROW_IDLE = "text-sidebar-foreground hover:bg-sidebar-accent";
const ROW_ACTIVE = "bg-sidebar-primary/10 font-medium text-sidebar-primary";

export function WorkspaceSidebar({
  isOpen,
  selectedCountry,
  onSelectCountry,
  onBrowsePlatform,
  onOpenLibrary,
}: WorkspaceSidebarProps) {
  const { activeProfile, activeWorkspace, refresh } = useOmnvid();
  const def = WORKSPACES[activeWorkspace];
  const [query, setQuery] = useState("");
  const [openContinents, setOpenContinents] = useState<Set<ContinentId>>(() => {
    const initial = getCountry(selectedCountry).continent;
    return new Set(initial ? [initial] : []);
  });
  const [ctxOpen, setCtxOpen] = useState(true);

  if (!isOpen) return null;

  const needle = query.trim().toLowerCase();
  const scope = getCountry(selectedCountry);
  const scopePlatforms = platformsForScope(scope.code);
  const selectedCategories = activeProfile.workspaces.categories[activeWorkspace] ?? [];
  const sections = activeProfile.workspaces.sections[activeWorkspace] ?? [];

  const groups = CONTINENTS.map((continent) => ({
    continent,
    total: countriesInContinent(continent.id).length,
    countries: countriesInContinent(continent.id).filter((country) =>
      country.name.toLowerCase().includes(needle),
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
    <aside className="flex w-72 flex-col border-r border-sidebar-border bg-sidebar lg:w-80" aria-label="Workspace and regions">
      {/* Workspace context */}
      <div className="border-b border-sidebar-border">
        <button
          type="button"
          onClick={() => setCtxOpen((v) => !v)}
          aria-expanded={ctxOpen}
          className="flex w-full items-center gap-2 px-4 py-3 text-left"
        >
          {ctxOpen ? (
            <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
          ) : (
            <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
          )}
          <span
            className="size-2.5 rounded-full"
            style={{ backgroundColor: def.color }}
            aria-hidden="true"
          />
          <span className="flex-1 truncate text-sm font-semibold text-sidebar-foreground">
            {def.name}
          </span>
        </button>

        {ctxOpen && (
          <div className="flex flex-col gap-3 px-3 pb-3">
            <p className="text-[11px] leading-relaxed text-muted-foreground">{def.description}</p>

            <div className="flex flex-wrap gap-1">
              {def.categories.map((category) => {
                const selected = selectedCategories.includes(category.id);
                return (
                  <button
                    key={category.id}
                    type="button"
                    onClick={() => {
                      const next = selected
                        ? selectedCategories.filter((id) => id !== category.id)
                        : [...selectedCategories, category.id];
                      setWorkspaceCategories(activeProfile.id, activeWorkspace, next);
                      refresh();
                    }}
                    className={cn(
                      "rounded-full border px-2 py-0.5 text-[10px] transition",
                      selected
                        ? "border-sidebar-primary/60 bg-sidebar-primary/15 text-sidebar-primary"
                        : "border-sidebar-border text-muted-foreground hover:bg-sidebar-accent",
                    )}
                  >
                    {category.label}
                  </button>
                );
              })}
            </div>

            {sections.length > 0 && (
              <div className="flex flex-col gap-1">
                <span className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                  Sections
                </span>
                {sections.map((section) => (
                  <button
                    key={section.id}
                    type="button"
                    className={cn(ROW_BASE, ROW_IDLE, "py-1 text-xs")}
                  >
                    <span>{section.icon}</span>
                    <span className="truncate">{section.name}</span>
                    <span className="ml-auto text-[10px] text-muted-foreground">
                      {section.videoUrls.length}
                    </span>
                  </button>
                ))}
              </div>
            )}

            <Button
              variant="outline"
              size="sm"
              className="w-full border-sidebar-border bg-sidebar-accent/40 text-sidebar-foreground hover:bg-sidebar-accent"
              onClick={onOpenLibrary}
            >
              <Library className="size-3.5" />
              Open library
            </Button>
          </div>
        )}
      </div>

      {/* Regions */}
      <div className="flex items-center gap-2 px-4 py-3">
        <Globe className="size-4 text-sidebar-primary" aria-hidden="true" />
        <span className="text-sm font-semibold text-sidebar-foreground">Regions</span>
        <Badge variant="secondary" className="ml-auto font-mono text-[10px]">
          {COUNTRIES.length}
        </Badge>
      </div>

      <div className="px-3 pb-2">
        <div className="relative">
          <Search className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            aria-label="Search countries"
            placeholder="Search countries..."
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="h-8 border-sidebar-border bg-sidebar-accent pl-8 text-sm"
          />
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="px-2 pb-4">
          <button
            type="button"
            aria-pressed={scope.code === GLOBAL_CODE}
            onClick={() => onSelectCountry(GLOBAL_CODE)}
            className={cn(ROW_BASE, "mb-1", scope.code === GLOBAL_CODE ? ROW_ACTIVE : ROW_IDLE)}
          >
            <Globe className="size-4 shrink-0" aria-hidden="true" />
            <span>Global</span>
            <span className="ml-auto text-[10px] text-muted-foreground">Worldwide</span>
          </button>

          <section aria-labelledby="scope-platforms-heading" className="my-3 rounded-lg border border-sidebar-border bg-sidebar-accent/40">
            <div className="flex items-center gap-2 px-3 pt-2.5 pb-1.5">
              <h3 id="scope-platforms-heading" className="text-xs font-semibold text-sidebar-foreground">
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
              <ul className="max-h-60 space-y-px overflow-y-auto px-1.5 pb-2">
                {scopePlatforms.map((entry) => (
                  <li key={entry.name}>
                    <button
                      type="button"
                      aria-label={`${entry.access === "api" ? "Browse" : "Open"} ${entry.name}`}
                      onClick={() => openScopePlatform(entry, onBrowsePlatform)}
                      className={cn(ROW_BASE, ROW_IDLE)}
                    >
                      <PlatformMark entry={entry} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{entry.name}</span>
                        <span className="block text-[10px] text-muted-foreground">{ACCESS_LABEL[entry.access]}</span>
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
                      <ul className="continent-scroll ml-4 max-h-[320px] space-y-px overflow-y-auto border-l border-sidebar-border pl-2">
                        {countries.map((country) => {
                          const active = country.code === selectedCountry;
                          const count = countryPlatformCount(country.code);
                          return (
                            <li key={country.code}>
                              <button
                                type="button"
                                aria-current={active ? "true" : undefined}
                                onClick={() => onSelectCountry(country.code)}
                                className={cn(ROW_BASE, "py-1", active ? ROW_ACTIVE : ROW_IDLE)}
                              >
                                <span className="truncate">{country.name}</span>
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

      <div className="border-t border-sidebar-border px-3 py-2">
        <p className="text-center text-[10px] leading-relaxed text-muted-foreground">
          {COUNTRIES.length} countries across {CONTINENTS.length} continents
        </p>
      </div>
    </aside>
  );
}
