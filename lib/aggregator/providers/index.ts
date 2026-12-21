import { bilibiliProvider } from "./bilibili";
import { facebookProvider } from "./facebook";
import { pinterestProvider } from "./pinterest";
import { dailymotionProvider } from "./dailymotion";
import { internetArchiveProvider } from "./internet-archive";
import { instagramProvider } from "./instagram";
import { niconicoProvider } from "./niconico";
import { odyseeProvider } from "./odysee";
import { peertubeProvider } from "./peertube";
import type { Provider } from "./base";
import { redditProvider } from "./reddit";
import { tiktokProvider } from "./tiktok";
import { twitchProvider } from "./twitch";
import { vimeoProvider } from "./vimeo";
import { xProvider } from "./x";
import { youtubeProvider } from "./youtube";

export const PROVIDERS: readonly Provider[] = [
  youtubeProvider,
  dailymotionProvider,
  peertubeProvider,
  vimeoProvider,
  internetArchiveProvider,
  odyseeProvider,
  twitchProvider,
  redditProvider,
  xProvider,
  bilibiliProvider,
  niconicoProvider,
  tiktokProvider,
  instagramProvider,
  facebookProvider,
  pinterestProvider,
];
