"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FeedView } from "@/components/feed-view";
import { Clock, Flame, TrendingUp } from "lucide-react";
import type { FeedKind } from "@/lib/providers/types";

const FILTERS: { label: string; kind: FeedKind; icon: typeof Flame; blurb: string }[] = [
  { label: "Trending", kind: "trending", icon: TrendingUp, blurb: "What's trending in your region right now" },
  { label: "Latest", kind: "latest", icon: Clock, blurb: "Newest uploads from the last day" },
  { label: "Most Viewed", kind: "popular", icon: Flame, blurb: "Most viewed videos for your region" },
];

export function MainFeed({ onOpenApiConfig }: { onOpenApiConfig?: () => void }) {
  const [active, setActive] = useState(FILTERS[0]);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 px-4 pt-4 lg:px-6 lg:pt-6">
        {FILTERS.map((f) => (
          <Button
            key={f.kind}
            variant={active.kind === f.kind ? "default" : "outline"}
            size="sm"
            className="gap-1.5"
            onClick={() => setActive(f)}
          >
            <f.icon className="size-3.5" />
            {f.label}
          </Button>
        ))}
      </div>
      <FeedView
        key={active.kind}
        kind={active.kind}
        title="Unified Feed"
        subtitle={active.blurb}
        onOpenApiConfig={onOpenApiConfig}
      />
    </div>
  );
}
