const MAX_RESULTS_PER_ENGINE = 20;

function decodeHtml(value: string): string {
  return value
    .replace(/&amp;/gi, "&").replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&nbsp;/gi, " ")
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&#x([\da-f]+);/gi, (_, n: string) => String.fromCodePoint(parseInt(n, 16)));
}

export function plainText(html: string): string {
  return decodeHtml(html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")).trim();
}

function unwrapRedirect(href: string, base: URL): URL | null {
  try {
    let url = new URL(decodeHtml(href), base);
    const bingRedirect = url.hostname.includes("bing.com") ? url.searchParams.get("u") : null;
    if (bingRedirect?.startsWith("a1")) {
      try { url = new URL(Buffer.from(bingRedirect.slice(2), "base64").toString("utf8")); } catch { /* keep the Bing redirect URL */ }
    }
    const redirect = url.searchParams.get("url") ?? url.searchParams.get("q") ?? url.searchParams.get("uddg");
    if (redirect && (url.pathname === "/url" || url.pathname === "/redirect" || url.hostname.includes("duckduckgo.com"))) {
      try { url = new URL(redirect); } catch { /* retain the original URL */ }
    }
    if (!["http:", "https:"].includes(url.protocol)) return null;
    if (url.hostname === base.hostname || url.hostname.endsWith("." + base.hostname)) return null;
    if (/google\.[^/]+$/.test(url.hostname) && url.pathname === "/url") return null;
    return url;
  } catch { return null; }
}

export function extractSearchResultAnchors(html: string, base: URL, engineId: string): Array<{ url: string; title: string; snippet: string; publishedAt?: string }> {
  const output: Array<{ url: string; title: string; snippet: string; publishedAt?: string }> = [];
  const cleaned = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ").replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ");
  const anchors = cleaned.match(/<a\b[^>]*>[\s\S]*?<\/a>/gi) ?? [];
  for (const anchor of anchors) {
    const href = anchor.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
    const rawHref = href?.[1] ?? href?.[2] ?? href?.[3];
    if (!rawHref) continue;
    const url = unwrapRedirect(rawHref, base);
    if (!url) continue;
    const title = plainText(anchor);
    if (title.length < 12 || title.length > 260) continue;
    if (/^(cache|translate|feedback|sign in|log in|images|videos|news|maps|settings|help|privacy|terms|next|previous)$/i.test(title)) continue;
    const index = cleaned.indexOf(anchor);
    const parent = cleaned.slice(Math.max(0, index - 350), Math.min(cleaned.length, index + anchor.length + 650));
    const anchorTag = anchor.match(/^<a\b([^>]*)>/i)?.[1] ?? "";
    const anchorClass = anchorTag.match(/\bclass\s*=\s*["']([^"']+)["']/i)?.[1] ?? "";
    const hasHeading = /<h[1-4]\b/i.test(anchor);
    const hasResultMarker = /result|algo|snippet|search-result|web-result|b_algo|result__a|result-title|w-gl__result|mw-search-result/i.test(anchorClass + " " + parent.slice(0, 900));
    const engineSpecificMarker =
      engineId === "google" ? hasHeading || /MjjYud|yuRUbf/i.test(parent) :
      engineId === "bing" ? /b_algo|b_title/i.test(parent) :
      engineId.startsWith("duckduckgo") ? /result__a|result-link|results_links/i.test(anchorClass + " " + parent) :
      engineId === "wikipedia" ? /mw-search-result-heading/i.test(parent) :
      hasHeading || hasResultMarker;
    if (!engineSpecificMarker) continue;
    const snippet = plainText(parent).replace(title, "").slice(0, 420);
    const publishedAt = parent.match(/<time\b[^>]*datetime=["']([^"']+)["']/i)?.[1];
    output.push({ url: url.toString(), title, snippet, publishedAt });
    if (output.length >= MAX_RESULTS_PER_ENGINE) break;
  }
  // Search result providers often emit their result cards as JSON-LD or embedded JSON.
  if (output.length === 0 && ["wikipedia"].includes(engineId)) {
    const jsonLd = html.match(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/i);
    if (jsonLd) {
      try {
        const data = JSON.parse(jsonLd[1]);
        const items = data?.itemListElement ?? [];
        for (const entry of items.slice(0, MAX_RESULTS_PER_ENGINE)) {
          const item = entry.item ?? entry;
          if (item.url && item.name) output.push({ url: item.url, title: item.name, snippet: item.description ?? "" });
        }
      } catch { /* malformed embedded JSON is not a result */ }
    }
  }
  return output;
}

export function isVideoSearchResult(url: string, engineKind: string): boolean {
  if (engineKind === "video") return true;
  try {
    const parsed = new URL(url);
    return /(^|\.)youtube\.com$|(^|\.)youtu\.be$|(^|\.)vimeo\.com$|(^|\.)dailymotion\.com$|(^|\.)twitch\.tv$|(^|\.)odysee\.com$|(^|\.)peertube\./i.test(parsed.hostname) ||
      /\/(watch|video|videos|shorts)\//i.test(parsed.pathname);
  } catch { return false; }
}

