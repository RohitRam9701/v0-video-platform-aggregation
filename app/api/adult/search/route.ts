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
