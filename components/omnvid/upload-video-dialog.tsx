"use client";

import { useCallback, useRef, useState } from "react";
import {
  Cloud,
  Coins,
  FileUp,
  FolderUp,
  Hash,
  Loader2,
  Plus,
  Server,
  Subtitles,
  Users,
  Video,
} from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import { StorageDialog } from "@/components/omnvid/storage-dialog";
import { getActiveProviderId, getProvider } from "@/lib/native-storage/registry";
import {
  normalizeTags,
  probeDuration,
  saveNativeVideo,
  formatTimecode,
} from "@/lib/native-videos";
import { getActiveMode } from "@/lib/adult-mode";
import { getActiveChannel } from "@/lib/profile-store";

const VIDEO_ACCEPT = "video/*";

export function UploadVideoDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { activeProfile, refresh } = useOmnvid();
  const mode = getActiveMode(activeProfile.id);
  const platformName = mode === "adult" ? "Spectrum" : "Prism";
  const [file, setFile] = useState<File | null>(null);
  const [srtFile, setSrtFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [tagsRaw, setTagsRaw] = useState("");
  const [srtText, setSrtText] = useState<string | undefined>(undefined);
  const [duration, setDuration] = useState<number | undefined>(undefined);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [storageOpen, setStorageOpen] = useState(false);
  const [community, setCommunity] = useState(false);
  const [pricing, setPricing] = useState<"free" | "paid">("free");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const srtInputRef = useRef<HTMLInputElement>(null);

  const reset = useCallback(() => {
    setFile(null);
    setSrtFile(null);
    setTitle("");
    setDescription("");
    setTagsRaw("");
    setSrtText(undefined);
    setDuration(undefined);
    setError("");
    setCommunity(false);
  }, []);

  const close = useCallback(() => {
    reset();
    onOpenChange(false);
  }, [onOpenChange, reset]);

  const handleFiles = useCallback(
    (files: FileList | null) => {
      const video = files?.item(0);
      if (!video) return;
      if (!video.type.startsWith("video/") && !/\.(mp4|webm|ogg|m4v|mov|mkv)$/i.test(video.name)) {
        setError("Please choose a video file.");
        return;
      }
      setError("");
      setFile(video);
      setDuration(undefined);
      if (!title.trim()) setTitle(video.name.replace(/\.[^.]+$/, ""));
      probeDuration(video).then((d) => setDuration(d));
    },
    [title],
  );

  const handleSrtFiles = useCallback((files: FileList | null) => {
    const sub = files?.item(0);
    if (!sub) return;
    setSrtFile(sub);
    sub
      .text()
      .then((text) => setSrtText(text))
      .catch(() => setSrtText(undefined));
  }, []);

  const handleSave = useCallback(async () => {
    setError("");
    if (!file) {
      setError("Choose a video file to upload first.");
      return;
    }
    if (!title.trim()) {
      setError("Enter a video heading (title).");
      return;
    }
    setSaving(true);
    try {
      const tags = tagsRaw
        .split(/[,\s]+/)
        .map((tag) => tag.trim())
        .filter(Boolean);
      await saveNativeVideo(activeProfile.id, getActiveChannel(activeProfile.id, mode)?.name ?? activeProfile.name, file, {
        title: title.trim(),
        description,
        tags,
        srt: srtText,
        pricing,
      }, mode, community);
      reset();
      refresh();
      // Notify the app that the upload list changed.
      window.dispatchEvent(new CustomEvent("omnvid:native-videos-changed"));
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to upload the video.");
    } finally {
      setSaving(false);
    }
  }, [activeProfile.id, mode, description, file, onOpenChange, pricing, refresh, reset, srtText, title, tagsRaw, community]);

  const tags = normalizeTags(
    tagsRaw
      .split(/[,\s]+/)
      .map((t) => t.trim())
      .filter(Boolean),
  );

  return (
    <>
    <Dialog open={open} onOpenChange={(v) => { if (!v) close(); else onOpenChange(v); }}>
      <DialogContent className="flex max-w-lg max-h-[92vh] flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Plus className="size-5 text-primary" />
            Upload a video
          </DialogTitle>
          <DialogDescription>
            Add your own private video to {platformName}. It is stored locally in this browser —
            heading, description, hashtags, upload time and channel are captured automatically.
            Uploads in this mode appear only under {platformName} and stay separate from the other mode.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto pr-1">
          <div className="flex flex-col gap-4">
          {/* Source — local file or folder */}
          <div className="flex flex-col gap-1.5">
            <Label>Video file</Label>
            <div
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                handleFiles(e.dataTransfer.files);
              }}
              className={`flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-6 text-center transition-colors ${
                dragOver ? "border-primary bg-primary/5" : "border-border bg-card/30"
              }`}
            >
              {file ? (
                <div className="flex flex-col items-center gap-1">
                  <Video className="size-6 text-primary" />
                  <span className="text-sm font-medium">{file.name}</span>
                  <span className="text-[11px] text-muted-foreground">
                    {(file.size / (1024 * 1024)).toFixed(1)} MB
                    {duration ? ` · ${formatTimecode(duration)}` : ""}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="mt-1 text-xs"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    Choose a different file
                  </Button>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-1 text-muted-foreground">
                  <FileUp className="size-6" />
                  <span className="text-sm">Drag a video here or browse</span>
                </div>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => fileInputRef.current?.click()}
              >
                <FileUp className="size-3.5" />
                Browse files
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => folderInputRef.current?.click()}
              >
                <FolderUp className="size-3.5" />
                Browse folder
              </Button>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept={VIDEO_ACCEPT}
              className="hidden"
              onChange={(e) => handleFiles(e.target.files)}
            />
            <input
              ref={folderInputRef}
              type="file"
              accept={VIDEO_ACCEPT}
              // webkitdirectory allows picking a whole folder.
              {...({ "webkitdirectory": "" } as object)}
              className="hidden"
              onChange={(e) => handleFiles(e.target.files)}
            />
          </div>

          {/* Heading */}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="upload-title">Video heading</Label>
            <Input
              id="upload-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Give your video a title"
            />
          </div>

          {/* Description */}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="upload-description">Description</Label>
            <Textarea
              id="upload-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add a description or notes (optional)"
              rows={3}
            />
          </div>

          {/* Hashtags */}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="upload-tags">
              <span className="inline-flex items-center gap-1">
                <Hash className="size-3.5" /> Hashtags
              </span>
            </Label>
            <Input
              id="upload-tags"
              value={tagsRaw}
              onChange={(e) => setTagsRaw(e.target.value)}
              placeholder="e.g. tutorial, cooking, 4k"
            />
            {tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {tags.map((tag) => (
                  <Badge key={tag} variant="secondary" className="text-[11px]">
                    #{tag}
                  </Badge>
                ))}
              </div>
            )}
          </div>

          {/* Community channel */}
          <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card/40 p-3">
            <div className="flex flex-col gap-0.5">
              <Label className="flex items-center gap-1.5">
                <Users className="size-3.5" /> Community channel
              </Label>
              <p className="text-[11px] text-muted-foreground">
                Upload to the Community channel instead of your personal channel.
                An allowed community can upload videos here.
              </p>
            </div>
            <Switch
              checked={community}
              onCheckedChange={setCommunity}
              aria-label="Upload to Community channel"
            />
          </div>

          {/* Free / Paid — a video can be free or paid. */}
          <div className="flex flex-col gap-1.5">
            <Label className="flex items-center gap-1.5">
              <Coins className="size-3.5" /> Access
            </Label>
            <p className="text-[11px] text-muted-foreground">
              Mark this video as free or paid. It drives the Free / Paid filter in search.
            </p>
            <div
              className="inline-flex gap-1 rounded-lg border border-border bg-card/40 p-1"
              role="group"
              aria-label="Access"
            >
              <Button
                type="button"
                size="sm"
                variant={pricing === "free" ? "default" : "ghost"}
                className="min-w-24 gap-1.5"
                aria-pressed={pricing === "free"}
                onClick={() => setPricing("free")}
              >
                Free
              </Button>
              <Button
                type="button"
                size="sm"
                variant={pricing === "paid" ? "default" : "ghost"}
                className="min-w-24 gap-1.5"
                aria-pressed={pricing === "paid"}
                onClick={() => setPricing("paid")}
              >
                Paid
              </Button>
            </div>
          </div>

          {/* Subtitles */}
          <div className="flex flex-col gap-1.5">
            <Label>Subtitles (SRT, optional)</Label>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => srtInputRef.current?.click()}
            >
              <Subtitles className="size-3.5" />
              {srtFile ? srtFile.name : "Attach an .srt file"}
            </Button>
            <input
              ref={srtInputRef}
              type="file"
              accept=".srt,text/plain"
              className="hidden"
              onChange={(e) => handleSrtFiles(e.target.files)}
            />
          </div>

          {/* Channel + storage note */}
          <div className="flex flex-col gap-2 rounded-lg border border-border bg-card/40 p-3 text-xs text-muted-foreground">
            <div className="flex items-center gap-2">
              <Cloud className="size-4 shrink-0 text-primary" />
              <span>
                Channel: <span className="font-medium text-foreground">{getActiveChannel(activeProfile.id, mode)?.name ?? activeProfile.name}</span>
                — auto-stored, not editable. Upload time is recorded automatically.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5">
                <Server className="size-3.5 text-muted-foreground" />
                Storage:{" "}
                <span className="font-medium text-foreground">
                  {getProvider(getActiveProviderId(activeProfile.id))?.displayName ?? "Local"}
                </span>
              </span>
              <button
                type="button"
                onClick={() => setStorageOpen(true)}
                className="ml-auto rounded bg-primary/15 px-2 py-0.5 font-medium text-primary hover:bg-primary/25"
              >
                Change storage
              </button>
            </div>
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={close} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={saving || !file || !title.trim()}>
            {saving ? (
              <>
                <Loader2 className="size-4 animate-spin" /> Uploading…
              </>
            ) : (
              <>
                <Plus className="size-4" /> Upload video
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <StorageDialog open={storageOpen} onOpenChange={setStorageOpen} />
    </>
  );
}
