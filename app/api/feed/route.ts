import { NextResponse } from "next/server";
import { aggregateFeed, resolveRegion, type FeedKind } from "@/lib/providers";

const KINDS: FeedKind[] = ["trending", "latest", "popular", "shorts", "live"];

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const kindParam = searchParams.get("kind") ?? "trending";
  const kind = (KINDS.includes(kindParam as FeedKind) ? kindParam : "trending") as FeedKind;
  const platform = searchParams.get("platform") ?? undefined;
  const { region, source } = resolveRegion(request);

  const { videos, providers } = await aggregateFeed(kind, { region }, { platform });

  return NextResponse.json(
    { kind, region: { code: region.code, name: region.name, flag: region.flag }, regionSource: source, videos, providers },
    { headers: { "Cache-Control": "private, max-age=60" } },
  );
}
