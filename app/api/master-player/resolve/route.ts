import { NextRequest, NextResponse } from "next/server";
import { requestPinnedPublicUrl, resolvePublicUrl } from "@/lib/master-player-security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function inferDirectMime(value: string): string | null {
  const path = new URL(value).pathname.toLowerCase();
  if (path.endsWith(".mp4") || path.endsWith(".m4v")) return "video/mp4";
  if (path.endsWith(".webm")) return "video/webm";
  if (path.endsWith(".ogg") || path.endsWith(".ogv")) return "video/ogg";
  if (path.endsWith(".mov")) return "video/quicktime";
  if (path.endsWith(".mkv")) return "video/x-matroska";
  return null;
}

function absolute(value: string, base: string): string | null {
  try {
    const result = new URL(value.replace(/&amp;/g, "&").replace(/&#x2F;/g, "/"), base);
    if (result.protocol !== "https:" && result.protocol !== "http:") return null;
    return result.toString();
  } catch {
    return null;
  }
}

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();
    if (rawBody.length > 4096) return NextResponse.json({ error: "Request is too large." }, { status: 413 });
    let body: unknown;
    try {
      body = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ error: "Enter a valid website URL." }, { status: 400 });
    }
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
    const directMime = ["video/mp4", "video/webm", "video/ogg", "video/quicktime", "video/x-matroska"].includes(type)
      ? type
      : (!type.includes("html") && !type.includes("xhtml") ? inferDirectMime(target.url.toString()) : null);
    if (directMime) {
      await response.body?.cancel();
      return NextResponse.json({ kind: "video", url: target.url.toString(), title: target.url.hostname, mimeType: directMime });
    }
    if (!type.includes("html") && !type.includes("xhtml")) {
      await response.body?.cancel();
      throw new Error("This page does not expose a supported video or HTML page.");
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
    const candidates = [
      html.match(/<video[^>]+src=["']([^"']+)["']/i)?.[1],
      html.match(/<source[^>]+src=["']([^"']+)["']/i)?.[1],
      html.match(/<meta[^>]+property=["']og:video(?::url)?["'][^>]+content=["']([^"']+)["']/i)?.[1],
      html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:video(?::url)?["']/i)?.[1],
      html.match(/<meta[^>]+name=["']twitter:player:stream["'][^>]+content=["']([^"']+)["']/i)?.[1],
    ].filter(Boolean) as string[];

    for (const candidate of candidates) {
      const mediaUrl = absolute(candidate, target.url.toString());
      if (!mediaUrl || !/\.(mp4|webm|ogg|ogv|m4v|mov|mkv)(?:[?#].*)?$/i.test(new URL(mediaUrl).pathname)) continue;
      await resolvePublicUrl(mediaUrl);
      return NextResponse.json({ kind: "video", url: mediaUrl, title });
    }

    const iframe = html.match(/<iframe[^>]+src=["']([^"']+)["']/i)?.[1];
    if (iframe) {
      const embedUrl = absolute(iframe, target.url.toString());
      if (embedUrl) {
        await resolvePublicUrl(embedUrl);
        return NextResponse.json({ kind: "embed", url: target.url.toString(), embedUrl, title });
      }
    }
    throw new Error("No publicly exposed video or embeddable player was found. Some sites require sign-in, block embedding, or use protected playback.");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to resolve this page.";
    return NextResponse.json({ error: message }, { status: 422 });
  }
}
