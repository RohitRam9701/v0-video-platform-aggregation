"use client";

import { FeedView } from "@/components/feed-view";

export function LiveSection({ onOpenApiConfig }: { onOpenApiConfig?: () => void }) {
  return (
    <div className="h-full overflow-auto">
      <FeedView
        kind="live"
        title="Live Now"
        subtitle="Live streams in your region's languages, sorted by viewers"
        onOpenApiConfig={onOpenApiConfig}
      />
    </div>
  );
}
