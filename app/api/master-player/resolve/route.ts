import { NextRequest, NextResponse } from "next/server";
import { requestPinnedPublicUrl, resolvePublicUrl } from "@/lib/master-player-security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DIRECT_TYPES = new Set(["video/mp4", "video/webm", "video/ogg", "video/quicktime", "video/x-matroska"]);

function absolute(value: string, base: string): string | null {
  try {
    const result = new URL(value.replace(/&amp;/g, "&").replace(/&#x2F;/g, "/").replace(/&quot;/g, '"'), base);
    if (result.protocol !== "https:" && result.protocol !== "http:") return null;
    return result.toString();
  } catch {
    return null;
  }
}

function directMime(value: string, contentType = ""): string | null {
  const type = contentType.split(";")[0].trim().toLowerCase();
  if (DIRECT_TYPES.has(type)) return type;
  const path = new URL(value).pathname.toLowerCase();
  if (/\.(mp4|m4v)$/.test(path)) return "video/mp4";
  if (/\.webm$/.test(path)) return "video/webm";
  if (/\.(ogg|ogv)$/.test(path)) return "video/ogg";
  if (/\.mov$/.test(path)) return "video/quicktime";
  if (/\.mkv$/.test(path)) return "video/x-matroska";
  return null;
}

function collectCandidates(html: string): string[] {
  const values: string[] = [];
  const add = (value?: string | null) => { if (value && !values.includes(value)) values.push(value); };
  for (const match of html.matchAll(/<(?:video|source)\b[^>]*?\bsrc\s*=\s*["']([^"']+)["']/gi)) add(match[1]);
  for (const match of html.matchAll(/<meta\b[^>]*(?:property|name)\s*=\s*["'](?:og:video(?::url)?|twitter:player:stream)["'][^>]*\bcontent\s*=\s*["']([^"']+)["'][^>]*>/gi)) add(match[1]);
  for (const match of html.matchAll(/<meta\b[^>]*\bcontent\s*=\s*["']([^"']+)["'][^>]*(?:property|name)\s*=\s*["'](?:og:video(?::url)?|twitter:player:stream)["'][^>]*>/gi)) add(match[1]);
  for (const match of html.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const data = JSON.parse(match[1]);
      const visit = (value: unknown) => {
        if (!value || typeof value !== "object") return;
        if (Array.isArray(value)) { value.forEach(visit); return; }
        const record = value as Record<string, unknown>;
        if (typeof record.contentUrl === "string") add(record.contentUrl);
        if (typeof record.encodingUrl === "string") add(record.encodingUrl);
        if (record["@graph"]) visit(record["@graph"]);
      };
      visit(data);
    } catch { /* Ignore malformed third-party structured data. */ }
  }
  return values;
}

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();
    if (rawBody.length > 4096) return NextResponse.json({ error: "Request is too large." }, { status: 413 });
    let body: unknown;
    try { body = JSON.parse(rawBody); }
    catch { return NextResponse.json({ error: "Enter a valid website URL." }, { status: 400 }); }
    const inputUrl = body && typeof body === "object" ? (body as { url?: unknown }).url : undefined;
    if (typeof inputUrl !== "string" || !inputUrl.trim() || inputUrl.length > 2048) {
      return NextResponse.json({ error: "Enter a valid website URL." }, { status: 400 });
    }

    let target = await resolvePublicUrl(inputUrl);
    let response: Response | null = null;
    for (let hop = 0; hop <= 3; hop++) {
      response = await requestPinnedPublicUrl(target);
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const location = response.headers.get("location");
        await response.body?.cancel();
        if (!location || hop === 3) throw new Error("The website redirected too many times.");
        target = await resolvePublicUrl(new URL(location, target.url).toString());
        continue;
      }
      break;
    }

    if (!response?.ok) {
      await response?.body?.cancel();
      throw new Error(`The website could not be read (HTTP ${response?.status ?? "error"}).`);
    }
    const type = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase() ?? "";
    const mime = directMime(target.url.toString(), type);
    if (mime) {
      await response.body?.cancel();
      return NextResponse.json({ kind: "video", url: target.url.toString(), title: target.url.hostname, mimeType: mime });
    }
    if (!type.includes("html") && !type.includes("xhtml")) {
      await response.body?.cancel();
      if (/mpegurl|dash\+xml|\.m3u8|\.mpd/i.test(type + " " + target.url.pathname)) {
        throw new Error("This source uses HLS or DASH streaming. A compatible native stream adapter is not configured, so it cannot be played or downloaded here yet.");
      }
      throw new Error("This page does not expose a supported direct video file or HTML page.");
    }

    const declaredLength = Number(response.headers.get("content-length"));
    if (Number.isFinite(declaredLength) && declaredLength > 1_000_000) {
      await response.body?.cancel();
      throw new Error("The page is too large to inspect safely.");
    }
    const reader = response.body?.getReader();
    if (!reader) throw new Error("The page returned no readable content.");
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > 1_000_000) {
        await reader.cancel();
        throw new Error("The page is too large to inspect safely.");
      }
      chunks.push(value);
    }
    const html = new TextDecoder().decode(Buffer.concat(chunks));
    const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/<[^>]+>/g, "").trim().slice(0, 180) || target.url.hostname;

    for (const candidate of collectCandidates(html)) {
      const mediaUrl = absolute(candidate, target.url.toString());
      if (!mediaUrl) continue;
      const mediaTarget = await resolvePublicUrl(mediaUrl);
      const mediaResponse = await requestPinnedPublicUrl(mediaTarget);
      const mediaType = mediaResponse.headers.get("content-type")?.split(";")[0].trim().toLowerCase() ?? "";
      const resolvedMime = directMime(mediaUrl, mediaType);
      await mediaResponse.body?.cancel();
      if (mediaResponse.ok && resolvedMime) {
        return NextResponse.json({ kind: "video", url: mediaUrl, title, mimeType: resolvedMime });
      }
    }
    throw new Error("No directly accessible MP4, WebM, Ogg, MOV, or MKV source was found. Embedded players, DRM, paywalls, and sign-in restrictions are not bypassed.");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to resolve this page.";
    return NextResponse.json({ error: message }, { status: 422 });
  }
}
