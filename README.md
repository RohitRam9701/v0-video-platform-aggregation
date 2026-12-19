# Omni vid

### One place to discover, browse, and watch videos from around the world.

**Omni vid** is a multi-platform video discovery and aggregation application. It brings video platforms, regional content sources, and personal video libraries into one unified interface.

Users can discover videos, search across supported sources, browse platforms by country and continent, organize personal libraries, and watch supported content through a unified player.

## Features

### Global video platform directory
- Country-wise and continent-wise platform listings.
- Global platform directory.
- Long-form, short-form, and live-streaming platform categories.
- Direct links to external platforms.
- In-app feeds and search for API-connected platforms.
- Official-site discovery for platforms without a direct integration.

The directory is organized around 195 countries across the six inhabited continents. Antarctica is treated separately because it has no permanent resident population.

### Unified video discovery
- Combined feeds from supported providers.
- Universal search across supported platforms.
- Relevance-based search ranking.
- Trending, latest, and popular views where supported.
- Country and language filtering where supported.
- Subject-based navigation and platform information.

### Unified video player
- Native playback for direct and uploaded video files.
- Embedded playback where providers permit it.
- Video metadata, descriptions, tags, and statistics.
- External playback fallback when embedding is unavailable.

Playback capabilities depend on each source platform and its embedding policies.

### Category-based navigation
Omni vid uses a single browsing workspace organized around subjects rather than multiple separate workspaces.

Built-in subjects include Education & Learning, Science & Technology, Entertainment & Media, Gaming & Sports, Food & Cooking, and other general-interest categories. Categories contain subcategories and related topics. Profiles can also add their own categories, subcategories, and topics.

### Family profiles
One account can contain multiple individual profiles. Each profile can maintain its own:
- Language and regional preferences.
- Custom categories and sections.
- Video library and browsing history.
- Provider API credentials and source permissions.
- PIN and profile-level access settings.

Profile management includes child-profile restrictions and owner protections.

### Personal video library
- Saved videos, collections, and playlists.
- Notes and bookmarks.
- Watch and search history.
- Followed platforms.
- Recommendations.
- Custom video URLs.

### Personal video uploads
Users can upload and manage their own videos through the My Videos section.

- Local video and folder selection.
- Titles, descriptions, hashtags, and optional SRT subtitles.
- Video metadata and playback.
- Likes, comments, and view tracking.

The pluggable storage architecture includes:
- Local browser storage using IndexedDB.
- Telegram Bot storage.
- Telegram MTProto storage.
- WebDAV-compatible storage.

Storage configuration is managed per profile. Remote storage requires the relevant user-owned accounts and credentials.

### AI-assisted customization
The application includes a natural-language customization interface that generates suggested configuration changes for review before applying them. The current customization engine is rule-based.

### Separate Unrestricted Mode
An independent, age-restricted discovery environment with its own expanded subject taxonomy.
- The feed and search combine Normal Mode providers with additional sources.
- Results remain in Unrestricted Mode and do not flow into Normal Mode.
- The current 18+ date-of-birth step is self-declaration plus a dedicated PIN, not actual age verification.
- Supports locking, unlocking, deactivation, and data removal. A privacy-preserving age-verification system is a future task.

## Platform integration

Omni vid uses different integration methods according to each platform's capabilities.

| Integration | How it works |
|---|---|
| API integration | Retrieves supported feeds and search results inside Omni vid. |
| Embedded playback | Plays content inside the unified player when permitted. |
| External website | Opens the provider directly when in-app integration is unavailable. |
| Official-site discovery | Helps locate a platform's website when it is not yet integrated. |

Some integrations require API credentials. Examples include YouTube Data API, Vimeo API, and Twitch Helix API. Other providers use public endpoints or APIs that do not require user-provided credentials. Availability and functionality vary by provider.

## Technology stack

| Technology | Purpose |
|---|---|
| Next.js 16 | Application framework |
| React 19 | User interface |
| TypeScript | Application logic and type safety |
| Tailwind CSS 4 | Styling |
| Radix UI | Interface components |
| Lucide React | Icons |
| Recharts | Data visualization |
| SWR | Data fetching and synchronization |
| IndexedDB | Local video storage |

## Getting started

### Requirements
- Node.js 20.9 or newer.
- pnpm.
- Git.
- A modern web browser.

### Installation

Clone the repository and install dependencies:

    git clone https://github.com/RohitRam9701/v0-video-platform-aggregation.git
    cd v0-video-platform-aggregation
    pnpm install

Start the development server:

    pnpm dev

Open http://localhost:3000 in your browser.

### Available commands

| Command | Purpose |
|---|---|
| pnpm dev | Start the development server |
| pnpm build | Create a production build |
| pnpm start | Start the production server |
| pnpm lint | Run ESLint |
| pnpm test | Run application logic tests |
| pnpm test:render | Run API-key dialog tests |
| pnpm test:render-cascade | Run cascading slider tests |
| pnpm test:render-nav | Run browse navigation tests |

## Project structure

    app/
      api/                 API routes for feeds, search, and other services
      layout.tsx
      page.tsx
    components/
      omnvid/              Omni vid interface components
      ui/                  Shared UI components
      app-shell.tsx
      video-player.tsx
    hooks/                 React hooks and application state
    lib/
      aggregator/          Provider adapters and aggregation logic
      native-storage/      Video storage backends
      categories.ts        Subject categories
      countries.ts         Country data
      country-platforms.ts Country-to-platform directory
      platforms.ts         Platform catalogue
      profile-store.ts     Account and profile data
      library.ts            Personal video library
    test/                  Automated tests

## Development roadmap

Implementation requirements and outstanding work for secure Personal and Community video publishing, public previews, paid playback authorization, payments, cross-account sharing, and deployment verification are tracked in [TODO.md](./TODO.md). This checklist is the source of truth for pending implementation tasks.

## Development status

Omni vid is under active development. The current implementation includes the application interface, country-wise platform directory, category navigation, profile management, video aggregation providers, personal library, native video uploads, configurable storage backends, and separate Unrestricted Mode.

Not every listed platform has a direct API integration. Some platforms are currently available through external links or website discovery. Feed availability, search, regional filtering, and playback depend on individual provider capabilities.

The project is intended to expand its platform integrations and improve video discovery across regions.

## Repository

https://github.com/RohitRam9701/v0-video-platform-aggregation
