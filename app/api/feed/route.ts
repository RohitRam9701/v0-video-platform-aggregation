import { NextResponse } from "next/server";
import { runFeed } from "@/lib/aggregator/aggregate";
import { isFeedFilter } from "@/lib/aggregator/types";
import { DEFAULT_COUNTRY, isCountryCode } from "@/lib/countries";

const PLATFORM_ID_PATTERN = /^[a-z0-9-]{1,40}$/;

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const filter = params.get("filter") ?? "trending";
  const country = params.get("country") ?? DEFAULT_COUNTRY;
  const platform = params.get("platform");

  if (!isFeedFilter(filter)) {
    return NextResponse.json({ error: "Unknown feed filter" }, { status: 400 });
  }
  if (!isCountryCode(country)) {
    return NextResponse.json({ error: "Unknown country" }, { status: 400 });
  }
  if (platform && !PLATFORM_ID_PATTERN.test(platform)) {
    return NextResponse.json({ error: "Invalid platform" }, { status: 400 });
  }

  const feed = await runFeed(filter, country, platform ?? undefined);
  return NextResponse.json(feed);
}
