"use client";

import { useCallback, useEffect, useState } from "react";
import { Cloud, FolderOpen, Loader2, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { UploadVideoDialog } from "@/components/omnvid/upload-video-dialog";
import { StorageDialog } from "@/components/omnvid/storage-dialog";
import { NativeVideoPlayer } from "@/components/native-video-player";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import {
  deleteNativeVideo,
  formatTimecode,
  listNativeVideos,
  type NativeVideo,
} from "@/lib/native-videos";
import { getActiveMode } from "@/lib/adult-mode";
import { getProvider } from "@/lib/native-storage/registry";
import { formatAgo, formatCount } from "@/lib/media";

export function MyVideosPanel() {
  const { activeProfile } = useOmnvid();
  const mode = getActiveMode(activeProfile.id);
  const platformName = mode === "adult" ? "Spectrum" : "Prism";
  const [videos, setVideos] = useState<NativeVideo[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [storageOpen, setStorageOpen] = useState(false);
  const [playing, setPlaying] = useState<NativeVideo | null>(null);

  const refresh = useCallback(() => {
    setVideos(listNativeVideos(activeProfile.id, mode));
  }, [activeProfile.id, mode]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    const handler = () => refresh();
    window.addEventListener("omnvid:native-videos-changed", handler);
    window.addEventListener("omnvid:profile-changed", handler);
    return () => {
      window.removeEventListener("omnvid:native-videos-changed", handler);
      window.removeEventListener("omnvid:profile-changed", handler);
    };
  }, [refresh]);

  const handleDelete = async (video: NativeVideo) => {
    if (!confirm(`Delete "${video.title}"? This removes the stored file and cannot be undone.`)) {
      return;
    }
    await deleteNativeVideo(video.id);
    refresh();
  };

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <div className="flex items-center gap-2">
          <FolderOpen className="size-5 text-primary" />
          <div className="flex flex-col">
            <h2 className="text-base font-semibold text-foreground">{platformName}</h2>
            <p className="text-xs text-muted-foreground">
              {videos.length} {videos.length === 1 ? "video" : "videos"} uploaded by this profile · {mode} mode
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setStorageOpen(true)} className="gap-1.5">
            <Cloud className="size-3.5" />
            Storage
          </Button>
          <Button onClick={() => setUploadOpen(true)} size="sm" className="gap-1.5">
            <Upload className="size-4" />
            Upload video
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-4">
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="size-6 animate-spin text-muted-foreground" />
          </div>
        ) : videos.length === 0 ? (
          <Empty>
            <EmptyMedia>
              <Upload className="size-6" />
            </EmptyMedia>
            <EmptyHeader>
              <EmptyTitle>No videos uploaded yet</EmptyTitle>
              <EmptyDescription>
                Upload your own private videos to {platformName}. They are stored locally in this
                browser and playable with the built-in player. Uploads here stay separate from the
                other mode.
              </EmptyDescription>
            </EmptyHeader>
            <Button onClick={() => setUploadOpen(true)} className="gap-1.5">
              <Upload className="size-4" />
              Upload your first video
            </Button>
          </Empty>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {videos.map((video) => (
              <article
                key={video.id}
                className="group flex flex-col overflow-hidden rounded-xl border border-border bg-card transition-colors hover:border-primary/40"
              >
                <button
                  type="button"
                  onClick={() => setPlaying(video)}
                  className="relative block aspect-video w-full overflow-hidden bg-muted text-left"
                  aria-label={`Play ${video.title}`}
                >
                  <span
                    className="absolute inset-0 flex items-center justify-center text-2xl font-bold text-white/70"
                    style={{ color: mode === "adult" ? "#E11D48" : "#7C3AED" }}
                  >
                    {platformName.slice(0, 2).toUpperCase()}
                  </span>
                  <span className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity group-hover:opacity-100">
                    <span className="flex size-12 items-center justify-center rounded-full bg-black/60 text-white">
                      <Upload className="size-5" />
                    </span>
                  </span>
                  <Badge
                    className="absolute left-2 top-2 border-0 text-[10px] font-bold text-white"
                    style={{ backgroundColor: mode === "adult" ? "#E11D48" : "#7C3AED" }}
                  >
                    {platformName}
                  </Badge>
                  {(() => {
                    const prov = getProvider(video.storageProviderId);
                    return prov && prov.id !== "local" ? (
                      <span className="absolute right-2 top-2 rounded bg-black/70 px-1.5 py-0.5 text-[9px] font-medium text-white">
                        {prov.displayName}
                      </span>
                    ) : null;
                  })()}
                  {video.durationSeconds ? (
                    <span className="absolute bottom-2 right-2 rounded-md bg-background/85 px-1.5 py-0.5 text-[11px] font-medium">
                      {formatTimecode(video.durationSeconds)}
                    </span>
                  ) : null}
                </button>

                <div className="flex flex-1 flex-col gap-2 p-3">
                  <h3 className="line-clamp-2 text-sm font-medium leading-snug">
                    {video.title}
                  </h3>
                  <p className="truncate text-xs text-muted-foreground">{video.channel}</p>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                    <span>{formatCount(video.views)} views</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatAgo(video.uploadedAt)}</span>
                    {video.tags.length > 0 && (
                      <span className="ml-auto flex gap-1">
                        {video.tags.slice(0, 2).map((tag) => (
                          <span key={tag} className="rounded bg-muted px-1 py-0.5">
                            #{tag}
                          </span>
                        ))}
                      </span>
                    )}
                  </div>
                  <div className="mt-auto flex justify-end pt-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 text-destructive hover:text-destructive"
                      onClick={() => handleDelete(video)}
                      aria-label="Delete video"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      <UploadVideoDialog open={uploadOpen} onOpenChange={setUploadOpen} />
      <StorageDialog open={storageOpen} onOpenChange={setStorageOpen} />
      <NativeVideoPlayer video={playing} onOpenChange={(open) => !open && setPlaying(null)} />
    </div>
  );
}
