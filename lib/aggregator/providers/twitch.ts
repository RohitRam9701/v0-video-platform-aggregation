import type { CountryConfig } from "@/lib/countries";
import { buildUrl, ProviderError, requestJson } from "../http";
import type { FeedFilter, MediaItem } from "../types";
import { cachedToken, requireEnv, type Provider } from "./base";

const TOKEN_URL = "https://id.twitch.tv/oauth2/token";
const STREAMS_URL = "https://api.twitch.tv/helix/streams";
const MAX_LANGUAGES = 2;

interface TwitchStream {
  id: string;
  user_login: string;
  user_name: string;
  title: string;
  viewer_count: number;
  started_at: string;
  thumbnail_url: string;
}

interface TwitchStreamList {
  data?: TwitchStream[];
}

async function appToken(): Promise<string> {
  return cachedToken("twitch", async () => {
    const body = new URLSearchParams({
      client_id: requireEnv("TWITCH_CLIENT_ID"),
      client_secret: requireEnv("TWITCH_CLIENT_SECRET"),
      grant_type: "client_credentials",
    });
    const response = await fetch(TOKEN_URL, {
      method: "POST",
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) throw new ProviderError(`Twitch authentication failed (HTTP ${response.status})`);
    const json = (await response.json()) as { access_token: string; expires_in: number };
    return { token: json.access_token, expiresInSeconds: json.expires_in };
  });
}

function toMediaItem(stream: TwitchStream): MediaItem {
  return {
    id: `twitch:${stream.id}`,
    platformId: "twitch",
    title: stream.title || "Live on Twitch",
    creator: stream.user_name,
    url: `https://www.twitch.tv/${stream.user_login}`,
    thumbnail: stream.thumbnail_url.replace("{width}", "640").replace("{height}", "360"),
    twitchChannel: stream.user_login,
    viewers: stream.viewer_count,
    publishedAt: stream.started_at,
    isLive: true,
    kind: "live",
  };
}

async function liveStreams(language: string | undefined): Promise<MediaItem[]> {
  const token = await appToken();
  const data = await requestJson<TwitchStreamList>(
    buildUrl(STREAMS_URL, { first: "30", language }),
    {
      headers: {
        Authorization: `Bearer ${token}`,
        "Client-Id": requireEnv("TWITCH_CLIENT_ID"),
      },
      revalidate: 60,
    },
  );
  return (data.data ?? []).map(toMediaItem);
}

async function feed(filter: FeedFilter, country: CountryConfig): Promise<MediaItem[]> {
  if (filter !== "live") return [];
  const languages: (string | undefined)[] =
    country.languages.length > 0 ? country.languages.slice(0, MAX_LANGUAGES) : [undefined];
  const lists = await Promise.all(languages.map((language) => liveStreams(language)));
  return lists.flat().sort((a, b) => (b.viewers ?? 0) - (a.viewers ?? 0));
}

export const twitchProvider: Provider = {
  id: "twitch",
  name: "Twitch",
  requiredEnv: ["TWITCH_CLIENT_ID", "TWITCH_CLIENT_SECRET"],
  feeds: ["live"],
  countries: "all",
  fetchFeed: feed,
};
