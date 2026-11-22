# OmniVid

A Next.js app that aggregates videos from many platforms in one interface.

## Status

- **Live data:** YouTube (via public Invidious instances), Dailymotion and PeerTube.
- **Demo data:** all other platforms, the Shorts tab and the Live tab use sample data and are labelled "Demo data" in the UI.
- The API Configuration panel is a UI prototype: keys are not stored or used yet.

## Development

```bash
pnpm install   # or npm install
pnpm dev
```

Open http://localhost:3000.

## Roadmap

- Official API adapters per platform (keys kept server-side in environment variables)
- Real Shorts and Live sources
- Reliable embeds using each platform's official player
