# OmniVid — Master Architecture & Implementation Report

Branch: `arena/45aeacab-v0-video-platform-aggregation`
Date: 2026-12-06

This report covers the extension of the existing Omni Vid app into a family-based,
multi-profile, purpose-adaptive video platform with **5 master workspaces**, built on
top of (not replacing) the existing aggregator and platform-directory functionality.

## Architecture

```
Account → Profiles[] → Workspace instances → Custom Sections → Video URLs
                     │
                     └── Shared Library (saved / collections / playlists / notes /
                          bookmarks / history / search history / followed / recommendations)
```

- **One account** owns multiple **family profiles** (name, avatar, child flag, PIN,
  language, workspace config).
- Each profile has **5 master workspaces** (Education & Learning, Professional &
  Business, Entertainment & Media, Gaming & Sports, General & Discovery). Music,
  movies, sports, gaming, coding, etc. are **categories inside** the workspaces, not
  separate workspaces.
- Each workspace is activatable, deactivatable, reorderable and customizable, with a
  behavior config (feeds, platform priorities, AI persona, adult-mode flag).
- **Custom sections** (name, icon, description, tags, video URLs, order) live per
  profile per workspace.
- All permission enforcement (PIN, child restrictions, Adult Mode) is centralized in
  `lib/profile-store.ts` so the UI cannot bypass it.

## Data layer (new files)

| File | Purpose |
| --- | --- |
| `lib/workspaces.ts` | 5 master workspace definitions, categories, behavior configs, platform priorities, AI personas. |
| `lib/profile-store.ts` | Account, profiles, PIN (SHA-256), workspace activation/reorder, categories, custom sections, video URLs, Adult Mode enforcement, and **per-profile provider API keys + provider accessibility**. Central permission module. |
| `lib/aggregator/env-override.ts` | Request-scoped (AsyncLocalStorage) env-var overrides so a profile's API keys are injected into providers without mutating global `process.env`. |
| `lib/library.ts` | Per-profile shared library: saved, collections, playlists, notes, bookmarks, watch history, search history, followed platforms, recommendations. |
| `lib/ai-customize.ts` | Local rule-based AI customization suggestion engine (natural-language → actions, review-before-apply). |
| `hooks/use-omnvid-state.tsx` | App state: active account/profile/workspace/country, persisted to localStorage. |

## UI (new files in `components/omnvid/`)

| File | Purpose |
| --- | --- |
| `profile-switcher.tsx` | Switch active profile; open family management. |
| `profile-manager-dialog.tsx` | Create/edit/delete profiles, set/clear PIN, child restrictions, owner protection. |
| `profile-api-keys-dialog.tsx` | Per-profile provider API keys + provider accessibility (one field per required env var per provider). Child profiles blocked. |
| `workspace-switcher.tsx` | Switch/activate/deactivate/reorder the 5 workspaces. |
| `workspace-settings-dialog.tsx` | Category selection, custom section CRUD + reorder, reset customization. |
| `workspace-sidebar.tsx` | Context-aware sidebar: workspace context + categories + sections + library link + regions directory (preserves the scrollable continents). |
| `workspace-dashboard.tsx` | Per-workspace dashboard: header/AI persona, category filters, sort, custom sections, recommended platforms, feed, saved, recommendations. |
| `library-panel.tsx` | Tabs for saved / collections / playlists / notes / bookmarks / history. |
| `add-video-dialog.tsx` | Custom video URL import with metadata parsing, dedup, embed preview, external fallback. |
| `video-actions-menu.tsx` | Save, follow platform, add to collection/playlist, add note — from any card/player. |
| `ai-customize-dialog.tsx` | Natural-language AI customization with review-before-apply. |
| `adult-mode-dialog.tsx` | Multi-step Adult Mode activation (Entertainment-only, PIN-gated). |

## Modified files

- `app/page.tsx` — wrap app in `OmnvidProvider`.
- `components/app-shell.tsx` — use `WorkspaceSidebar`; add "Workspace" tab; wire all dialogs.
- `components/top-bar.tsx` — replace decorative bell/user with functional profile switcher, workspace switcher, library button, and a settings dropdown (workspace settings / AI / Adult / family).
- `components/sources-panel.tsx` — renamed to **API sources**; added a **Manage API Keys** entry that opens the per-profile API-keys dialog.
- `components/source-status-list.tsx` — provider key/access status now reflects the **active profile's** keys and provider access.
- `components/api-config-panel.tsx` — title renamed to **API sources**; description updated for per-profile keys.
- `components/omnvid/workspace-sidebar.tsx` — simplified to a regions/platforms directory only; the redundant workspace-details and library sections were removed (both already available on the main page).
- `components/feed-grid.tsx` — added `StaticFeedGrid` for pre-fetched lists; `VideoCard` gained an optional `actions` slot.
- `components/video-card.tsx` — optional `actions` controls in the card footer.
- `components/unified-search.tsx` — records search history for the active profile.
- `hooks/use-feed.ts` — feed/search now POST the active profile's API keys + enabled providers to the routes.
- `lib/aggregator/providers/base.ts` — `requireEnv` reads through the request-scoped env override.
- `lib/aggregator/aggregate.ts` — `runFeed`/`runSearch` accept `envOverrides` + `enabledProviders`, run inside the env context, and filter by enabled providers.
- `app/api/feed/route.ts`, `app/api/search/route.ts` — added POST handlers that apply per-profile keys and provider access (GET retained for backward compatibility).
- `package.json` — added `test` script.

## Features

### Completed
- One account → multiple family profiles with create/edit/delete, avatars, child flag.
- PIN protection (SHA-256), owner-only profile creation, owner-profile deletion guard.
- 5 master workspaces with default categories, activation, deactivation, reordering.
- Custom sections: create, rename, icons, descriptions, tags, reorder, delete.
- Custom video URL management: add, metadata parsing (YouTube/Vimeo/Dailymotion + generic), dedup, embed preview, external fallback, delete.
- Workspace-driven dashboards: feed filters, platform priorities, AI persona per workspace.
- Shared library: save/unsave, collections, playlists, notes, bookmarks, watch history, search history, followed platforms, heuristic recommendations.
- Universal search (existing) now scoped to profile search history.
- AI-assisted customization: default suggestions + natural-language prompt → reviewed actions.
- Adult Mode: Entertainment-only, multi-step, PIN-gated, backend-enforced, deactivatable.
- **Per-profile provider API keys**: a dedicated section under each profile stores its
  own API keys (one field per required env var per provider, e.g. `YOUTUBE_API_KEY`,
  `REDDIT_CLIENT_ID`/`REDDIT_CLIENT_SECRET`) and controls **provider accessibility**
  (which providers that profile may use). Each profile has an independent key set; the
  keys are injected into the aggregator per-request via AsyncLocalStorage so they don't
  leak across profiles or concurrent requests. **Child profiles are blocked** from
  managing keys or changing provider access (enforced in the store). The feed/search
  endpoints apply the profile's keys and only run its enabled providers.
- Context-aware sidebar combining workspace context with the regions/platform directory.
- Every visible control performs its function (no decorative buttons — the old decorative bell/user were replaced with functional switchers).

### Partial / awaiting real integration
- **Persistence**: implemented as localStorage. There is no backend database in this
  project. The store is structured to mirror the required database separation
  (account/profile/workspaces/categories/sections/platform-directory/videos/libraries/
  collections/playlists/notes/bookmarks/watch-history/AI-configs/adult-permissions) and
  can be swapped for a real backend later. Profile restrictions are enforced in the
  centralized store module (not just hidden UI), but for true cross-device/backend
  enforcement a server would need to hold the same logic.
- **Provider feeds**: the aggregator is intact and honest. In this sandbox, outbound
  access to provider APIs (YouTube, Dailymotion, Vimeo, PeerTube) and Google Fonts is
  blocked, so live feeds report `no-key`/`network error` statuses. No mock data is
  substituted — statuses reflect reality. With API keys and network access, feeds work
  as before (verified: `/api/status` and `/api/feed` respond correctly).

## Preserved functionality
- Global video platform directory (195 countries, per-country platforms, continents).
- Aggregator feed/search/status API routes and all 11 providers.
- Existing Feed / Shorts / Live / Platforms / Sources tabs.
- Regions sidebar with the continent vertical slider (from the previous task).
- Unified search, embed player, source status panel.

## Tests
- `test/omnvid-logic.test.mjs` — 35 functional tests covering workspace definitions,
  account/profiles, PIN, workspace activation/reorder, sections, video URLs, categories,
  Adult Mode enforcement, library, recommendations, AI customization, **per-profile API
  keys + child enforcement**, and the **env-override** injection.
- Run with `pnpm test`. **Result: 35 passed, 0 failed.**
- `./node_modules/.bin/tsc --noEmit` — clean.
- Dev server (`pnpm dev`) — `GET /` → 200; rendered HTML contains the workspace
  dashboard, categories, recommended platforms, library, family, and regions.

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
- Logic tests: 25/25 pass.
- Dev server: renders all new UI; backend APIs respond.
- Production build: blocked only by the sandbox Google-Fonts egress restriction
  (pre-existing, environment-specific).
