/**
 * URL rewriting for the hidden-browser embed.
 *
 * The hidden browser renders the target page server-side and returns its HTML.
 * That HTML is then served from the app's own origin (/api/embed), so the
 * target's X-Frame-Options / frame-ancestors header no longer blocks it.
 *
 * But every URL inside the HTML (links, images, scripts, styles, form actions,
 * CSS url()s) still points at the target's origin. If served as-is, those
 * sub-resources would load directly from the target — defeating the bypass and
 * breaking relative paths. So we rewrite every such URL to route through our
 * resource proxy (/api/embed-resource?url=...), which fetches it server-side
 * from the target.
 *
 * We also strip the target's own framing/CSP meta tags from the served HTML so
 * they don't restrict the proxied document, and neutralise frame-busting
 * scripts that would try to break out of the iframe.
 */

const RESOURCE_ROUTE = "/api/embed-resource";

/** Resolve a possibly-relative URL against the target and return an absolute http(s) URL, or null. */
function resolveUrl(raw: string, base: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith("javascript:") || trimmed.startsWith("data:") || trimmed.startsWith("mailto:") || trimmed.startsWith("tel:")) {
    return null;
  }
  try {
    const resolved = new URL(trimmed, base);
    if (resolved.protocol !== "http:" && resolved.protocol !== "https:") return null;
    return resolved.toString();
  } catch {
    return null;
  }
}

/** Build the proxied URL for an absolute target URL. */
function proxied(absoluteUrl: string): string {
  return `${RESOURCE_ROUTE}?url=${encodeURIComponent(absoluteUrl)}`;
}

/**
 * Rewrite an HTML document so all target-origin URLs route through the resource
 * proxy. Strips framing/CSP meta tags and neutralises frame-busters.
 */
export function rewriteEmbedHtml(html: string, targetUrl: string): string {
  let out = html;

  // 1. Strip framing + CSP meta tags the target may have embedded.
  out = out.replace(
    /<meta\b[^>]*http-equiv=["']?(content-security-policy|x-frame-options)["']?[^>]*>/gi,
    "",
  );

  // 2. Rewrite URL-bearing attributes. Matches href/src/srcset/action/poster/
  //    formaction/data-src and rewrites each referenced URL.
  const attributePattern =
    /\b(href|src|srcset|action|poster|formaction|data-src|data-href)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/gi;
  out = out.replace(attributePattern, (match, attr: string, _full: string, dq: string, sq: string, bare: string) => {
    const raw = dq ?? sq ?? bare ?? "";
    // srcset contains multiple comma-separated candidates with descriptors.
    if (attr.toLowerCase() === "srcset") {
      const rewritten = raw
        .split(",")
        .map((part: string) => {
          const pieces = part.trim().split(/\s+/);
          const url = pieces[0];
          const resolved = resolveUrl(url, targetUrl);
          if (resolved) pieces[0] = proxied(resolved);
          return pieces.join(" ");
        })
        .join(", ");
      return `${attr}=${dq ? `"${rewritten}"` : sq ? `'${rewritten}'` : rewritten}`;
    }
    const resolved = resolveUrl(raw, targetUrl);
    if (resolved) {
      const rewritten = proxied(resolved);
      return `${attr}=${dq ? `"${rewritten}"` : sq ? `'${rewritten}'` : rewritten}`;
    }
    return match;
  });

  // 3. Rewrite CSS url(...) inside <style> blocks and inline style attributes.
  out = out.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi, (match, _q: string, raw: string) => {
    const resolved = resolveUrl(raw, targetUrl);
    if (resolved) return `url(${proxied(resolved)})`;
    return match;
  });

  // 4. Neutralise frame-busting scripts: override the common window.top /
  //    window.self / window.parent comparisons so the page stays framed.
  const antiFrameBust = `<script>(function(){try{Object.defineProperty(window,'top',{get:function(){return window;},configurable:true});Object.defineProperty(window,'parent',{get:function(){return window;},configurable:true});Object.defineProperty(window,'self',{get:function(){return window;},configurable:true});}catch(e){}})();</script>`;
  if (/<head[^>]*>/i.test(out)) {
    out = out.replace(/<head[^>]*>/i, (m) => `${m}${antiFrameBust}`);
  } else if (/<html[^>]*>/i.test(out)) {
    out = out.replace(/<html[^>]*>/i, (m) => `${m}${antiFrameBust}`);
  } else {
    out = `${antiFrameBust}${out}`;
  }

  return out;
}
