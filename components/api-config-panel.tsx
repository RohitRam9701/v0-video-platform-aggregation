"use client";

import { useState } from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { platforms } from "@/lib/platforms";
import {
  Search,
  Key,
  ExternalLink,
  Check,
  Copy,
  Zap,
  Shield,
  Globe,
  ChevronDown,
  ChevronRight,
  Info,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface ApiConfigPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface PlatformApiConfig {
  apiKey: string;
  enabled: boolean;
  lastConnected?: string;
}

const apiDocs: Record<string, { url: string; description: string }> = {
  youtube: { url: "https://developers.google.com/youtube/v3", description: "YouTube Data API v3 - Search, upload, manage playlists, live streaming" },
  tiktok: { url: "https://developers.tiktok.com/", description: "TikTok for Developers - Display API, Content Posting, Login Kit" },
  twitch: { url: "https://dev.twitch.tv/docs/api/", description: "Twitch Helix API - Streams, channels, chat, clips, EventSub" },
  vimeo: { url: "https://developer.vimeo.com/", description: "Vimeo API - Upload, manage, embed, analytics, OTT" },
  dailymotion: { url: "https://developers.dailymotion.com/", description: "Dailymotion API - Partner, player, data, upload" },
  "facebook-watch": { url: "https://developers.facebook.com/docs/video-api/", description: "Facebook Graph API - Video upload, live, insights" },
  "facebook-reels": { url: "https://developers.facebook.com/docs/reels/", description: "Facebook Reels Publishing API - Create and publish reels" },
  "instagram-reels": { url: "https://developers.facebook.com/docs/instagram-api/", description: "Instagram Graph API - Reels, stories, insights" },
  "reddit-video": { url: "https://www.reddit.com/dev/api/", description: "Reddit API - Listings, search, subreddits, OAuth2" },
  "x-video": { url: "https://developer.x.com/en/docs", description: "X API v2 - Tweets with media, spaces, search, timeline" },
  bilibili: { url: "https://open.bilibili.com/", description: "Bilibili Open Platform - Video, danmaku, live, search" },
  "snapchat-spotlight": { url: "https://developers.snap.com/", description: "Snap Kit - Creative Kit, Login Kit, Bitmoji Kit" },
  rumble: { url: "https://help.rumble.com/", description: "Rumble API - Upload, embed, channel, search" },
  kick: { url: "https://kick.com/", description: "Kick API - Channels, chat, clips, livestream" },
  "naver-tv": { url: "https://developers.naver.com/", description: "Naver API - Search, video, channel" },
  afreecatv: { url: "https://developers.afreecatv.com/", description: "AfreecaTV Open API - Chat, BJ, station, VOD" },
  niconico: { url: "https://site.live.nicovideo.jp/", description: "Niconico API - Comment, search, live" },
  douyin: { url: "https://open.douyin.com/", description: "Douyin Open Platform - Content, data, live, e-commerce" },
  youku: { url: "https://open.youku.com/", description: "Youku Open API - Video, search, upload" },
  iqiyi: { url: "https://open.iqiyi.com/", description: "iQIYI Open API - Content, user, VIP, search" },
  kuaishou: { url: "https://open.kuaishou.com/", description: "Kuaishou Open API - Marketing, live, content" },
  "vk-video": { url: "https://dev.vk.com/", description: "VK API - Video, clips, live, search" },
  rutube: { url: "https://rutube.ru/", description: "Rutube API - Video, search, upload, channel, live" },
  kwai: { url: "https://www.kwai.com/", description: "Kwai Open API - Content, marketing" },
  peertube: { url: "https://docs.joinpeertube.org/api-rest-reference.html", description: "PeerTube REST API - Search, video, channel, federation" },
  odysee: { url: "https://lbry.tech/", description: "LBRY SDK - Content, channel, search, wallet" },
  "linkedin-video": { url: "https://learn.microsoft.com/en-us/linkedin/", description: "LinkedIn Marketing API - Video uploads, share, organizations" },
  "pinterest-video": { url: "https://developers.pinterest.com/", description: "Pinterest API v5 - Pins, boards, analytics" },
  jiocinema: { url: "https://www.jiocinema.com/", description: "JioCinema API - Content, search, user" },
  vidio: { url: "https://www.vidio.com/", description: "Vidio API - Content, live, user, search" },
  showmax: { url: "https://www.showmax.com/", description: "Showmax API - Content, user, subscription" },
  nebula: { url: "https://nebula.tv/", description: "Nebula API - Content, creator, subscription" },
  shahid: { url: "https://shahid.mbc.net/", description: "Shahid API - Content, user, search" },
};

export function ApiConfigPanel({ open, onOpenChange }: ApiConfigPanelProps) {
  const [search, setSearch] = useState("");
  const [configs, setConfigs] = useState<Record<string, PlatformApiConfig>>({});
  const [expandedPlatforms, setExpandedPlatforms] = useState<Set<string>>(new Set());
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filteredPlatforms = platforms.filter(
    (p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.country.toLowerCase().includes(search.toLowerCase())
  );

  const toggleExpanded = (id: string) => {
    const next = new Set(expandedPlatforms);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setExpandedPlatforms(next);
  };

  const updateConfig = (id: string, updates: Partial<PlatformApiConfig>) => {
    setConfigs((prev) => ({
      ...prev,
      [id]: { ...prev[id], apiKey: "", enabled: false, ...prev[id], ...updates },
    }));
  };

  const copyEndpoint = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const connectedCount = Object.values(configs).filter((c) => c.enabled && c.apiKey).length;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-lg p-0 flex flex-col gap-0 bg-card">
        <SheetHeader className="px-5 py-4 border-b border-border">
          <SheetTitle className="flex items-center gap-2 text-foreground">
            <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10">
              <Key className="size-4 text-primary" />
            </div>
            API Configuration
          </SheetTitle>
          <SheetDescription className="text-muted-foreground">
            Connect your API keys to enable direct platform integration.{" "}
            {connectedCount > 0 && (
              <Badge variant="secondary" className="ml-1">
                {connectedCount} connected
              </Badge>
            )}
          </SheetDescription>
        </SheetHeader>

        {/* Search */}
        <div className="px-5 py-3 border-b border-border">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search platforms..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-8 pl-8 text-sm bg-background"
            />
          </div>
        </div>

        {/* Quick stats */}
        <div className="flex items-center gap-4 px-5 py-3 border-b border-border bg-muted/30">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Globe className="size-3" />
            <span>{platforms.length} platforms</span>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Zap className="size-3" />
            <span>{platforms.reduce((acc, p) => acc + p.apiFeatures.length, 0)} API features</span>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-primary">
            <Shield className="size-3" />
            <span>{connectedCount} connected</span>
          </div>
        </div>

        {/* Platform list */}
        <ScrollArea className="flex-1">
          <div className="px-3 py-2 space-y-1">
            {filteredPlatforms.map((platform) => {
              const isExpanded = expandedPlatforms.has(platform.id);
              const config = configs[platform.id];
              const isConnected = config?.enabled && config?.apiKey;
              const docs = apiDocs[platform.id];

              return (
                <div
                  key={platform.id}
                  className={cn(
                    "rounded-lg border transition-colors",
                    isExpanded ? "border-primary/30 bg-primary/5" : "border-transparent hover:bg-accent/50"
                  )}
                >
                  {/* Header */}
                  <button
                    onClick={() => toggleExpanded(platform.id)}
                    className="flex w-full items-center gap-3 px-3 py-2.5 text-left"
                  >
                    {isExpanded ? (
                      <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
                    ) : (
                      <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" />
                    )}
                    <div
                      className="flex size-8 shrink-0 items-center justify-center rounded-md text-[10px] font-bold"
                      style={{
                        backgroundColor: platform.color + "20",
                        color: platform.color === "#010101" || platform.color === "#000000" || platform.color === "#252525" || platform.color === "#1D1D1B" ? "#888" : platform.color,
                      }}
                    >
                      {platform.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-foreground truncate">{platform.name}</span>
                        {isConnected && (
                          <div className="size-1.5 rounded-full bg-primary shrink-0" />
                        )}
                      </div>
                      <span className="text-[10px] text-muted-foreground">{platform.apiFeatures.length} API features</span>
                    </div>
                    <Switch
                      checked={config?.enabled || false}
                      onCheckedChange={(checked) => updateConfig(platform.id, { enabled: checked })}
                      onClick={(e) => e.stopPropagation()}
                      aria-label={`Enable ${platform.name} API`}
                    />
                  </button>

                  {/* Expanded content */}
                  {isExpanded && (
                    <div className="px-3 pb-3 space-y-3">
                      <Separator />

                      {/* API Key input */}
                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-muted-foreground">API Key</label>
                        <div className="flex gap-2">
                          <Input
                            type="password"
                            placeholder={`Enter ${platform.name} API key...`}
                            value={config?.apiKey || ""}
                            onChange={(e) => updateConfig(platform.id, { apiKey: e.target.value })}
                            className="h-8 text-xs bg-background font-mono"
                          />
                        </div>
                      </div>

                      {/* API Features */}
                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-muted-foreground">Available API Features</label>
                        <div className="flex flex-wrap gap-1">
                          {platform.apiFeatures.map((feat) => (
                            <Badge key={feat} variant="outline" className="text-[10px] cursor-default">
                              {feat}
                            </Badge>
                          ))}
                        </div>
                      </div>

                      {/* API Docs link */}
                      {docs && (
                        <div className="space-y-1.5">
                          <label className="text-xs font-medium text-muted-foreground">Documentation</label>
                          <p className="text-[11px] text-muted-foreground leading-relaxed">{docs.description}</p>
                          <div className="flex items-center gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-7 text-[11px] gap-1"
                              onClick={() => window.open(docs.url, "_blank", "noopener,noreferrer")}
                            >
                              <ExternalLink className="size-3" />
                              API Docs
                            </Button>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-7 text-[11px] gap-1"
                                  onClick={() => copyEndpoint(docs.url, platform.id)}
                                >
                                  {copiedId === platform.id ? (
                                    <Check className="size-3 text-primary" />
                                  ) : (
                                    <Copy className="size-3" />
                                  )}
                                  {copiedId === platform.id ? "Copied" : "Copy URL"}
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>Copy docs URL</TooltipContent>
                            </Tooltip>
                          </div>
                        </div>
                      )}

                      {/* Example endpoint */}
                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-muted-foreground">Example Search Endpoint</label>
                        <div className="flex items-center gap-2 rounded-md bg-background p-2 font-mono text-[10px] text-muted-foreground">
                          <code className="flex-1 truncate">
                            {platform.url}/api/search?q={"'{query}'"}
                          </code>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                className="size-5 shrink-0"
                                onClick={() => copyEndpoint(`${platform.url}/api/search?q={query}`, `${platform.id}-endpoint`)}
                                aria-label="Copy endpoint"
                              >
                                {copiedId === `${platform.id}-endpoint` ? (
                                  <Check className="size-2.5 text-primary" />
                                ) : (
                                  <Copy className="size-2.5" />
                                )}
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>Copy endpoint</TooltipContent>
                          </Tooltip>
                        </div>
                      </div>

                      {/* Categories */}
                      <div className="flex items-center gap-2">
                        <Info className="size-3 text-muted-foreground" />
                        <span className="text-[10px] text-muted-foreground">
                          Categories: {platform.category.join(", ")} | Region: {platform.region} | Country: {platform.country}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </ScrollArea>

        {/* Footer */}
        <div className="border-t border-border px-5 py-3 bg-muted/30">
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            API keys are stored locally in your browser. Connect platform APIs to enable
            direct search, analytics, and content management from within OmniVid.
          </p>
        </div>
      </SheetContent>
    </Sheet>
  );
}
