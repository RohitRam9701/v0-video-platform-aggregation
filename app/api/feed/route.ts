import { NextResponse } from "next/server";
import { runFeed } from "@/lib/aggregator/aggregate";
import { isFeedFilter, type FeedFilter } from "@/lib/aggregator/types";
import { DEFAULT_COUNTRY, isCountryCode, type CountryCode } from "@/lib/countries";

const PLATFORM_ID_PATTERN = /^[a-z0-9-]{1,40}$/;
const PROVIDER_ID_PATTERN = /^[a-z0-9-]{1,40}$/;
const ENV_NAME_PATTERN = /^[A-Z][A-Z0-9_]{0,59}$/;

interface FeedBody {
  filter?: string;
  country?: string;
  platform?: string;
  /** Per-profile API keys: env-var name -> key value. */
  keys?: Record<string, string>;
  /** Provider ids this profile has DISABLED (deny-list). Empty = all on. */
  disabledProviders?: string[];
}

function sanitizeKeys(keys: Record<string, string> | undefined) {
  if (!keys) return undefined;
  const overrides: Record<string, string> = {};
  for (const [envName, value] of Object.entries(keys)) {
    if (ENV_NAME_PATTERN.test(envName) && value) {
      overrides[envName] = String(value);
    }
  }
  return overrides;
}

function sanitizeDisabled(disabled: string[] | undefined) {
  if (!disabled) return undefined;
  return disabled.filter((id) => PROVIDER_ID_PATTERN.test(id));
}

// GET: backward-compatible server-env feed (no profile keys).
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

  const feed = await runFeed(filter, country, platform ?? undefined);
  return NextResponse.json(feed);
}

// POST: profile-scoped feed with per-profile API keys and provider access.
export async function POST(request: Request) {
  let body: FeedBody = {};
  if (request.body) {
    body = (await request.json()) as FeedBody;
  }
  const filterRaw = body.filter ?? "trending";
  const countryRaw = body.country ?? DEFAULT_COUNTRY;
  const platform = body.platform;

  if (!isFeedFilter(filterRaw)) {
    return NextResponse.json({ error: "Unknown feed filter" }, { status: 400 });
  }
  if (!isCountryCode(countryRaw)) {
    return NextResponse.json({ error: "Unknown country" }, { status: 400 });
  }
  if (platform && !PLATFORM_ID_PATTERN.test(platform)) {
    return NextResponse.json({ error: "Invalid platform" }, { status: 400 });
  }

  const feed = await runFeed(filterRaw, countryRaw, platform ?? undefined, {
    envOverrides: sanitizeKeys(body.keys),
    disabledProviders: sanitizeDisabled(body.disabledProviders),
  });
  return NextResponse.json(feed);
}
