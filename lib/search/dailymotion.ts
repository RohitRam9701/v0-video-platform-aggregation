export interface DailyMotionVideo {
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

export interface DailyMotionSearchResult {
  videos: DailyMotionVideo[];
  error?: string;
  total?: number;
}

export async function searchDailyMotion(
  query: string,
  maxResults: number = 12
): Promise<DailyMotionSearchResult> {
  try {
    const response = await fetch(
      `https://api.dailymotion.com/videos?search=${encodeURIComponent(
        query
      )}&fields=id,title,description,thumbnail_360_url,owner.screenname,duration,created_time,stats_total_views&limit=${maxResults}&sort=relevance`
    );

    if (!response.ok) {
      return {
        videos: [],
        error: "Dailymotion search failed",
      };
    }

    const data = await response.json();

    const videos: DailyMotionVideo[] = (data.list || []).map((item: any) => ({
      id: item.id,
      title: item.title,
      description: item.description || "",
      thumbnail: item.thumbnail_360_url || "",
      creatorName: item.owner?.screenname || "Unknown Creator",
      duration: item.duration || 0,
      publishedAt: item.created_time ? new Date(item.created_time * 1000).toISOString() : "",
      viewCount: item.stats_total_views,
      url: `https://www.dailymotion.com/video/${item.id}`,
    }));

    return {
      videos,
      total: data.total,
    };
  } catch (error) {
    console.error("[v0] Dailymotion search error:", error);
    return {
      videos: [],
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}
