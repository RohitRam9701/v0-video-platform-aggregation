import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { isCountryCode } from "@/lib/countries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Resolve coarse country-level location from trusted hosting-platform
 * geolocation headers. No browser GPS permission, IP address, or third-party
 * geolocation request is required.
 */
export async function GET() {
  const requestHeaders = await headers();
  const candidates = [
    requestHeaders.get("x-vercel-ip-country"),
    requestHeaders.get("cf-ipcountry"),
  ];
  const countryCode = candidates
    .map((value) => value?.trim().toUpperCase() ?? "")
    .find((value) => isCountryCode(value));

  return NextResponse.json(
    countryCode
      ? { detected: true, countryCode, precision: "country", source: "hosting-network" }
      : { detected: false, countryCode: null, precision: "none", source: "unavailable" },
    {
      headers: {
        "Cache-Control": "private, no-store, max-age=0",
        "Vary": "Cookie",
      },
    },
  );
}
