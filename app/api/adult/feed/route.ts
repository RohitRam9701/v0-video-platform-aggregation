import { NextResponse } from "next/server";
import { runFeed } from "@/lib/aggregator/aggregate";
import { ADULT_PROVIDERS } from "@/lib/aggregator/adult-providers";
import { isFeedFilter, type FeedFilter } from "@/lib/aggregator/types";
import { DEFAULT_COUNTRY, isCountryCode, type CountryCode } from "@/lib/countries";

const PLATFORM_ID_PATTERN = /^[a-z0-9-]{1,40}$/;

/**
 * Adult Mode feed — serves ONLY adult-site videos. Kept separate from
 * /api/feed so adult content never appears in the normal OmniVid feeds.
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const filter = (params.get("filter") ?? "trending") as FeedFilter;
  const country = (params.get("country") ?? DEFAULT_COUNTRY) as CountryCode;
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

  const feed = await runFeed(filter, country, platform ?? undefined, {
    providers: ADULT_PROVIDERS,
  });
  return NextResponse.json(feed);
}
