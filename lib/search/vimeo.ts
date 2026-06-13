import { apiKeyManager } from "@/lib/api-keys";

export interface VimeoVideo {
  id: string;
  title: string;
  description: string;
  thumbnail: string;
  creatorName: string;
  duration: number;
  publishedAt: string;
  viewCount?: number;
  url: string;
}

export interface VimeoSearchResult {
  videos: VimeoVideo[];
  error?: string;
  total?: number;
}

export async function searchVimeo(
  query: string,
  maxResults: number = 12
): Promise<VimeoSearchResult> {
  try {
    const accessToken = apiKeyManager.getKey("vimeo");

    if (!accessToken) {
      return {
        videos: [],
        error: "Vimeo API token not configured",
      };
    }

    const response = await fetch(
      `https://api.vimeo.com/videos?query=${encodeURIComponent(
        query
      )}&per_page=${maxResults}&sort=relevant`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: "application/vnd.vimeo.*+json;version=3.4",
        },
      }
    );

    if (!response.ok) {
      const error = await response.json();
      return {
        videos: [],
        error: error.error || "Vimeo search failed",
      };
    }

    const data = await response.json();

    const videos: VimeoVideo[] = (data.data || []).map((item: any) => ({
      id: item.uri.split("/").pop(),
      title: item.name,
      description: item.description || "",
      thumbnail:
        item.pictures?.sizes?.[item.pictures.sizes.length - 1]?.link || "",
      creatorName: item.user?.name || "Unknown Creator",
      duration: item.duration || 0,
      publishedAt: item.created_time || "",
      viewCount: item.stats?.plays,
      url: item.link,
    }));

    return {
      videos,
      total: data.total,
    };
  } catch (error) {
    console.error("[v0] Vimeo search error:", error);
    return {
      videos: [],
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}
