import { getJSON } from "./http";
import { formatCount, timeAgo, toUnix } from "./format";
import type { Provider, ProviderContext, Video } from "./types";

/** Twitch Helix API. Requires TWITCH_CLIENT_ID and TWITCH_CLIENT_SECRET (app access token, no user login). */

interface Token {
  value: string;
  expiresAt: number;
}
let cached: Token | null = null;

async function getToken(ctx: ProviderContext): Promise<string> {
  if (cached && cached.expiresAt > Date.now() + 60_000) return cached.value;
  const body = new URLSearchParams({
    client_id: process.env.TWITCH_CLIENT_ID ?? "",
    client_secret: process.env.TWITCH_CLIENT_SECRET ?? "",
    grant_type: "client_credentials",
  });
  const data = await getJSON<{ access_token: string; expires_in: number }>("https://id.twitch.tv/oauth2/token", {
    method: "POST",
    body: body.toString(),
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    revalidate: 0,
    signal: ctx.signal,
  });
  cached = { value: data.access_token, expiresAt: Date.now() + data.expires_in * 1000 };
  return cached.value;
}

interface TwStream {
  id: string;
  user_login: string;
  user_name: string;
  game_name?: string;
  title: string;
  viewer_count: number;
  started_at: string;
  thumbnail_url: string;
  language?: string;
}

function toVideo(s: TwStream): Video {
  return {
    id: s.id,
    title: s.title || `${s.user_name} live`,
    channel: s.user_name,
    platformId: "twitch",
    views: formatCount(s.viewer_count),
    duration: "LIVE",
    likes: "0",
    timeAgo: timeAgo(toUnix(s.started_at)),
    thumbnail: s.thumbnail_url.replace("{width}", "640").replace("{height}", "360"),
    videoUrl: `https://www.twitch.tv/${s.user_login}`,
    embedUrl: `https://player.twitch.tv/?channel=${encodeURIComponent(s.user_login)}&parent={host}&muted=false`,
    viewCount: s.viewer_count,
    publishedAt: toUnix(s.started_at),
    isLive: true,
  };
}

async function helix<T>(path: string, ctx: ProviderContext, revalidate: number): Promise<T> {
  const token = await getToken(ctx);
  return getJSON<T>(`https://api.twitch.tv/helix/${path}`, {
    headers: { Authorization: `Bearer ${token}`, "Client-Id": process.env.TWITCH_CLIENT_ID ?? "" },
    signal: ctx.signal,
    revalidate,
  });
}

export const twitch: Provider = {
  id: "twitch",
  name: "Twitch",
  env: ["TWITCH_CLIENT_ID", "TWITCH_CLIENT_SECRET"],
  docs: "https://dev.twitch.tv/docs/api/",
  kinds: ["live"],
  canSearch: true,
  regional: true,

  async feed(kind, ctx) {
    if (kind !== "live") return [];
    const langs = ctx.region.liveLangs ?? ctx.region.langs;
    const qs = new URLSearchParams({ first: "24" });
    langs.slice(0, 10).forEach((l) => qs.append("language", l));
    const data = await helix<{ data?: TwStream[] }>(`streams?${qs}`, ctx, 120);
    return (data.data ?? []).map(toVideo);
  },

  async search(query, ctx) {
    // Search live channels, then fetch their stream details (viewers, title).
    const ch = await helix<{ data?: { broadcaster_login: string }[] }>(
      `search/channels?query=${encodeURIComponent(query)}&live_only=true&first=10`,
      ctx,
      120,
    );
    const logins = (ch.data ?? []).map((c) => c.broadcaster_login);
    if (logins.length === 0) return [];
    const qs = new URLSearchParams();
    logins.forEach((l) => qs.append("user_login", l));
    const data = await helix<{ data?: TwStream[] }>(`streams?${qs}`, ctx, 120);
    return (data.data ?? []).map(toVideo);
  },
};
