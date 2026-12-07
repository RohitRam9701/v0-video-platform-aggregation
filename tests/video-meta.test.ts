import { describe, it, expect } from "vitest"
import { parseVideoUrl, isPrivateIp, assertPublicHttpUrl, parseOpenGraph, resolveMetadata } from "../lib/video-meta"

describe("parseVideoUrl", () => {
  it.each([
    ["https://youtu.be/dQw4w9WgXcQ?si=x", "youtube", "dQw4w9WgXcQ"],
    ["https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=1", "youtube", "dQw4w9WgXcQ"],
    ["https://m.youtube.com/shorts/dQw4w9WgXcQ", "youtube", "dQw4w9WgXcQ"],
    ["https://www.dailymotion.com/video/x8abc12_title", "dailymotion", "x8abc12"],
    ["https://vimeo.com/76979871", "vimeo", "76979871"],
    ["https://www.twitch.tv/videos/123456", "twitch", "123456"],
    ["https://archive.org/details/Popeye_forPresident", "internet-archive", "Popeye_forPresident"],
  ])("%s", (url, provider, id) => {
    const p = parseVideoUrl(url)!
    expect(p.provider).toBe(provider); expect(p.providerVideoId).toBe(id)
  })
  it("unknown https site is link-only with trackers stripped", () => {
    const p = parseVideoUrl("https://example.com/v/1?utm_source=a&x=1#frag")!
    expect(p).toMatchObject({ provider: "web", embedUrl: null, canonicalUrl: "https://example.com/v/1?x=1" })
  })
  it.each(["", "not a url", "javascript:alert(1)", "ftp://x.com/a", "https://youtube.com/watch?v=short"])("rejects/handles %s", (u) => {
    const p = parseVideoUrl(u)
    if (u.startsWith("https://youtube.com")) expect(p?.provider).toBe("web"); else expect(p).toBeNull()
  })
})

describe("SSRF guard", () => {
  it("flags private ranges", () => {
    for (const ip of ["127.0.0.1", "10.0.0.5", "192.168.1.1", "172.16.0.1", "169.254.169.254", "::1", "fd00::1", "::ffff:127.0.0.1", "100.64.0.1"]) expect(isPrivateIp(ip)).toBe(true)
    for (const ip of ["8.8.8.8", "1.1.1.1", "2606:4700::1111"]) expect(isPrivateIp(ip)).toBe(false)
  })
  it("blocks bad urls", async () => {
    const pub = async () => ["93.184.216.34"]
    await expect(assertPublicHttpUrl("http://example.com", pub)).rejects.toThrow(/https/)
    await expect(assertPublicHttpUrl("https://localhost/x", pub)).rejects.toThrow()
    await expect(assertPublicHttpUrl("https://127.0.0.1/x", pub)).rejects.toThrow()
    await expect(assertPublicHttpUrl("https://evil.com/x", async () => ["10.0.0.1"])).rejects.toThrow()
    await expect(assertPublicHttpUrl("https://example.com:8443/x", pub)).rejects.toThrow()
    await expect(assertPublicHttpUrl("https://example.com/x", pub)).resolves.toBeUndefined()
  })
})

describe("metadata", () => {
  it("parses OpenGraph", () => {
    expect(parseOpenGraph('<head><meta property="og:title" content="A &amp; B"><meta property="og:image" content="https://i/x.jpg"></head>')).toMatchObject({ title: "A & B", thumbnail: "https://i/x.jpg" })
  })
  it("uses oEmbed for known providers", async () => {
    const f = async () => new Response(JSON.stringify({ title: "Hello", author_name: "Auth", thumbnail_url: "https://t/x.jpg" }), { status: 200 })
    expect(await resolveMetadata(parseVideoUrl("https://youtu.be/dQw4w9WgXcQ")!, f)).toEqual({ title: "Hello", channel: "Auth", thumbnail: "https://t/x.jpg" })
  })
  it("reports unavailable videos and falls back on network failure", async () => {
    const p = parseVideoUrl("https://youtu.be/dQw4w9WgXcQ")!
    await expect(resolveMetadata(p, async () => new Response("", { status: 404 }))).rejects.toThrow(/unavailable/)
    expect((await resolveMetadata(p, async () => { throw new Error("net") })).title).toBe("www.youtube.com")
  })
  it("does not fetch private hosts for generic links", async () => {
    let called = false
    const m = await resolveMetadata(parseVideoUrl("https://127.0.0.1/x")!, async () => { called = true; return new Response("") })
    expect(called).toBe(false); expect(m.title).toBe("127.0.0.1")
  })
})
