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
import type { NativeVideo } from "@/lib/native-videos";
import { getActiveChannel } from "@/lib/profile-store";
import { getCommunityChannel } from "@/lib/community-channel";
import { getChannelAccessRules } from "@/lib/channel-access";

const VIDEO_ACCEPT = "video/*";

export function UploadVideoDialog({
  open,
  onOpenChange,
  community,
  communityChannelId,
  onUploaded,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  community: boolean;
  communityChannelId?: string;
  onUploaded?: (video: NativeVideo) => void;
}) {
  const { activeProfile, refresh } = useOmnvid();
  const mode = getActiveMode(activeProfile.id);
  const platformName = mode === "adult" ? "Spectrum" : "Prism";
  const activeChannel = getActiveChannel(activeProfile.id, mode);
  const communityChannel = community && communityChannelId ? getCommunityChannel(activeProfile.id, communityChannelId, "Community") : null;
  const accessRules = community ? (communityChannelId ? getChannelAccessRules(communityChannelId) : null) : (activeChannel ? getChannelAccessRules(activeChannel.id) : null);
  const [file, setFile] = useState<File | null>(null);
  const [previewFile, setPreviewFile] = useState<File | null>(null);
  const [srtFile, setSrtFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [donateUrl, setDonateUrl] = useState("");
  const [tagsRaw, setTagsRaw] = useState("");
  const [srtText, setSrtText] = useState<string | undefined>(undefined);
  const [duration, setDuration] = useState<number | undefined>(undefined);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [storageOpen, setStorageOpen] = useState(false);
  const [pricing, setPricing] = useState<"free" | "paid">("free");
  const [visibility, setVisibility] = useState<"private" | "public">("private");
  const selectedTierEnabled = community
    ? (pricing === "free" ? accessRules?.memberships.freeEnabled : accessRules?.memberships.paidEnabled)
    : (pricing === "free" ? accessRules?.subscriptions.freeEnabled : accessRules?.subscriptions.paidEnabled);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const srtInputRef = useRef<HTMLInputElement>(null);

  const reset = useCallback(() => {
    setFile(null);
    setPreviewFile(null);
    setSrtFile(null);
    setTitle("");
    setDescription("");
    setDonateUrl("");
    setTagsRaw("");
    setSrtText(undefined);
    setDuration(undefined);
    setError("");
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
    if (community && (!communityChannel?.name.trim() || !communityChannelId)) {
      setError("Select and configure a community channel before uploading community videos.");
      return;
    }
    if (!selectedTierEnabled) {
      setError("This access tier is disabled in your channel access rules. Update Channel management or choose an enabled tier.");
      return;
    }
    if (!community && visibility === "private" && pricing === "paid") {
      setError("Private Personal Videos use free personal storage. Make the video public to publish it as paid.");
      return;
    }
    if (visibility === "public" && pricing === "paid" && !previewFile) {
      setError("Public Paid videos require a separate public preview clip. Choose a preview video before uploading.");
      return;
    }
    setSaving(true);
    try {
      const tags = tagsRaw
        .split(/[,\s]+/)
        .map((tag) => tag.trim())
        .filter(Boolean);
      const uploadedVideo = await saveNativeVideo(activeProfile.id, community ? (communityChannel?.name ?? "Community") : (activeChannel?.name ?? activeProfile.name), file, {
        title: title.trim(),
        description,
        donateUrl: donateUrl.trim() || undefined,
        tags,
        srt: srtText,
        pricing,
        visibility,
        previewFile: visibility === "public" && pricing === "paid" ? previewFile ?? undefined : undefined,
        accessModel: community ? "membership" : "subscription",
        accessPrice: pricing === "paid" ? (community ? accessRules?.memberships.paidPrice : accessRules?.subscriptions.paidPrice) : 0,
        channelId: community ? undefined : activeChannel?.id,
        communityChannelId: community ? communityChannelId : undefined,
      }, mode, community);
      onUploaded?.(uploadedVideo);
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
  }, [activeProfile.id, mode, activeChannel, communityChannel, communityChannelId, description, donateUrl, file, previewFile, onOpenChange, onUploaded, pricing, visibility, refresh, reset, selectedTierEnabled, srtText, title, tagsRaw, community]);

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
            Upload to {community ? "Community Videos" : "Personal Videos"}
          </DialogTitle>
          <DialogDescription>
            {community ? "Add a video to the Community Videos area." : "Add a personal video to Personal Videos."} The upload is stored using your selected {platformName} storage provider. Title, description, hashtags, upload time and channel are recorded with the video.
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

          {/* Optional creator support destination for the Donate action. */}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="upload-donate-url">Donation / support link (optional)</Label>
            <Input
              id="upload-donate-url"
              type="url"
              value={donateUrl}
              onChange={(e) => setDonateUrl(e.target.value)}
              placeholder="https://… or payment link"
            />
            <p className="text-xs text-muted-foreground">Viewers can use this link to support the creator.</p>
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

          {/* Free / Paid — a video can be free or paid. */}
          <div className="flex flex-col gap-1.5">
            <Label className="flex items-center gap-1.5">
              <Coins className="size-3.5" /> Access
            </Label>
            <p className="text-[11px] text-muted-foreground">
              {community ? "Choose the membership tier for this community channel." : "Choose the subscription tier for this personal channel."} Free / Paid availability follows this section’s channel management rules.
            </p>
            <div
              className="inline-flex gap-1 rounded-lg border border-border bg-card/40 p-1"
              role="group"
              aria-label="Access"
            >
              <Button
                type="button"
                size="sm"
                disabled={community ? !accessRules?.memberships.freeEnabled : !accessRules?.subscriptions.freeEnabled}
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
                disabled={(community ? !accessRules?.memberships.paidEnabled : !accessRules?.subscriptions.paidEnabled) || (!community && visibility === "private")}
                variant={pricing === "paid" ? "default" : "ghost"}
                className="min-w-24 gap-1.5"
                aria-pressed={pricing === "paid"}
                onClick={() => setPricing("paid")}
              >
                Paid
              </Button>
            </div>
          </div>

          {/* Visibility and pricing form the publishing choice. */}
          <div className="flex flex-col gap-1.5">
            <Label>Publishing</Label>
            <p className="text-[11px] text-muted-foreground">
              {visibility === "private"
                ? (community ? "Private Community video. Access is limited by your community membership rules." : "Private Personal video. Stored for your own use and free to keep.")
                : pricing === "paid"
                  ? "Public Paid: everyone can discover the video and watch its preview. The full original is reserved for authorized subscribers or community members."
                  : "Public Free: everyone can discover and watch the complete video."}
            </p>
            <div className="inline-flex flex-wrap gap-1 rounded-lg border border-border bg-card/40 p-1" role="group" aria-label="Video publishing">
              <Button type="button" size="sm" variant={visibility === "private" ? "default" : "ghost"} aria-pressed={visibility === "private"} onClick={() => { setVisibility("private"); if (!community) setPricing("free"); }}>Private</Button>
              <Button type="button" size="sm" variant={visibility === "public" && pricing === "free" ? "default" : "ghost"} aria-pressed={visibility === "public" && pricing === "free"} onClick={() => { setVisibility("public"); setPricing("free"); }}>Public Free</Button>
              <Button type="button" size="sm" disabled={community ? !accessRules?.memberships.paidEnabled : !accessRules?.subscriptions.paidEnabled} variant={visibility === "public" && pricing === "paid" ? "default" : "ghost"} aria-pressed={visibility === "public" && pricing === "paid"} onClick={() => { setVisibility("public"); setPricing("paid"); }}>Public Paid</Button>
            </div>
          </div>
          {visibility === "public" && pricing === "paid" && (
            <div className="flex flex-col gap-1.5 rounded-lg border border-border bg-card/40 p-3">
              <Label htmlFor="upload-preview">Public preview clip (required)</Label>
              <p className="text-[11px] text-muted-foreground">Select a separate sample, trailer or highlight file. The original full video remains a separate asset.</p>
              <Input id="upload-preview" type="file" accept="video/*,.mp4,.webm,.mov,.m4v" onChange={event => setPreviewFile(event.target.files?.[0] ?? null)} />
              {previewFile && <p className="text-xs text-muted-foreground">Selected: {previewFile.name} · {(previewFile.size / (1024 * 1024)).toFixed(1)} MB</p>}
            </div>
          )}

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
                Channel: <span className="font-medium text-foreground">{community ? communityChannel?.name ?? "Community not configured" : activeChannel?.name ?? activeProfile.name}</span>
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
          <Button onClick={handleSave} disabled={saving || !file || !title.trim() || !selectedTierEnabled || (community && !communityChannel?.avatar) || (visibility === "public" && pricing === "paid" && !previewFile) || (!community && visibility === "private" && pricing === "paid")}>
            {saving ? (
              <>
                <Loader2 className="size-4 animate-spin" /> Uploading…
              </>
            ) : (
              <>
                <Plus className="size-4" /> Upload to {community ? "Community Videos" : "Personal Videos"}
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
