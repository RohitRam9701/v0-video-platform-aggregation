import { NextResponse } from "next/server";
import { runSearch } from "@/lib/aggregator/aggregate";
import { DEFAULT_COUNTRY, isCountryCode } from "@/lib/countries";

const MIN_QUERY_LENGTH = 2;
const MAX_QUERY_LENGTH = 100;
const PLATFORM_ID_PATTERN = /^[a-z0-9-]{1,40}$/;
const PROVIDER_ID_PATTERN = /^[a-z0-9-]{1,40}$/;
const ENV_NAME_PATTERN = /^[A-Z][A-Z0-9_]{0,59}$/;

interface SearchBody {
  q?: string;
  country?: string;
  platform?: string;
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

// GET: backward-compatible server-env search.
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const query = params.get("q")?.trim() ?? "";
  const country = params.get("country") ?? DEFAULT_COUNTRY;
  const platform = params.get("platform");

  if (query.length < MIN_QUERY_LENGTH || query.length > MAX_QUERY_LENGTH) {
    return NextResponse.json(
      { error: `Search needs ${MIN_QUERY_LENGTH} to ${MAX_QUERY_LENGTH} characters` },
      { status: 400 },
    );
  }
  if (!isCountryCode(country)) {
    return NextResponse.json({ error: "Unknown country" }, { status: 400 });
  }
  if (platform && !PLATFORM_ID_PATTERN.test(platform)) {
    return NextResponse.json({ error: "Invalid platform" }, { status: 400 });
  }

  const results = await runSearch(query, country, platform ?? undefined);
  return NextResponse.json(results);
}

// POST: profile-scoped search with per-profile API keys and provider access.
export async function POST(request: Request) {
  let body: SearchBody = {};
  if (request.body) {
    body = (await request.json()) as SearchBody;
  }
  const query = (body.q ?? "").trim();
  const country = body.country ?? DEFAULT_COUNTRY;
  const platform = body.platform;

  if (query.length < MIN_QUERY_LENGTH || query.length > MAX_QUERY_LENGTH) {
    return NextResponse.json(
      { error: `Search needs ${MIN_QUERY_LENGTH} to ${MAX_QUERY_LENGTH} characters` },
      { status: 400 },
    );
  }
  if (!isCountryCode(country)) {
    return NextResponse.json({ error: "Unknown country" }, { status: 400 });
  }
  if (platform && !PLATFORM_ID_PATTERN.test(platform)) {
    return NextResponse.json({ error: "Invalid platform" }, { status: 400 });
  }

  const results = await runSearch(query, country, platform ?? undefined, {
    envOverrides: sanitizeKeys(body.keys),
    disabledProviders: sanitizeDisabled(body.disabledProviders),
  });
  return NextResponse.json(results);
}
