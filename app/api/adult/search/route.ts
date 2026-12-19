import { NextResponse } from "next/server";
import { runSearch } from "@/lib/aggregator/aggregate";
import { ADULT_PROVIDERS } from "@/lib/aggregator/adult-providers";
import { PROVIDERS } from "@/lib/aggregator/providers/index";
import { DEFAULT_COUNTRY, isCountryCode } from "@/lib/countries";

const MIN_QUERY_LENGTH = 2;
const MAX_QUERY_LENGTH = 100;
const PLATFORM_ID_PATTERN = /^[a-z0-9-]{1,40}$/;

/**
 * Unrestricted search — searches mainstream and additional sources together.
 * It remains separate from Normal Mode search and is called only in the gated experience.
 */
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

  const results = await runSearch(query, country, platform ?? undefined, {
    providers: [...PROVIDERS, ...ADULT_PROVIDERS],
  });
  return NextResponse.json(results);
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
  const body = await request.json() as { q?: string; country?: string; platform?: string; keys?: Record<string, string>; disabledProviders?: string[] };
  const query = (body.q ?? "").trim();
  const country = body.country ?? DEFAULT_COUNTRY;
  if (query.length < MIN_QUERY_LENGTH || query.length > MAX_QUERY_LENGTH) return NextResponse.json({ error: "Invalid search query length" }, { status: 400 });
  if (!isCountryCode(country)) return NextResponse.json({ error: "Unknown country" }, { status: 400 });
  if (body.platform && !PLATFORM_ID_PATTERN.test(body.platform)) return NextResponse.json({ error: "Invalid platform" }, { status: 400 });
  const result = await runSearch(query, country, body.platform, { providers: [...PROVIDERS, ...ADULT_PROVIDERS], envOverrides: cleanKeys(body.keys), disabledProviders: cleanDisabled(body.disabledProviders) });
  return NextResponse.json(result);
}
