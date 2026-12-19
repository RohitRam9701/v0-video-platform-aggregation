import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isPrivateAddress(address: string): boolean {
  const value = address.toLowerCase();
  if (value.includes(":")) {
    if (value.startsWith("::ffff:") || (value.startsWith("::") && value.includes("."))) return true;
    return value === "::" || value === "::1" || value.startsWith("fc") || value.startsWith("fd") || value.startsWith("fe8") || value.startsWith("fe9") || value.startsWith("fea") || value.startsWith("feb") || value.startsWith("ff") || value.startsWith("2001:db8:") || value.startsWith("100:");
  }
  const parts = value.split(".").map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return true;
  const [a, b, c] = parts;
  return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && (b === 168 || b === 0 || (b === 0 && c === 2))) || (a === 100 && b >= 64 && b <= 127) || (a === 198 && (b === 18 || b === 19 || b === 51 && c === 100)) || (a === 203 && b === 0 && c === 113);
}

async function assertPublicUrl(value: string): Promise<URL> {
  const url = new URL(value);
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) throw new Error("Only public HTTP or HTTPS URLs are supported.");
  if (url.port && !["80", "443"].includes(url.port)) throw new Error("Non-standard ports are not supported.");
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host === "metadata.google.internal") throw new Error("Private network addresses are not supported.");
  const literal = isIP(host);
  const addresses = literal ? [{ address: host }] : await lookup(host, { all: true, verbatim: true });
  if (!addresses.length || addresses.some((entry) => isPrivateAddress(entry.address))) throw new Error("The URL must resolve only to public internet addresses.");
  return url;
}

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
  } catch { return null; }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json() as { url?: string };
    if (!body.url || body.url.length > 2048) return NextResponse.json({ error: "Enter a valid website URL." }, { status: 400 });
    let current = await assertPublicUrl(body.url);
    let response: Response | null = null;
    for (let hop = 0; hop <= 3; hop++) {
      await assertPublicUrl(current.toString());
      response = await fetch(current, {
        redirect: "manual",
        signal: AbortSignal.timeout(12000),
        headers: { "User-Agent": "OmniVid-MasterPlayer/1.0", Accept: "text/html,video/*,application/vnd.apple.mpegurl,application/dash+xml;q=0.9,*/*;q=0.5" },
      });
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const location = response.headers.get("location");
        if (!location || hop === 3) throw new Error("The website redirected too many times.");
        await response.body?.cancel();
        current = await assertPublicUrl(new URL(location, current).toString());
        continue;
      }
      break;
    }
    if (!response?.ok) throw new Error(`The website could not be read (HTTP ${response?.status ?? "error"}).`);
    const type = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase() ?? "";
    const directMime = ["video/mp4", "video/webm", "video/ogg", "video/quicktime", "video/x-matroska"].includes(type)
      ? type
      : (!type.includes("html") && !type.includes("xhtml") ? inferDirectMime(current.toString()) : null);
    if (directMime) {
      await response.body?.cancel();
      return NextResponse.json({ kind: "video", url: current.toString(), title: current.hostname, mimeType: directMime });
    }
    if (!type.includes("html") && !type.includes("xhtml")) {
      await response.body?.cancel();
      throw new Error("This page does not expose a supported video or HTML page.");
    }
    const reader = response.body?.getReader();
    if (!reader) throw new Error("The page returned no readable content.");
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > 1_000_000) { await reader.cancel(); throw new Error("The page is too large to inspect safely."); }
      chunks.push(value);
    }
    const html = new TextDecoder().decode(Buffer.concat(chunks));
    const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/<[^>]+>/g, "").trim().slice(0, 180) || current.hostname;
    const candidates = [
      html.match(/<video[^>]+src=["']([^"']+)["']/i)?.[1],
      html.match(/<source[^>]+src=["']([^"']+)["']/i)?.[1],
      html.match(/<meta[^>]+property=["']og:video(?::url)?["'][^>]+content=["']([^"']+)["']/i)?.[1],
      html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:video(?::url)?["']/i)?.[1],
      html.match(/<meta[^>]+name=["']twitter:player:stream["'][^>]+content=["']([^"']+)["']/i)?.[1],
    ].filter(Boolean) as string[];
    for (const candidate of candidates) {
      const mediaUrl = absolute(candidate, current.toString());
      if (!mediaUrl || !/\.(mp4|webm|ogg|ogv|m4v|mov|mkv)(?:[?#].*)?$/i.test(new URL(mediaUrl).pathname)) continue;
      await assertPublicUrl(mediaUrl);
      return NextResponse.json({ kind: "video", url: mediaUrl, title });
    }
    const iframe = html.match(/<iframe[^>]+src=["']([^"']+)["']/i)?.[1];
    if (iframe) {
      const embedUrl = absolute(iframe, current.toString());
      if (embedUrl) {
        await assertPublicUrl(embedUrl);
        return NextResponse.json({ kind: "embed", url: current.toString(), embedUrl, title });
      }
    }
    throw new Error("No publicly exposed video or embeddable player was found. Some sites require sign-in, block embedding, or use protected playback.");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to resolve this page.";
    return NextResponse.json({ error: message }, { status: 422 });
  }
}
