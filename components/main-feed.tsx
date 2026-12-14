"use client";

import { useMemo, useState } from "react";
import { Clock, Flame, TrendingUp, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CountryPlatformCards } from "@/components/country-platform-cards";
import { FeedGrid } from "@/components/feed-grid";
import type { FeedFilter } from "@/lib/aggregator/types";
import { CONTINENTS, GLOBAL_CODE, getCountry } from "@/lib/countries";
import type { Platform } from "@/lib/platforms";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import { useFeed } from "@/hooks/use-feed";
import { nativeVideosToMediaItems } from "@/lib/native-videos";
import { getActiveMode } from "@/lib/adult-mode";

const SORT_OPTIONS: { value: FeedFilter; label: string; icon: LucideIcon }[] = [
  { value: "trending", label: "Top Picks", icon: TrendingUp },
  { value: "latest", label: "Latest", icon: Clock },
  { value: "popular", label: "Most Viewed", icon: Flame },
];

interface MainFeedProps {
  country: string;
  onBrowsePlatform: (platform: Platform) => void;
}

function SectionHeading({ id, title, detail }: { id: string; title: string; detail: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <h2 id={id} className="text-lg font-semibold text-foreground">
        {title}
      </h2>
      <p className="text-xs text-muted-foreground">{detail}</p>
    </div>
  );
}

export function MainFeed({ country, onBrowsePlatform }: MainFeedProps) {
  const { activeProfile } = useOmnvid();
  const [sort, setSort] = useState<FeedFilter>("trending");
  const scope = getCountry(country);
  const isGlobal = scope.code === GLOBAL_CODE;
  const continentName = CONTINENTS.find((continent) => continent.id === scope.continent)?.name;

  // Merge this mode's uploaded videos (Prism in normal mode) into the feed so
  // they appear as an independent provider alongside the aggregated platforms.
  const mode = getActiveMode(activeProfile.id);
  const nativeItems = useMemo(
    () => nativeVideosToMediaItems(activeProfile.id, mode),
    [activeProfile.id, mode],
  );

  const globalFeed = useFeed({ filter: sort, country: GLOBAL_CODE });
  const globalItems = useMemo(
    () => [...nativeItems, ...(globalFeed.data?.items ?? [])],
    [nativeItems, globalFeed.data?.items],
  );

  const countryFeed = useFeed({ filter: sort, country: scope.code });
  const countryItems = useMemo(
    () => [...nativeItems, ...(countryFeed.data?.items ?? [])],
    [nativeItems, countryFeed.data?.items],
  );

  return (
    <div className="flex flex-col gap-8 p-4 lg:p-6">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Sort videos">
        {SORT_OPTIONS.map((option) => (
          <Button
            key={option.value}
            type="button"
            size="sm"
            variant={sort === option.value ? "default" : "outline"}
            className="gap-1.5"
            aria-pressed={sort === option.value}
            onClick={() => setSort(option.value)}
          >
            <option.icon className="size-3.5" aria-hidden="true" />
            {option.label}
          </Button>
        ))}
      </div>

      <section aria-labelledby="global-feed-heading" className="flex flex-col gap-4">
        <SectionHeading
          id="global-feed-heading"
          title="Global popular"
          detail="Videos people watch across platforms worldwide"
        />
        <FeedGrid
          countryCode={GLOBAL_CODE}
          filter={sort}
          items={globalItems}
          loading={globalFeed.isLoading}
          error={globalFeed.error}
        />
      </section>

      {!isGlobal && (
        <section aria-labelledby="country-feed-heading" className="flex flex-col gap-4 border-t border-border pt-8">
          <SectionHeading
            id="country-feed-heading"
            title={`${scope.name}: country-based`}
            detail={`${continentName} · platforms and videos for ${scope.name}`}
          />
          <CountryPlatformCards
            countryCode={scope.code}
            countryName={scope.name}
            onBrowsePlatform={onBrowsePlatform}
          />
          <FeedGrid
            countryCode={scope.code}
            filter={sort}
            items={countryItems}
            loading={countryFeed.isLoading}
            error={countryFeed.error}
          />
        </section>
      )}
    </div>
  );
}
