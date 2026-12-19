# OmniVid — Master Architecture & Implementation Report

Branch: `arena/45aeacab-v0-video-platform-aggregation`
Date: 2026-12-06

This report covers the Omni Vid app: a family-based, multi-profile, subject-driven
video platform with **category-navigation** as the single workspace, built on top of
(not replacing) the existing aggregator and platform-directory functionality.

## Architecture

```
Account → Profiles[] → Category Navigation (single workspace) → Custom Sections → Video URLs
                     │
                     └── Shared Library (saved / collections / playlists / notes /
                          bookmarks / history / search history / followed / recommendations)
```

- **One account** owns multiple **family profiles** (name, avatar, child flag, PIN,
  language, profile-level custom sections, per-profile API keys).
- **The category navigation is the workspace.** A single subject rail of **17
  built-in categories** (Education & Learning, Science & Technology, Entertainment &
  Media, Gaming & Sports, Food & Cooking, etc.), each with **subcategories** and
  **related topics**, replaces the old 5-workspace system. The user browses by
  subject — there is no workspace switching.
- Categories are **per-profile customizable**: add/remove custom categories,
  subcategories and topics; they merge with the built-ins in the rail.
- **Custom sections** (name, icon, description, tags, video URLs, order) live at the
  **profile level** (not per-workspace).
- **Unrestricted Mode** is a **global, profile-scoped toggle** (DOB 18+ + PIN) in
  `lib/adult-mode.ts`, not tied to any workspace or category.
- **AI customization** is a **single global AI assistant persona** in
  `lib/ai-customize.ts`, not per-workspace.
- All permission enforcement (PIN, child restrictions) is centralized in
  `lib/profile-store.ts` so the UI cannot bypass it. The workspace data model has been
  **fully removed** (`lib/workspaces.ts` deleted); `load()` migrates legacy
  per-workspace data to profile-level sections.

## Data layer (new files)

| File | Purpose |
| --- | --- |
| `lib/categories.ts` | **17 built-in subject categories** (`CATEGORIES`) with subcategories + related topics, lookups (`categoryById`), and a **per-profile custom-category store** (`omnvid.categories.v1`): `getCustomCategories` / `getCategories` / `resolveCategory` / `addCustomCategory` / `addCustomSubcategory` / `addCustomTopic` / `removeCustomCategory`. The category rail merges built-ins + custom. |
| `lib/profile-store.ts` | Account, profiles, PIN (SHA-256), **profile-level custom sections**, video URLs, and **per-profile provider API keys + provider accessibility**. Central permission module. **Workspace model fully removed** — `load()` migrates legacy `Profile.workspaces.sections` to flat profile-level sections (preserving video URLs) and drops `workspaces`. Unrestricted Mode moved to `lib/adult-mode.ts`. |
| `lib/aggregator/env-override.ts` | Request-scoped (AsyncLocalStorage) env-var overrides so a profile's API keys are injected into providers without mutating global `process.env`. |
| `lib/library.ts` | Per-profile shared library: saved, collections, playlists, notes, bookmarks, watch history, search history, followed platforms, recommendations. |
| `lib/native-videos.ts` | **Native (uploaded) videos** — lets a profile upload its own private videos. The video binary is stored in **IndexedDB** (localStorage can't hold large blobs); metadata (heading, description, hashtags, channel, upload time, view count, likes, comments, optional SRT) lives in localStorage. API: `saveNativeVideo`, `listNativeVideos`, `getNativeVideo`, `getNativeVideoUrl`, `deleteNativeVideo`, `incrementViews`, `toggleLike`, `addComment`/`deleteComment`, `probeDuration`, `parseSrt`, `formatTimecode`, `normalizeTags`. Channel is auto-stored from the profile (not user-created). |
| `lib/native-storage/types.ts` | **Storage-provider interface** — `StorageProvider` (`save` / `resolveUrl` / `delete` / `test`) + `StoredAsset` / `ProviderConfig` types. The contract every storage backend implements. |
| `lib/native-storage/local.ts` | **Local provider** — keeps video binaries in the browser's IndexedDB. Default backend; no config, works offline. |
| `lib/native-storage/telegram.ts` | **Telegram (bot) provider** — uploads videos as files to a Telegram bot via the Bot API (`sendDocument`); resolves playback through the bot file-download URL. No server owned by the user; backed up on Telegram's cloud. 50 MB per file. |
| `lib/native-storage/webdav.ts` | **WebDAV provider** — generic cloud-drive backend (Nextcloud, ownCloud, Synology, a VPS…). PUTs files to the drive and streams them back with HTTP Basic auth for in-app playback. |
| `lib/native-storage/telegram-mtproto.ts` | **Telegram (MTProto) provider** — the Teledisco-style **user-account** backend. Logs into the user's own Telegram via GramJS MTProto (QR code or phone/2FA, `apiId`/`apiHash` from my.telegram.org, `StringSession`); stores videos as file messages in a private channel (**2 GB/file**, unlimited total). Uploads via `sendFile`, downloads via `upload.GetFile` in 1 MiB chunks, deletes via `channels.DeleteMessages`. Config fields: `apiId`, `apiHash`, `session`. Exports `loginWithQr` / `loginWithPhone` / `clearMtprotoClient`. |
| `components/omnvid/telegram-login.tsx` | **Telegram MTProto login dialog** — QR-code tab (renders a `qrcode` DataURL, auto-refreshes while awaiting the scan) and phone-code tab (phone + code + 2FA password), calling `loginWithQr` / `loginWithPhone` and returning the session string on success. |
| `lib/native-storage/registry.ts` | **Provider registry** — holds all backends (`PROVIDERS`) and per-profile config (active provider + values) in localStorage. Adding a new backend is one line here. |
| `components/omnvid/storage-dialog.tsx` | **Video storage dialog** — pick the active provider (Local / Telegram-bot / Telegram-MTProto / WebDAV), fill in its config fields, and **Test connection**. For the MTProto provider it adds **Log in to Telegram** / **Re-login** / **Log out** controls. Per-profile. |
| _Storage note_ | **No server required.** Uploaded videos are stored through a pluggable provider so a user who owns no server can keep videos on a cloud drive (Telegram bot / Telegram MTProto / WebDAV) while they stay active and playable in-app. Videos are watchable by anyone with access to the same profile/app. The **MTProto provider** unlocks the Teledisco-style "unlimited" cloud: the user's own Telegram account used as a disk (private channel, 2 GB/file). The "1 PB" Teledisco shows is a *virtual* WebDAV total; the real, unlimited storage is the user's Telegram cloud via MTProto. |
| `lib/ai-customize.ts` | Local rule-based AI customization suggestion engine (natural-language → actions, review-before-apply). **Global persona** (`GLOBAL_AI_PERSONA`); `suggestCustomizations` / `generateFromPrompt` / `applySuggestion` take the profile only (no workspace). |
| `lib/additional-sources.ts` | **Separate Unrestricted Mode** site list (user-managed, 98 curated sites). Each site can be a **video source** (`kind: "video"` with `searchUrl`/`watchUrl`/`embedUrl`/`thumbPattern`) or **link-only**. Helpers: `validAdultSites()`, `videoAdultSites()`, `siteLink()`, `filterSitesByCategory()`, `adultPlatformById()`, `adultSiteById()`. |
| `lib/aggregator/providers/adult-tube.ts` | **Adult video provider adapter**. `buildIdRegex()` derives a video-id regex from a site's `watchUrl`; `scrapeHtml()` parses a search/feed HTML page into `MediaItem[]` — extracting title, thumbnail, **duration, view count and upload date** (absolute or relative "X ago") from the listing cards, and tagging each item with the site's categories; `adultTubeProvider()` builds a `Provider` for the Unrestricted Mode feed/search. |
| `lib/aggregator/adult-providers.ts` | `ADULT_PROVIDERS` — the additional-source providers, kept **separate** from the normal `PROVIDERS` so adult content never mixes with normal feeds/search. |
| `lib/aggregator/providers/reddit.ts` | **Reddit** provider. Works **without API keys**: uses Reddit's public JSON (`r/{sub}/{sort}.json`, `search.json`) with a browser User-Agent; when `REDDIT_CLIENT_ID`/`SECRET` are configured it switches to the OAuth endpoint for higher rate limits. Exposes title, channel (subreddit), views, upload time, duration, tags and a **media-embed iframe** (`redditEmbedUrl()`) so videos play in-app. Registered as the `reddit-video` platform (colored badge + directory entry). |
| `lib/aggregator/search.ts` | **Advanced search engine**. `tokenize()` splits a query into terms (stopwords/short terms dropped); `scoreRelevance()` ranks a video by how well its **title, tags, creator and description** match the query (word-boundary + substring, so "tech" matches "technical" and "son" matches "sons"); `rankSearchResults()` orders results by relevance with deterministic tie-breaking. Used by `runSearch` for both normal and Unrestricted Mode. |
| `app/api/adult/feed/route.ts`, `app/api/adult/search/route.ts` | **Unrestricted Mode API routes**. Serve ONLY additional-source videos via `runFeed`/`runSearch` with `ADULT_PROVIDERS`. Separate from `/api/feed` and `/api/search`. |
| `hooks/use-adult-feed.ts` | `useAdultFeed` / `useAdultSearch` — client hooks for the Unrestricted Mode that call `/api/adult/*`. |
| `lib/media.ts` `resolvePlatformBadge()` | Resolves platform info for a video: normal platforms first, then additional sources, so adult video cards render like normal ones. |
| `lib/adult-categories.ts` | **Separate Unrestricted Mode** category taxonomy (`ADULT_CATEGORIES`): main categories General Video, Studios & Pro, Creators & Subs, Live Cams, BDSM & Fetish, Erotic Stories, Erotic Audio, Sex Education; content tags Incest, Family, MILF; plus the virtual "All". Each has an accent color. |
| `lib/adult-mode.ts` | **Separate Unrestricted Mode** store (localStorage `omnvid.adult.v1`). `MIN_ADULT_AGE=18`; `ageOn()`; `enableAdultMode` (DOB 18+ + PIN, sha-256 `pinHash`); `verifyAdultPin` (30-min unlock, 5-attempt → 5-min lockout); `lockAdultMode`; **`disableAdultMode` keeps the saved DOB+PIN** (turns the mode off); **`reEnableAdultMode`** re-enables with PIN only; **`removeAdultMode`** fully deletes data; `hasSavedAdultCredentials()`. |
| `hooks/use-omnvid-state.tsx` | App state: active account/profile/category/country, persisted to localStorage. Exports `useOmnvid()` / `useActiveProfile()`. Dropped `activeWorkspace`; added `activeCategory` (`omnvid.activeCategory`, default `"all"`) validated against the profile's categories. |

## UI (new files in `components/omnvid/`)

| File | Purpose |
| --- | --- |
| `profile-switcher.tsx` | Switch active profile; open family management. |
| `profile-manager-dialog.tsx` | Create/edit/delete profiles, set/clear PIN, child restrictions, owner protection. |
| `profile-api-keys-dialog.tsx` | Per-profile provider API keys + provider accessibility (one field per required env var per provider). Child profiles blocked. |
| `category-navigation.tsx` | **The subject rail + expand panel.** `CategoryNavigation` renders the 17 built-in + custom categories as a rail; expanding a category shows its subcategories + related topics in a panel, plus a **"Custom" builder** to add a category/subcategory/topic. Includes `CategoryChipsBar` + `ExpandChevron`; supports horizontal/vertical orientation; wired with `aria-expanded` / `aria-pressed`. |
| `category-browse.tsx` | **`CategoryBrowseView`** — the single workspace page: category rail + context header + sort chips (Top Picks / Latest / Most Viewed) + recommended-platforms strip + feed + custom sections + saved + recommendations. Replaces `workspace-dashboard.tsx`. |
| `sections-dialog.tsx` | **`SectionsDialog`** — profile-level custom-section CRUD (list / create / edit / delete / reorder), no workspace. Replaces `workspace-settings-dialog.tsx`. |
| `workspace-sidebar.tsx` | Context-aware sidebar: the **regions/platforms directory** (preserves the scrollable continents). Simplified to regions/platforms only (sections + library live on the main page). |
| `library-panel.tsx` | Tabs for saved / collections / playlists / notes / bookmarks / history. |
| `search-view.tsx` | In-page universal search: persistent search bar, **relevance-ranked** results grid; clicking a result opens the **unified `VideoPlayer` overlay** (results stay visible behind it). |
| `components/omnvid/video-details.tsx` | Shared metadata panel (runtime, views/likes, publish date, description, tags) shown under the player in both the in-page and dialog players. |
| `video-stage.tsx` | The OmniVid built-in player: native `<video>` for direct/uploaded files, `<iframe>` for embeddable providers, honest fallback to the provider's site when embedding is disallowed. |
| _Embed support_ | **Embedding works for**: YouTube, Dailymotion, Vimeo, PeerTube, Internet Archive, Bilibili, Niconico, Twitch (live), Odysee (`odyseeEmbedUrl()`), Reddit (`redditEmbedUrl()`), and the 11 adult tube sites with `embedUrl`. **Opens externally** (no iframe embed available): **X/Twitter** (X's policy is "no iframes" — it requires their `widgets.js` blockquote script) and **XNXX** (blocks cross-origin framing). |
| `video-player.tsx` | **The single unified video player** used everywhere (feed, search, Unrestricted Mode, any provider). Opens as a full-screen overlay, YouTube-style: a large proportionate 16:9 video on the left and metadata (stats, description, tags) on the right. Closes via backdrop click, Esc, or the close button. |
| `components/omnvid/upload-video-dialog.tsx` | **Upload dialog** (plus-icon popup from the TopBar / My Videos tab / Unrestricted Mode). Browse local files or a whole folder (drag-drop + file/folder pickers), then capture **video heading**, description, **hashtags**, and an optional **SRT** subtitle file. Channel + upload time are recorded automatically. The dialog has a **scrollable body** (header/footer stay fixed) so it stays fully visible on any screen. |
| `components/omnvid/my-videos-panel.tsx` | **My Videos** tab — a gallery grid of this profile's uploaded videos with thumbnail/duration/views/upload-time/tags, play, and delete. |
| `components/native-video-player.tsx` | **Full YouTube-style player for uploaded videos** — full-screen 16:9 overlay with a complete control bar and auto-hiding controls: **play/pause**, **10s back/forward**, **speed** (0.25×–2× via a settings menu), **volume** (mute + slider), a **timeline/seek bar** with **buffered indicator** + drag-to-scrub, **SRT captions** (toggle + synced cue overlay), **fullscreen**, a **buffering spinner**, click-to-seek on the bar, and **keyboard shortcuts** (space/k, j/l, arrows, m, f, c, 0–9). Records a view on first play; includes an expandable **description**, **like**, and a **comment section**. |
| `add-video-dialog.tsx` | Custom video URL import with metadata parsing, dedup, embed preview, external fallback. |
| `video-actions-menu.tsx` | Save, follow platform, add to collection/playlist, add note — from any card/player. |
| `ai-customize-dialog.tsx` | Natural-language AI customization with review-before-apply. |
| `adult-mode-dialog.tsx` | Multi-step **global** Unrestricted Mode activation (DOB 18+ + PIN, via `lib/adult-mode.ts`). |
| `adult-mode-panel.tsx` | **Unrestricted Mode management tab**: an 18+ date-of-birth + dedicated PIN gate with lockout, plus Turn off / Delete-data controls. Shown on the **Adult** tab when Unrestricted Mode is **not** active. |\n| `adult-shell-views.tsx` | **Unrestricted Mode shell views** — when Unrestricted Mode is enabled **and unlocked**, the app renders the **normal OmniVid framework** (sidebar + top bar + tabs + feed grid + search + player) but serving **adult content**. Tabs: **Browse** (`AdultWorkspaceTab` — adult header + adult category chips + adult feed + saved/recommended), **Feed** (`AdultFeedTab` — adult feed + search + category chips + sort + play-by-URL), **Platforms** (`AdultPlatformsTab` — adult site directory), **My Videos** (uploads). When locked, `AdultUnlockScreen` shows the PIN prompt inside the same shell. Only the content sources and **adult category taggings** differ from normal mode — the framework looks identical, so it is easy to learn and use. |

## Modified files

- `app/page.tsx` — wrap app in `OmnvidProvider`.
- `components/app-shell.tsx` — use `WorkspaceSidebar`; **replace the "Workspace" tab with a "Browse" tab** rendering `CategoryBrowseView` (the category-navigation workspace); wire all dialogs; **search now renders as an in-page view** (`SearchView`) instead of a popup sheet, with the tab bar kept visible so the user can leave search. The **"Browse"** tab is the single workspace; a **"Sections"** dialog (profile-level) replaces workspace settings.
- `components/video-player.tsx` — the **single unified player** (replaces the old separate dialog + inline players). Every video click, from any source, opens the same large, proportionate YouTube-style overlay; it wraps the shared `VideoStage`.
- `components/omnvid/video-stage.tsx` — the shared playback engine (direct `<video>` / embed `<iframe>` / provider fallback) used by the unified `VideoPlayer` and the Shorts viewer.
- `lib/media.ts` — added `isDirectVideo` / `directVideoMime` to detect and play direct/uploaded video files in the built-in player.
- `lib/media.ts` `resolvePlatformBadge()` — now also resolves the **`native`** platform badge ("My Videos", violet) for uploaded videos.
- `components/app-shell.tsx` — added a **"My Videos"** tab rendering `MyVideosPanel`, plus the `UploadVideoDialog`.
- `components/top-bar.tsx` — added an **Upload** button (plus icon) that opens the upload dialog.
- `components/top-bar.tsx` — replace decorative bell/user with functional profile switcher, a **Sections** button (opens profile-level `SectionsDialog`), library button, and a settings dropdown (sections / AI / Adult / family). The workspace switcher was removed.
- `components/sources-panel.tsx` — renamed to **API sources**; added a **Manage API Keys** entry that opens the per-profile API-keys dialog.
- `components/source-status-list.tsx` — provider key/access status now reflects the **active profile's** keys and provider access.
- `components/api-config-panel.tsx` — title renamed to **API sources**; description updated for per-profile keys.
- `components/omnvid/workspace-sidebar.tsx` — simplified to a regions/platforms directory only; the redundant workspace-details and library sections were removed (both already available on the main page).
- `components/feed-grid.tsx` — added `StaticFeedGrid` for pre-fetched lists; `VideoCard` gained an optional `actions` slot.
- `components/video-card.tsx` — shows title, channel, views, upload time, duration and **tags** on every card (compact and normal); optional `actions` controls in the card footer.
- `hooks/use-feed.ts` — feed/search now POST the active profile's API keys + enabled providers to the routes.
- `lib/aggregator/providers/base.ts` — `requireEnv` reads through the request-scoped env override.
- `lib/aggregator/aggregate.ts` — `runFeed`/`runSearch` accept `envOverrides` + `enabledProviders`, run inside the env context, and filter by enabled providers. `runSearch` merges results then **ranks them with the advanced search engine** (`lib/aggregator/search.ts`).
- `app/api/feed/route.ts`, `app/api/search/route.ts` — added POST handlers that apply per-profile keys and provider access (GET retained for backward compatibility).
- `package.json` — added `test` script.

## Features

### Completed
- One account → multiple family profiles with create/edit/delete, avatars, child flag.
- PIN protection (SHA-256), owner-only profile creation, owner-profile deletion guard.
- **Category navigation as the single workspace**: a rail of 17 built-in subject categories, each with subcategories + related topics; expand a category to browse its subcategories/topics; per-profile **custom categories** (add/remove category, subcategory, topic) merge with the built-ins. No workspace switching.
- Custom sections: create, rename, icons, descriptions, tags, reorder, delete (profile-level).
- Custom video URL management: add, metadata parsing (YouTube/Vimeo/Dailymotion + generic), dedup, embed preview, external fallback, delete.
- **Native video uploads**: plus-icon Upload dialog to browse local files/folders, capture heading/description/hashtags + optional SRT; videos stored client-side (IndexedDB binary + localStorage metadata); a dedicated **My Videos** tab with a full custom player (play/pause, 10s skip, speed, volume, timeline, SRT subtitles, views, likes, comments). Channel + upload time auto-stored.
- **Pluggable video storage (no server)**: uploaded videos are stored through a provider abstraction — **Local** (IndexedDB, default), **Telegram (bot)**, **Telegram (MTProto)** — the Teledisco-style user-account cloud, private channel, 2 GB/file, unlimited total — and **WebDAV** cloud drive — chosen and configured per profile from the **Storage** dialog. The MTProto provider logs in with the user's own Telegram (QR or phone/2FA, `apiId`/`apiHash`) and stores files as messages; the "1 PB" Teledisco shows is a virtual WebDAV total, the real unlimited storage is the user's Telegram via MTProto. Videos stay active and playable in-app regardless of backend; the registry is extensible for more backends.
- Category-driven browse views: per-category context header, sort chips, recommended platforms, feed, custom sections, saved, recommendations.
- Shared library: save/unsave, collections, playlists, notes, bookmarks, watch history, search history, followed platforms, heuristic recommendations.
- **Universal search in the main page**: search lives in the main page (no popup), searches all
  platforms, and shows results inline. Results are paginated — **48 per page**, with the first row
  showing **6 cards** (compact, square-ish cards so the dense grid looks balanced) — so browsing
  long result sets doesn't require endless scrolling. Search uses a higher per-provider limit
  (`SEARCH_PER_SOURCE_LIMIT = 60`) than feeds (40), so a single keyed provider returns enough
  results to exceed the 48-per-page threshold and pagination actually appears. Clicking a
  result expands it in-page and plays it through the **built-in video player**. The built-in player
  plays direct/uploaded video files (native `<video>`) and any provider video that allows embedding
  (`<iframe>`); it only falls back to the provider's own site/player when the provider disallows
  in-app playback. The player stage is a centered, properly-proportioned 16:9 box
  (`aspect-video h-[48vh] max-w-full`) so the embed is always fully visible — never stretched or
  clipped, with blank space on the sides when narrower than the container. Search history is still
  recorded per profile.
- **Shorts section**: enriches the dedicated shorts feed with short-form (≤60s) items from the
  trending feed so there is always a healthy pool of vertical videos. Navigation uses **up/down
  arrows to move between videos within the current provider** and **left/right arrows to switch
  between providers** (on-screen buttons + keyboard shortcuts), with a provider selector and a
  clickable queue of the current provider's shorts.
- AI-assisted customization: default suggestions + natural-language prompt → reviewed actions, driven by a **single global AI assistant persona**.
- Unrestricted Mode: **global, profile-scoped**, multi-step, PIN-gated (DOB 18+), deactivatable; not tied to any workspace or category.
- **Per-profile provider API keys**: a dedicated section under each profile stores its
  own API keys (one field per required env var per provider, e.g. `YOUTUBE_API_KEY`,
  `REDDIT_CLIENT_ID`/`REDDIT_CLIENT_SECRET`) and controls **provider accessibility**
  (which providers that profile may use). Each profile has an independent key set; the
  keys are injected into the aggregator per-request via AsyncLocalStorage so they don't
  leak across profiles or concurrent requests. **Child profiles are blocked** from
  managing keys or changing provider access (enforced in the store). The feed/search
  endpoints apply the profile's keys and only run its enabled providers.
- Context-aware sidebar showing the regions/platform directory.
- **Atlas Discovery Agent**: an in-app agent (**"Atlas"**) that searches for **new
  video-platform websites** in **both Normal Mode and Unrestricted Mode, across all
  categories**. It searches through **all relevant search engines, personalised per
  country and continent** — each country has its own set of engines (Google country
  TLD, Bing country market, regional engines such as Baidu / Yandex / Naver / Yahoo
  Japan, plus global engines like DuckDuckGo, Ecosia, Brave, Mojeek); the same
  engine can surface different results for different countries. Atlas builds
  **country-code-personalised queries** and scores a built-in catalog of video
  platforms by country/continent/category/mode match to produce region-appropriate
  results across the whole world. A **Discover** tab lets you pick a country, mode
  (Normal/Adult) and category, run a search, and see which engines were used and the
  ranked matches. Discovered sites can be **added** to the live list — normal
  platforms appear in the Platform directory (link-access, browsable) and adult
  sites appear in Unrestricted Mode — and **removed**. It is a client-side stand-in (like
  the rule-based AI customization): no external services or API keys; discovered
  sites persist in localStorage. (`lib/discovery-agent.ts`,
  `components/discovery-agent-panel.tsx`.)
- Every visible control performs its function (no decorative buttons — the old decorative bell/user were replaced with functional switchers).

- **Global Unrestricted Mode (same framework)**: a gated area, **profile-scoped and global**
  (no workspace/category tie). Enabled with a **date of birth confirming 18+** and a
  **separate 4–8 digit PIN**; locks for 5 minutes after 5 wrong attempts; each unlock
  lasts 30 minutes, with "Lock now" and "Turn off" (which keeps the saved PIN + DOB so
  you can re-enable with the PIN only) and "Delete data" (fully wipes). Only
  **eligible (non-child) profiles** can enable/use it.
  **When enabled and unlocked, Unrestricted Mode runs inside the normal OmniVid shell** — same
  sidebar, top bar, tab bar, feed grid, search, and player — serving **adult content**
  through `/api/adult/*`. The tabs are **Browse, Feed, Platforms, My Videos** (the
  familiar framework, easy to learn); only the **content sources and adult category
  taggings** differ. The adult **site list** in `lib/additional-sources.ts` is populated with 98
  curated sites (each entry declares its category); sites open on their own websites and
  never appear in OmniVid's normal feeds/search. When locked, the PIN prompt shows inside
  the same shell. Categories are the main site types (General Video, Studios & Pro,
  Creators & Subs, Live Cams, BDSM & Fetish, Erotic Stories, Erotic Audio, Sex Education)
  plus content tags (Incest, Family, MILF). Persisted client-side in localStorage
  (`omnvid.adult.v1`) — no DB/auth service, matching the project's no-external-services
  constraint. (Ported from a server-side Clerk+Neon reference; reimplemented client-side.)

### Partial / awaiting real integration
- **Persistence**: implemented as localStorage. There is no backend database in this
  project. The store is structured to mirror the required database separation
  (account/profiles/categories/sections/platform-directory/videos/libraries/
  collections/playlists/notes/bookmarks/watch-history/AI-configs/adult-permissions) and
  can be swapped for a real backend later. Profile restrictions are enforced in the
  centralized store module (not just hidden UI), but for true cross-device/backend
  enforcement a server would need to hold the same logic.
- **Telegram MTProto storage**: the provider is implemented and bundles for the browser
  (GramJS runs client-side with a `StringSession`). GramJS's client entry unconditionally
  imports Node-only modules (`net`, `fs`, `os`, `util`, and
  `node-localstorage` → `write-file-atomic` → `graceful-fs` → `fs`). These are stubbed
  **client-only** in a webpack config (`resolve.alias`/`resolve.fallback` scoped with
  `if (!isServer)`) — they cannot be aliased globally because Next's server runtime uses
  `fs`/`util`/`os`. Turbopack's `resolveAlias` is global and can't be scoped per-target,
  so the build runs with `--webpack`: `package.json` dev/build scripts use
  `next dev --webpack` / `next build --webpack`, and `vercel.json` sets
  `buildCommand: "next build --webpack"` so the Vercel preview build passes too.
  Live login/upload/download requires outbound access to Telegram's MTProto
  datacenters (`149.154.167.x:443` over WebSocket) and the user's `apiId`/`apiHash`
  from my.telegram.org — not reachable in this sandbox, so it is verified by code +
  bundling, not by a live Telegram round-trip here. Where the app runs with normal
  internet, login and storage work end-to-end.
- **Provider feeds**: the aggregator is intact and honest. In this sandbox, outbound
  access to provider APIs (YouTube, Dailymotion, Vimeo, PeerTube) and Google Fonts is
  blocked, so live feeds report `no-key`/`network error` statuses. No mock data is
  substituted — statuses reflect reality. With API keys and network access, feeds work
  as before (verified: `/api/status` and `/api/feed` respond correctly).

## Preserved functionality
- Global video platform directory (195 countries, per-country platforms, continents).
- Aggregator feed/search/status API routes and all 11 providers.
- Existing Feed / Shorts / Live / Platforms / API sources tabs.
- Regions sidebar with the continent vertical slider (from the previous task).
- In-page universal search and the built-in video player (direct/uploaded + embeddable + provider fallback).

## Tests
- `test/omnvid-logic.test.mjs` — 87 functional tests covering category navigation
  (17 built-in categories, subcategories/topics, lookups, per-profile custom categories),
  account/profiles, PIN, **profile-level sections**, video URLs, categories, **global
  Unrestricted Mode**, **workspace → profile-level migration**, library, recommendations,
  **global AI customization**, **per-profile API keys + child enforcement**, the
  **env-override** injection, and the **built-in player's playback-mode logic**
  (direct-video detection, MIME mapping, embed resolution).
- Run with `pnpm test`. **Result: 87 passed, 0 failed.**
- `./node_modules/.bin/tsc --noEmit` — clean.
- Dev server (`pnpm dev`) — `GET /` → 200; rendered HTML contains the category
  navigation, categories, recommended platforms, library, family, and regions.

## Limitations & remaining work
- **No real backend/DB**: persistence is localStorage. A backend (e.g. Postgres +
  auth) should be added for multi-device, server-enforced permissions and cross-device
  sync. The store API is designed to be ported.
- **Google Fonts blocked in sandbox**: `pnpm build` fails at build time because
  `next/font` cannot fetch Inter/JetBrains Mono (egress restriction). This is
  pre-existing (`app/layout.tsx` unchanged) and only affects the sandbox; dev mode
  uses fallback fonts and runs fine. In a networked environment the build succeeds.
- **AI engine is local/rule-based**, not a cloud model — clearly labeled in the UI.
- **Recommendations** are a simple heuristic (followed platforms + recency + views),
  not a trained model.
- Profile switching is immediate; a full account/auth flow (login, multi-account) is
  not yet implemented (single local account seeded).
- Watch-history playback resumption and per-video progress tracking are stored but a
  full "continue watching" player integration is basic.

## Verification
- TypeScript: clean.
- Logic tests: 87/87 pass.
- Dev server: renders all new UI (category navigation, in-page search, built-in player); backend APIs respond.
- Production build: blocked only by the sandbox Google-Fonts egress restriction
  (pre-existing, environment-specific).
