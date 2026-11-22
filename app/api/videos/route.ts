import { NextResponse } from "next/server";
import {
  fetchTrendingVideos,
  fetchPopularVideos,
  fetchLatestVideos,
  FALLBACK_FEED_VIDEOS,
  type Video,
} from "@/lib/video-api";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const filter = searchParams.get("filter") ?? "trending";

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  let videos: Video[] = [];
  try {
    if (filter === "popular") {
      videos = await fetchPopularVideos(controller.signal);
    } else if (filter === "latest") {
      videos = await fetchLatestVideos(controller.signal);
    } else if (filter === "trending" || filter === "foryou") {
      videos = await fetchTrendingVideos(controller.signal);
    }
  } catch {
    // fall through to fallback
  } finally {
    clearTimeout(timeout);
  }

  const usedFallback = videos.length === 0;
  if (usedFallback) {
    videos = FALLBACK_FEED_VIDEOS;
  }

  return NextResponse.json({ videos, source: usedFallback ? "fallback" : "live" });
}
