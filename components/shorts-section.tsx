"use client";

import { FeedView } from "@/components/feed-view";

export function ShortsSection({ onOpenApiConfig }: { onOpenApiConfig?: () => void }) {
  return (
    <div className="h-full overflow-auto">
      <FeedView
        kind="shorts"
        title="Shorts"
        subtitle="Short vertical videos popular in your region this week"
        vertical
        onOpenApiConfig={onOpenApiConfig}
      />
    </div>
  );
}
