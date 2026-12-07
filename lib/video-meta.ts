import { lookup } from "node:dns/promises"
import { isIP } from "node:net"

export interface ParsedVideo {
  provider: string
  providerVideoId: string | null
  canonicalUrl: string
  embedUrl: string | null
}

const YT_ID = /^[\w-]{11}$/

/** Parse a user-supplied URL into a canonical, provider-aware identity. Pure, no network. */
export function parseVideoUrl(input: string): ParsedVideo | null {
  let u: URL
  try { u = new URL(input.trim()) } catch { return null }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null
  const host = u.hostname.replace(/^(www|m)\./, "").toLowerCase()
  const seg = u.pathname.split("/").filter(Boolean)

  if (host === "youtu.be" && YT_ID.test(seg[0] ?? "")) return yt(seg[0])
  if (host === "youtube.com" || host === "music.youtube.com") {
    const v = u.searchParams.get("v")
    if (u.pathname === "/watch" && v && YT_ID.test(v)) return yt(v)
    if (["shorts", "embed", "live"].includes(seg[0]) && YT_ID.test(seg[1] ?? "")) return yt(seg[1])
  }
  if (host === "dailymotion.com" && seg[0] === "video" && seg[1]) {
    const id = seg[1].split("_")[0]
    return { provider: "dailymotion", providerVideoId: id, canonicalUrl: `https://www.dailymotion.com/video/${id}`, embedUrl: `https://www.dailymotion.com/embed/video/${id}` }
  }
  if (host === "dai.ly" && seg[0]) {
    return { provider: "dailymotion", providerVideoId: seg[0], canonicalUrl: `https://www.dailymotion.com/video/${seg[0]}`, embedUrl: `https://www.dailymotion.com/embed/video/${seg[0]}` }
  }
  if (host === "vimeo.com" && /^\d+$/.test(seg[0] ?? "")) {
    return { provider: "vimeo", providerVideoId: seg[0], canonicalUrl: `https://vimeo.com/${seg[0]}`, embedUrl: `https://player.vimeo.com/video/${seg[0]}` }
  }
  if (host === "twitch.tv" && seg[0] === "videos" && /^\d+$/.test(seg[1] ?? "")) {
    return { provider: "twitch", providerVideoId: seg[1], canonicalUrl: `https://www.twitch.tv/videos/${seg[1]}`, embedUrl: `https://player.twitch.tv/?video=${seg[1]}&parent={host}` }
  }
  if (host === "archive.org" && seg[0] === "details" && /^[\w.-]+$/.test(seg[1] ?? "")) {
    return { provider: "internet-archive", providerVideoId: seg[1], canonicalUrl: `https://archive.org/details/${seg[1]}`, embedUrl: `https://archive.org/embed/${seg[1]}` }
  }
  if (host === "rutube.ru" && seg[0] === "video" && /^[0-9a-f]{32}$/i.test(seg[1] ?? "")) {
    return { provider: "rutube", providerVideoId: seg[1], canonicalUrl: `https://rutube.ru/video/${seg[1]}/`, embedUrl: `https://rutube.ru/play/embed/${seg[1]}` }
  }
  if (host === "nicovideo.jp" && seg[0] === "watch" && /^(sm|nm|so)?\d+$/.test(seg[1] ?? "")) {
    return { provider: "niconico", providerVideoId: seg[1], canonicalUrl: `https://www.nicovideo.jp/watch/${seg[1]}`, embedUrl: `https://embed.nicovideo.jp/watch/${seg[1]}` }
  }
  // Unknown site: kept as a link-only entry (no embed). Strip fragment + common trackers.
  u.hash = ""
  for (const k of [...u.searchParams.keys()]) if (/^(utm_|fbclid|gclid|si$)/.test(k)) u.searchParams.delete(k)
  return { provider: "web", providerVideoId: null, canonicalUrl: u.toString(), embedUrl: null }
}

function yt(id: string): ParsedVideo {
  return { provider: "youtube", providerVideoId: id, canonicalUrl: `https://www.youtube.com/watch?v=${id}`, embedUrl: `https://www.youtube.com/embed/${id}` }
}

export interface VideoMeta { title: string; channel: string | null; thumbnail: string | null }
export type Fetcher = (url: string, init?: RequestInit) => Promise<Response>

const OEMBED: Record<string, (url: string) => string> = {
  youtube: (u) => `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(u)}`,
  vimeo: (u) => `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(u)}`,
  dailymotion: (u) => `https://www.dailymotion.com/services/oembed?format=json&url=${encodeURIComponent(u)}`,
}

// ---- SSRF guard for fetching arbitrary user-supplied pages ----
export function isPrivateIp(ip: string): boolean {
  if (isIP(ip) === 6) {
    const l = ip.toLowerCase()
    if (l.startsWith("::ffff:")) return isPrivateIp(l.slice(7))
    return l === "::1" || l === "::" || l.startsWith("fc") || l.startsWith("fd") || l.startsWith("fe80")
  }
  const p = ip.split(".").map(Number)
  if (p.length !== 4 || p.some(Number.isNaN)) return true
  const [a, b] = p
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224
}

export async function assertPublicHttpUrl(raw: string, resolve: (h: string) => Promise<string[]> = async (h) => (await lookup(h, { all: true })).map((r) => r.address)) {
  const u = new URL(raw)
  if (u.protocol !== "https:") throw new Error("Only https URLs are allowed")
  if (u.port && u.port !== "443") throw new Error("Custom ports are not allowed")
  const h = u.hostname
  if (h === "localhost" || h.endsWith(".local") || h.endsWith(".internal")) throw new Error("Blocked host")
  const addrs = isIP(h) ? [h] : await resolve(h)
  if (!addrs.length || addrs.some(isPrivateIp)) throw new Error("Blocked host")
}

const decode = (s: string) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim()

export function parseOpenGraph(html: string): Partial<VideoMeta> {
  const meta = (prop: string) => {
    const re = new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]*>`, "i")
    const tag = html.match(re)?.[0]
    return tag?.match(/content=["']([^"']*)["']/i)?.[1]
  }
  const title = meta("og:title") ?? html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1]
  const image = meta("og:image")
  const site = meta("og:site_name")
  return { title: title ? decode(title) : undefined, thumbnail: image && /^https:\/\//i.test(image) ? decode(image) : undefined, channel: site ? decode(site) : undefined }
}

async function fetchPage(url: string, fetcher: Fetcher): Promise<string> {
  let current = url
  for (let hop = 0; hop < 3; hop++) {
    await assertPublicHttpUrl(current)
    const res = await fetcher(current, { redirect: "manual", signal: AbortSignal.timeout(5000), headers: { "user-agent": "OmniVidBot/1.0 (+metadata lookup)", accept: "text/html" } })
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location")
      if (!loc) throw new Error("Bad redirect")
      current = new URL(loc, current).toString()
      continue
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    if (!(res.headers.get("content-type") ?? "").includes("text/html")) throw new Error("Not an HTML page")
    return (await res.text()).slice(0, 512_000)
  }
  throw new Error("Too many redirects")
}

/** Best-effort metadata. Never throws: falls back to the URL host as title. */
export async function resolveMetadata(p: ParsedVideo, fetcher: Fetcher = fetch): Promise<VideoMeta> {
  const fallbackTitle = (() => { try { return new URL(p.canonicalUrl).hostname } catch { return p.canonicalUrl } })()
  try {
    const oembed = OEMBED[p.provider]
    if (oembed) {
      const res = await fetcher(oembed(p.canonicalUrl), { signal: AbortSignal.timeout(5000) })
      if (res.status === 404 || res.status === 401 || res.status === 403) throw new Error("Video unavailable or not embeddable")
      if (res.ok) {
        const j = await res.json() as { title?: string; author_name?: string; thumbnail_url?: string }
        return { title: j.title ?? fallbackTitle, channel: j.author_name ?? null, thumbnail: j.thumbnail_url ?? null }
      }
    }
    if (p.provider === "web" || !oembed) {
      const og = parseOpenGraph(await fetchPage(p.canonicalUrl, fetcher))
      return { title: og.title ?? fallbackTitle, channel: og.channel ?? null, thumbnail: og.thumbnail ?? null }
    }
  } catch (e) {
    if (e instanceof Error && e.message.startsWith("Video unavailable")) throw e
  }
  return { title: fallbackTitle, channel: null, thumbnail: null }
}
