import { ProviderError, requestJson } from "../http";
import type { FeedFilter, MediaItem } from "../types";
import { kindFor, toCount } from "../utils";
import type { Provider } from "./base";

const API_URL = "https://api.na-backend.odysee.com/api/v1/proxy?m=claim_search";

interface OdyseeClaim {
  claim_id: string;
  name: string;
  canonical_url?: string;
  timestamp?: number;
  value?: {
    title?: string;
    tags?: string[];
    thumbnail?: { url?: string };
    video?: { duration?: number };
    release_time?: string;
  };
  signing_channel?: { name?: string };
}

interface OdyseeResponse {
  result?: { items?: OdyseeClaim[] };
  error?: { message?: string };
}

/** Builds Odysee's official embed iframe URL from a claim's name and id. */
export function odyseeEmbedUrl(name: string, claimId: string): string {
  return `https://odysee.com/$/embed/${encodeURIComponent(name)}/${claimId}`;
}

function toMediaItem(claim: OdyseeClaim): MediaItem | null {
  if (claim.value?.tags?.includes("mature")) return null;
  const durationSeconds = claim.value?.video?.duration;
  const slug = claim.canonical_url?.replace(/^lbry:\/\//, "") ?? `${claim.name}:${claim.claim_id}`;
  return {
    id: `odysee:${claim.claim_id}`,
    platformId: "odysee",
    title: claim.value?.title ?? claim.name,
    creator: claim.signing_channel?.name ?? "Odysee",
    url: `https://odysee.com/${slug}`,
    thumbnail: claim.value?.thumbnail?.url,
    embedUrl: odyseeEmbedUrl(claim.name, claim.claim_id),
    description: claim.value?.tags ? claim.value.tags.join(" ") : undefined,
    tags: claim.value?.tags?.length ? claim.value.tags : undefined,
    durationSeconds,
    publishedAt: toCount(claim.timestamp)
      ? new Date(Number(claim.timestamp) * 1000).toISOString()
      : undefined,
    isLive: false,
    kind: kindFor(durationSeconds),
  };
}

async function claimSearch(params: Record<string, unknown>): Promise<MediaItem[]> {
  const data = await requestJson<OdyseeResponse>(API_URL, {
    method: "POST",
    body: JSON.stringify({
      method: "claim_search",
      params: {
        page_size: 30,
        claim_type: ["stream"],
        stream_types: ["video"],
        no_totals: true,
        ...params,
      },
    }),
    revalidate: 900,
  });
  if (data.error) throw new ProviderError(data.error.message ?? "Odysee error");
  return (data.result?.items ?? []).flatMap((claim) => {
    const item = toMediaItem(claim);
    return item ? [item] : [];
  });
}

function orderFor(filter: FeedFilter): string[] | undefined {
  switch (filter) {
    case "trending":
      return ["trending_group", "trending_mixed"];
    case "latest":
      return ["release_time"];
    case "popular":
      return ["effective_amount"];
    default:
      return undefined;
  }
}

export const odyseeProvider: Provider = {
  id: "odysee",
  name: "Odysee",
  requiredEnv: [],
  feeds: ["trending", "latest", "popular"],
  countries: ["WORLD"],
  fetchFeed: async (filter) => {
    const order = orderFor(filter);
    return order ? claimSearch({ order_by: order }) : [];
  },
  fetchSearch: (query) => claimSearch({ text: query }),
};
