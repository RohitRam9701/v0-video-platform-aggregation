import { NextResponse } from "next/server";
import { aggregateSearch, resolveRegion } from "@/lib/providers";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q")?.trim().slice(0, 100);
  if (!query) {
    return NextResponse.json({ videos: [], providers: [], error: "Missing query parameter" }, { status: 400 });
  }
  const platform = searchParams.get("platform") ?? undefined;
  const { region, source } = resolveRegion(request);

  const { videos, providers } = await aggregateSearch(query, { region }, { platform });

  return NextResponse.json(
    { query, region: { code: region.code, name: region.name, flag: region.flag }, regionSource: source, videos, providers },
    { headers: { "Cache-Control": "private, max-age=60" } },
  );
}
