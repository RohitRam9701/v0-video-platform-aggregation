import { NextResponse } from "next/server";
import { runFeed } from "@/lib/aggregator/aggregate";
import { ADULT_PROVIDERS } from "@/lib/aggregator/adult-providers";
import { PROVIDERS } from "@/lib/aggregator/providers/index";
import { isFeedFilter, type FeedFilter } from "@/lib/aggregator/types";
import { DEFAULT_COUNTRY, isCountryCode, type CountryCode } from "@/lib/countries";

const PLATFORM_ID_PATTERN = /^[a-z0-9-]{1,40}$/;

/**
 * Unrestricted feed — combines mainstream providers and additional sources.
 * This route is called only from the separately gated Unrestricted experience.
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
    providers: [...PROVIDERS, ...ADULT_PROVIDERS],
  });
  return NextResponse.json(feed);
}

const PROVIDER_ID_PATTERN = /^[a-z0-9-]{1,40}$/;
const ENV_NAME_PATTERN = /^[A-Z][A-Z0-9_]{0,59}$/;
function cleanKeys(keys?: Record<string, string>) {
  const result: Record<string, string> = {};
  for (const [name, value] of Object.entries(keys ?? {})) if (ENV_NAME_PATTERN.test(name) && typeof value === "string" && value) result[name] = value;
  return result;
}
function cleanDisabled(ids?: string[]) { return (ids ?? []).filter((id) => PROVIDER_ID_PATTERN.test(id)); }
export async function POST(request: Request) {
  const body = await request.json() as { filter?: string; country?: string; platform?: string; keys?: Record<string, string>; disabledProviders?: string[] };
  const filter = (body.filter ?? "trending") as FeedFilter;
  const country = (body.country ?? DEFAULT_COUNTRY) as CountryCode;
  if (!isFeedFilter(filter)) return NextResponse.json({ error: "Unknown feed filter" }, { status: 400 });
  if (!isCountryCode(country)) return NextResponse.json({ error: "Unknown country" }, { status: 400 });
  if (body.platform && !PLATFORM_ID_PATTERN.test(body.platform)) return NextResponse.json({ error: "Invalid platform" }, { status: 400 });
  const result = await runFeed(filter, country, body.platform, { providers: [...PROVIDERS, ...ADULT_PROVIDERS], envOverrides: cleanKeys(body.keys), disabledProviders: cleanDisabled(body.disabledProviders) });
  return NextResponse.json(result);
}
