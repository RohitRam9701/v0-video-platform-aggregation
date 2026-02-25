import { NextResponse } from "next/server";
import {
  searchAllPlatforms,
  type Video,
} from "@/lib/video-api";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q")?.trim();

  if (!query) {
    return NextResponse.json({ videos: [], error: "Missing query parameter" }, { status: 400 });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  let videos: Video[] = [];
  try {
    videos = await searchAllPlatforms(query, controller.signal);
  } catch {
    // empty results on failure
  } finally {
    clearTimeout(timeout);
  }

  return NextResponse.json({ videos, query });
}
