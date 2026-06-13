import { searchYouTube, YouTubeVideo } from "./youtube";
import { searchVimeo, VimeoVideo } from "./vimeo";
import { searchDailyMotion, DailyMotionVideo } from "./dailymotion";

export type Video = YouTubeVideo | VimeoVideo | DailyMotionVideo | any;

export interface VideoSearchResult {
  youtube?: {
    videos: YouTubeVideo[];
    error?: string;
    loading?: boolean;
  };
  vimeo?: {
    videos: VimeoVideo[];
    error?: string;
    loading?: boolean;
  };
  dailymotion?: {
    videos: DailyMotionVideo[];
    error?: string;
    loading?: boolean;
  };
}

export interface CombinedSearchOptions {
  platforms?: ("youtube" | "vimeo" | "dailymotion")[];
  limit?: number;
}

export async function searchAllPlatforms(
  query: string,
  options: CombinedSearchOptions = {}
): Promise<VideoSearchResult> {
  const { platforms = ["youtube", "vimeo", "dailymotion"], limit = 12 } = options;

  const searchPromises: Promise<[string, any]>[] = [];

  if (platforms.includes("youtube")) {
    searchPromises.push(
      searchYouTube(query, limit).then((result) => ["youtube", result])
    );
  }

  if (platforms.includes("vimeo")) {
    searchPromises.push(
      searchVimeo(query, limit).then((result) => ["vimeo", result])
    );
  }

  if (platforms.includes("dailymotion")) {
    searchPromises.push(
      searchDailyMotion(query, limit).then((result) => ["dailymotion", result])
    );
  }

  const results = await Promise.all(searchPromises);

  const combined: VideoSearchResult = {};
  results.forEach(([platform, data]) => {
    combined[platform as keyof VideoSearchResult] = data;
  });

  return combined;
}

export async function searchPlatform(
  platform: "youtube" | "vimeo" | "dailymotion",
  query: string,
  limit: number = 12
) {
  switch (platform) {
    case "youtube":
      return searchYouTube(query, limit);
    case "vimeo":
      return searchVimeo(query, limit);
    case "dailymotion":
      return searchDailyMotion(query, limit);
    default:
      return { videos: [], error: "Unknown platform" };
  }
}
