# OmniVid

A master video aggregator: one feed, search and player for many video platforms, localised to your country
(India by default).

## How it works

- `lib/providers/*` has one adapter per platform API. Adapters run **on the server** (keys never reach the browser).
- `/api/feed?kind=trending|latest|popular|shorts|live` and `/api/search?q=...` merge all enabled providers.
- The region comes from `?region=XX`, then the `omnivid_region` cookie (set by the country picker), then Vercel's
  `x-vercel-ip-country` header, then India.

### Platforms with live API data

| Platform | Key needed | Provides |
| --- | --- | --- |
| YouTube | `YOUTUBE_API_KEY` | trending, latest, most viewed, shorts, live, search (per country) |
| Twitch | `TWITCH_CLIENT_ID`, `TWITCH_CLIENT_SECRET` | live streams in the region's languages, search |
| Vimeo | `VIMEO_ACCESS_TOKEN` | staff picks, search (global catalogue) |
| Dailymotion | none | trending, latest, most viewed, shorts, search |
| PeerTube (Sepia Search) | none | popular, latest, live, search (global catalogue) |
| Internet Archive | none | popular films by language, search |
| Niconico | none | search (feed for Japan) |
| Rutube | none | search (feed for Russia) |

The catalogue lists many more platforms (TikTok, Instagram, Facebook, X, Hotstar, ZEE5, ...). They have no public
API for fetching videos, so OmniVid links to their own search instead.

## Development

```bash
cp .env.example .env.local   # add your keys
pnpm install                  # or npm install
pnpm dev
```

`/api/providers` shows which providers are configured; each feed also reports per-provider status.

Notes: YouTube search calls cost 100 quota units (10,000/day default), so search-based feeds are cached for 15-60 minutes.
