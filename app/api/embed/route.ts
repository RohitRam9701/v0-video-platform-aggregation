import { NextRequest, NextResponse } from "next/server";
import { renderPageHtml } from "@/lib/hidden-browser";
import { rewriteEmbedHtml } from "@/lib/embed-rewrite";

/**
 * Hidden-browser embed route — the "browser in browser".
 *
 * Renders a target website in the server-side hidden browser and returns the
 * rendered HTML from the app's own origin, so the target's X-Frame-Options /
 * frame-ancestors header no longer blocks it. URLs are rewritten to route
 * sub-resources through /api/embed-resource.
 *
 * Graceful fallback: if the hidden browser can't run on this host, we redirect
 * the iframe to the site directly (the plain-embed behaviour) so the app never
 * breaks. The browser engine itself is never exposed to the user.
 */
export async function GET(request: NextRequest) {
  const targetUrl = request.nextUrl.searchParams.get("url");
  if (!targetUrl) {
    return NextResponse.json({ error: "Missing url" }, { status: 400 });
  }

  // Only proxy http(s) targets.
  let parsed: URL;
  try {
    parsed = new URL(targetUrl);
  } catch {
    return NextResponse.json({ error: "Invalid url" }, { status: 400 });
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return NextResponse.json({ error: "Unsupported protocol" }, { status: 400 });
  }

  const html = await renderPageHtml(parsed.toString());

  if (html) {
    const rewritten = rewriteEmbedHtml(html, parsed.toString());
    return new NextResponse(rewritten, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        // The served document is on our origin; do not re-apply framing limits.
        "X-Frame-Options": "ALLOWALL",
        "Cache-Control": "no-store",
      },
    });
  }

  // Hidden browser unavailable (or the page couldn't render) — fall back to a
  // direct navigation so the iframe still loads the site (subject to its own
  // framing policy, i.e. the standard embed behaviour).
  return NextResponse.redirect(parsed, { status: 302 });
}
