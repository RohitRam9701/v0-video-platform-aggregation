import { apiKeyManager, DEMO_API_KEYS } from "@/lib/api-keys";

export interface YouTubeVideo {
  id: string;
  title: string;
  description: string;
  thumbnail: string;
  channelTitle: string;
  publishedAt: string;
  viewCount?: string;
  duration?: string;
  url: string;
}

export interface YouTubeSearchResult {
  videos: YouTubeVideo[];
  error?: string;
  total?: number;
}

export async function searchYouTube(
  query: string,
  maxResults: number = 12
): Promise<YouTubeSearchResult> {
  try {
    const apiKey = apiKeyManager.getKey("youtube") || DEMO_API_KEYS.youtube;

    if (!apiKey) {
      return { videos: [], error: "YouTube API key not configured" };
    }

    const response = await fetch(
      `https://www.googleapis.com/youtube/v3/search?part=snippet&q=${encodeURIComponent(
        query
      )}&maxResults=${maxResults}&type=video&key=${apiKey}`
    );

    if (!response.ok) {
      const error = await response.json();
      return {
        videos: [],
        error: error.error?.message || "YouTube search failed",
      };
    }

    const data = await response.json();

    const videos: YouTubeVideo[] = (data.items || [])
      .filter((item: any) => item.id.videoId)
      .map((item: any) => ({
        id: item.id.videoId,
        title: item.snippet.title,
        description: item.snippet.description,
        thumbnail:
          item.snippet.thumbnails?.high?.url ||
          item.snippet.thumbnails?.default?.url ||
          "",
        channelTitle: item.snippet.channelTitle,
        publishedAt: item.snippet.publishedAt,
        url: `https://youtube.com/watch?v=${item.id.videoId}`,
      }));

    return {
      videos,
      total: data.pageInfo?.totalResults,
    };
  } catch (error) {
    console.error("[v0] YouTube search error:", error);
    return {
      videos: [],
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

export async function getYouTubeVideoDetails(
  videoId: string
): Promise<YouTubeVideo | null> {
  try {
    const apiKey = apiKeyManager.getKey("youtube") || DEMO_API_KEYS.youtube;

    if (!apiKey) return null;

    const response = await fetch(
      `https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics,contentDetails&id=${videoId}&key=${apiKey}`
    );

    if (!response.ok) return null;

    const data = await response.json();
    const item = data.items?.[0];

    if (!item) return null;

    return {
      id: videoId,
      title: item.snippet.title,
      description: item.snippet.description,
      thumbnail:
        item.snippet.thumbnails?.high?.url ||
        item.snippet.thumbnails?.default?.url ||
        "",
      channelTitle: item.snippet.channelTitle,
      publishedAt: item.snippet.publishedAt,
      viewCount: item.statistics?.viewCount,
      duration: item.contentDetails?.duration,
      url: `https://youtube.com/watch?v=${videoId}`,
    };
  } catch (error) {
    console.error("[v0] YouTube video details error:", error);
    return null;
  }
}
