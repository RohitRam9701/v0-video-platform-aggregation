import { NextResponse } from "next/server";
import {
  fetchTrendingVideos,
  FALLBACK_FEED_VIDEOS,
  type Video,
} from "@/lib/video-api";

export const revalidate = 300; // cache for 5 minutes

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const filter = searchParams.get("filter") ?? "trending";

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  let videos: Video[] = [];
  try {
    if (filter === "trending" || filter === "foryou" || filter === "latest") {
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
