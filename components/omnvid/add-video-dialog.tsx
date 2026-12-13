"use client";

import { useState } from "react";
import { Link2, Play, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import {
  addVideoUrl,
  deleteVideoUrl,
  listSections,
  type CustomSection,
} from "@/lib/profile-store";
import { resolveEmbedSrc, currentHostname, dailymotionEmbedUrl } from "@/lib/media";
import type { MediaItem } from "@/lib/aggregator/types";

/** Extract a video ID / embed URL from common platforms. */
function parseVideoUrl(
  raw: string,
  dailymotionPlayerId?: string,
): {
  embedUrl?: string;
  platform?: string;
  ok: boolean;
} {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return { ok: false };
  }
  const host = url.hostname.replace(/^www\./, "");
  const youtube = /(?:youtube\.com|youtu\.be)/.test(host);
  if (youtube) {
    if (url.hostname === "youtu.be") {
      const id = url.pathname.slice(1);
      return { embedUrl: `https://www.youtube.com/embed/${id}`, platform: "YouTube", ok: true };
    }
    const id = url.searchParams.get("v");
    if (id) return { embedUrl: `https://www.youtube.com/embed/${id}`, platform: "YouTube", ok: true };
  }
  if (/vimeo\.com/.test(host)) {
    const id = url.pathname.split("/").filter(Boolean)[0];
    if (id) return { embedUrl: `https://player.vimeo.com/video/${id}`, platform: "Vimeo", ok: true };
  }
  if (/dailymotion\.com/.test(host)) {
    const match = url.pathname.match(/video\/([^/]+)/);
    if (match) {
      // Dailymotion requires a Player ID in embed URLs (else 403 Forbidden).
      // dailymotionEmbedUrl always builds a working URL, using the profile's
      // Player ID when set, otherwise Dailymotion's documented public default.
      return {
        embedUrl: dailymotionEmbedUrl(match[1], dailymotionPlayerId),
        platform: "Dailymotion",
        ok: true,
      };
    }
  }
  // Generic: keep the URL for direct playback; embedding may be blocked.
  return { platform: host, ok: true };
}

interface PreviewVideo {
  id: string;
  url: string;
  title: string;
  platform?: string;
  embedUrl?: string;
}

export function AddVideoDialog({
  open,
  onOpenChange,
  onAdded,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdded?: () => void;
}) {
  const { activeProfile, refresh } = useOmnvid();
  const sections = listSections(activeProfile.id);
  // Dailymotion embeds use the profile's Player ID when set, else the default.
  const dailymotionPlayerId = activeProfile.api?.keys?.DAILYMOTION_PLAYER_ID || undefined;
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [targetSection, setTargetSection] = useState<string>(sections[0]?.id ?? "");
  const [preview, setPreview] = useState<PreviewVideo | null>(null);
  const [error, setError] = useState("");

  const ensureSection = (): CustomSection | null => {
    if (sections.length === 0) return null;
    return sections[0];
  };

  const handlePreview = () => {
    setError("");
    setPreview(null);
    const parsed = parseVideoUrl(url, dailymotionPlayerId);
    if (!parsed.ok) {
      setError("Enter a valid video URL.");
      return;
    }
    const titleValue = title.trim() || "Custom video";
    setPreview({
      id: "preview",
      url: url.trim(),
      title: titleValue,
      platform: parsed.platform,
      embedUrl: parsed.embedUrl,
    });
  };

  const handleAdd = () => {
    setError("");
    const section = ensureSection();
    if (!section) {
      setError("Create a custom section first, then add videos to it.");
      return;
    }
    const parsed = parseVideoUrl(url, dailymotionPlayerId);
    if (!parsed.ok) {
      setError("Enter a valid video URL.");
      return;
    }
    try {
      addVideoUrl(activeProfile.id, section.id, {
        url: url.trim(),
        title: title.trim() || "Custom video",
        platform: parsed.platform,
        tags: [],
      });
      setUrl("");
      setTitle("");
      setPreview(null);
      refresh();
      onAdded?.();
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add video.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) { setUrl(""); setTitle(""); setPreview(null); setError(""); } }}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Link2 className="size-5" />
            Add a custom video URL
          </DialogTitle>
          <DialogDescription>
            Import any video URL. Metadata is parsed and deduplicated before saving to a custom
            section.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="video-url">Video URL</Label>
            <Input
              id="video-url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=..."
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="video-title">Title (optional)</Label>
            <Input
              id="video-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Defaults to 'Custom video'"
            />
          </div>

          {preview && (
            <div className="flex flex-col gap-2 rounded-lg border border-border bg-card/40 p-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">{preview.title}</span>
                {preview.platform && (
                  <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                    {preview.platform}
                  </span>
                )}
              </div>
              <div className="aspect-video w-full overflow-hidden rounded bg-muted">
                {preview.embedUrl ? (
                  <iframe
                    key={preview.id}
                    src={resolveEmbedSrc(
                      {
                        id: preview.id,
                        platformId: "custom",
                        title: preview.title,
                        creator: "",
                        url: preview.url,
                        embedUrl: preview.embedUrl,
                        isLive: false,
                        kind: "long",
                      } as MediaItem,
                      currentHostname(),
                    )}
                    title={preview.title}
                    className="size-full border-0"
                    allow="autoplay; fullscreen; picture-in-picture"
                    allowFullScreen
                  />
                ) : (
                  <div className="flex size-full items-center justify-center text-center text-xs text-muted-foreground">
                    This platform may not allow embedded playback. Open in a new tab to watch.
                  </div>
                )}
              </div>
            </div>
          )}

          {error && <p className="text-sm text-destructive">{error}</p>}

          {sections.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border p-3 text-sm text-muted-foreground">
              No custom sections exist yet. Create one in the Add Video flow or profile settings.
            </p>
          ) : (
            <Button variant="outline" size="sm" onClick={handlePreview}>
              <Play className="size-4" />
              Preview / parse
            </Button>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleAdd}
            disabled={!url.trim() || sections.length === 0}
          >
            <Plus className="size-4" />
            Add to {sections[0]?.name ?? "section"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Renders stored custom URLs with delete control. Used in the browse view. */
export function CustomUrlList({
  profileId,
  sectionId,
  onChange,
}: {
  profileId: string;
  sectionId: string;
  onChange?: () => void;
}) {
  const sections = listSections(profileId);
  const section = sections.find((s) => s.id === sectionId);
  if (!section) return null;

  if (section.videoUrls.length === 0) {
    return <p className="text-xs text-muted-foreground">No custom URLs in this section.</p>;
  }

  return (
    <div className="flex flex-col gap-2">
      {section.videoUrls.map((video) => (
        <div
          key={video.id}
          className="flex items-center gap-2 rounded-lg border border-border bg-card/40 p-2"
        >
          <Play className="size-3.5 shrink-0 text-muted-foreground" />
          <div className="flex flex-col min-w-0 flex-1">
            <span className="truncate text-sm">{video.title}</span>
            <a
              href={video.url}
              target="_blank"
              rel="noopener noreferrer"
              className="truncate text-[10px] text-muted-foreground hover:underline"
            >
              {video.url}
            </a>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="size-7 text-destructive hover:text-destructive"
            onClick={() => {
              deleteVideoUrl(profileId, sectionId, video.id);
              onChange?.();
            }}
            aria-label="Remove video"
          >
            <Trash2 className="size-3.5" />
          </Button>
        </div>
      ))}
    </div>
  );
}
