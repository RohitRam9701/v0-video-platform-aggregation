import { NextRequest, NextResponse } from "next/server";

/** Headers we strip so proxied sub-resources don't carry the target's
 *  framing / content-security restrictions onto our origin. */
const STRIP_HEADERS = [
  "x-frame-options",
  "content-security-policy",
  "content-security-policy-report-only",
  "cross-origin-opener-policy",
  "cross-origin-resource-policy",
  "strict-transport-security",
];

/**
 * Resource proxy for the hidden-browser embed.
 *
 * Fetches a sub-resource (script, style, image, font, etc.) from the target
 * site server-side and re-serves it from the app's origin, stripping the
 * target's security headers. This lets the proxied page's assets load without
 * carrying the target's framing/CSP restrictions.
 *
 * Server-only: performs the outbound fetch, never runs in the browser bundle.
 */
export async function GET(request: NextRequest) {
  const targetUrl = request.nextUrl.searchParams.get("url");
  if (!targetUrl) {
    return NextResponse.json({ error: "Missing url" }, { status: 400 });
  }

  let parsed: URL;
  try {
    parsed = new URL(targetUrl);
  } catch {
    return NextResponse.json({ error: "Invalid url" }, { status: 400 });
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return NextResponse.json({ error: "Unsupported protocol" }, { status: 400 });
  }

  try {
    const upstream = await fetch(parsed.toString(), {
      headers: { "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36" },
      // Don't forward the user's cookies/credentials to the target.
      credentials: "omit",
      redirect: "follow",
    });

    const body = Buffer.from(await upstream.arrayBuffer());
    const headers = new Headers();
    for (const [key, value] of upstream.headers.entries()) {
      if (STRIP_HEADERS.includes(key.toLowerCase())) continue;
      // Drop CORS/origin headers that would conflict with serving from our origin.
      if (key.toLowerCase() === "access-control-allow-origin") continue;
      headers.set(key, value);
    }
    headers.set("Cache-Control", "public, max-age=3600");

    return new NextResponse(body, {
      status: upstream.status,
      headers,
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to fetch resource" },
      { status: 502 },
    );
  }
}
