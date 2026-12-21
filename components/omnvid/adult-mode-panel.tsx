"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ExternalLink,
  EyeOff,
  Film,
  Link2,
  Lock,
  Play,
  Search,
  ShieldCheck,
  ShieldX,
  Cloud,
  Trash2,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { appConfirm } from "@/components/omnvid/app-dialog-provider";
import { Input } from "@/components/ui/input";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import { useAdultFeed, useAdultSearch } from "@/hooks/use-adult-feed";
import {
  disableAdultMode,
  enableAdultMode,
  getAdultStatus,
  lockAdultMode,
  reEnableAdultMode,
  removeAdultMode,
  verifyAdultPin,
  type AdultStatus,
} from "@/lib/adult-mode";
import { ADULT_CATEGORIES, ADULT_CATEGORY_ALL, adultCategoryById, adultSubcategoryById, adultSubcategoriesOf, adultParentOfSubcategory } from "@/lib/adult-categories";
import {
  adultSiteById,
  adultSiteType,
  ADULT_SITE_TYPES,
  filterSitesByCategory,
  resolveVideoFromUrl,
  siteLink,
  validAdultSites,
  type AdultSite,
} from "@/lib/adult-sites";
import type { MediaItem } from "@/lib/aggregator/types";
import { VideoCard } from "@/components/video-card";
import { VideoPlayer } from "@/components/video-player";
import { UploadVideoDialog } from "@/components/omnvid/upload-video-dialog";
import { StorageDialog } from "@/components/omnvid/storage-dialog";
import { NativeVideoPlayer } from "@/components/native-video-player";
import {
  deleteNativeVideo,
  listNativeVideos,
  formatTimecode,
  type NativeVideo,
} from "@/lib/native-videos";

export function AdultModePanel() {
  const { activeProfile } = useOmnvid();
  const profileId = activeProfile.id;

  const [status, setStatus] = useState<AdultStatus>(() => getAdultStatus(profileId));
  const [dob, setDob] = useState("");
  const [pin, setPin] = useState("");
  const [confirm, setConfirm] = useState("");
  const [enableError, setEnableError] = useState<string | null>(null);
  const [unlockPin, setUnlockPin] = useState("");
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(() => {
    setStatus(getAdultStatus(profileId));
    // Let the shell know the mode state changed so it can switch views.
    window.dispatchEvent(new Event("omnvid:adult-status-change"));
  }, [profileId]);

  useEffect(() => {
    refresh();
    setDob("");
    setPin("");
    setConfirm("");
    setUnlockPin("");
    setEnableError(null);
    setUnlockError(null);
  }, [refresh]);

  useEffect(() => {
    const timer = setInterval(refresh, 60_000);
    return () => clearInterval(timer);
  }, [refresh]);

  const handleEnable = async () => {
    setEnableError(null);
    // If credentials were saved before (mode was disabled), only the PIN is
    // needed — the date of birth is reused. Otherwise set up DOB + PIN.
    if (status.hasSavedCredentials) {
      setBusy(true);
      try {
        await reEnableAdultMode(profileId, pin);
        refresh();
      } catch (error) {
        setEnableError(error instanceof Error ? error.message : "Could not enable Unrestricted Mode.");
      } finally {
        setBusy(false);
      }
      return;
    }
    if (pin !== confirm) {
      setEnableError("PINs do not match.");
      return;
    }
    setBusy(true);
    try {
      await enableAdultMode(profileId, dob, pin);
      refresh();
    } catch (error) {
      setEnableError(error instanceof Error ? error.message : "Could not enable Unrestricted Mode.");
    } finally {
      setBusy(false);
    }
  };

  const handleUnlock = async () => {
    setUnlockError(null);
    setBusy(true);
    try {
      await verifyAdultPin(profileId, unlockPin);
      refresh();
    } catch (error) {
      setUnlockError(error instanceof Error ? error.message : "Could not unlock.");
    } finally {
      setBusy(false);
    }
  };

  const handleDisable = async () => {
    if (!await appConfirm("Turn off Unrestricted Mode? Your date of birth and PIN are kept, so you can re-enable with your PIN anytime.", "Turn off Unrestricted Mode")) return;
    disableAdultMode(profileId);
    refresh();
  };

  const handleRemove = async () => {
    if (!await appConfirm("Delete all saved Unrestricted Mode data (date of birth and PIN)? You will need to set it up again.", "Delete Unrestricted Mode data")) return;
    removeAdultMode(profileId);
    refresh();
  };

  const handleLock = () => {
    lockAdultMode(profileId);
    refresh();
  };

  // Not eligible (child profile) — the tab normally won't appear, but guard anyway.
  if (!status.eligible) {
    return (
      <div className="mx-auto flex max-w-2xl flex-col items-center gap-3 p-8 text-center">
        <ShieldX className="size-8 text-muted-foreground" aria-hidden="true" />
        <p className="text-sm font-medium text-foreground">Unrestricted Mode is not available</p>
        <p className="text-xs text-muted-foreground">
          Unrestricted Mode is only available to adult (non-child) profiles.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 p-4 lg:p-6">
      <header className="flex items-center gap-3">
        <ShieldCheck className="size-6 text-primary" aria-hidden="true" />
        <div>
          <h1 className="text-lg font-semibold text-foreground">Unrestricted Mode</h1>
          <p className="text-xs text-muted-foreground">
            A separate discovery environment combining standard platforms and additional sources, including material conventional platforms may restrict.
            The current 18+ date-of-birth step is self-declaration, not actual age verification; a privacy-preserving verification system is planned separately.
          </p>
        </div>
      </header>

      {/* Status card */}
      <div className="rounded-xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
          <span
            className={`flex items-center gap-2 ${status.enabled ? "text-foreground" : "text-muted-foreground"}`}
          >
            <span
              className={`size-2 rounded-full ${status.enabled ? "bg-green-500" : "bg-muted-foreground"}`}
            />
            {status.enabled ? "Enabled" : status.hasSavedCredentials ? "Off (data saved)" : "Not enabled"}
          </span>
          <span
            className={`flex items-center gap-2 ${status.unlocked ? "text-foreground" : "text-muted-foreground"}`}
          >
            <Lock className="size-3.5" />
            {status.unlocked ? "Unlocked" : status.enabled ? "Locked" : "—"}
          </span>
          {status.lockedUntil && (
            <span className="text-xs text-destructive">
              Locked until {new Date(status.lockedUntil).toLocaleTimeString()}
            </span>
          )}
        </div>
      </div>

      {/* Enable / re-enable flow */}
      {!status.enabled && (
        <section className="rounded-xl border border-border bg-card p-4">
          {status.hasSavedCredentials ? (
            <>
              <h2 className="mb-3 text-sm font-semibold text-foreground">Re-enable Unrestricted Mode</h2>
              <p className="mb-4 text-xs text-muted-foreground">
                Your date of birth and PIN are already saved. Enter your PIN to turn Unrestricted Mode back
                on — no need to re-enter the date of birth.
              </p>
              <div className="flex max-w-xs gap-2">
                <Input
                  type="password"
                  inputMode="numeric"
                  placeholder="Enter PIN"
                  value={pin}
                  onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 8))}
                  className="h-10"
                  onKeyDown={(event) => event.key === "Enter" && handleEnable()}
                />
                <Button onClick={handleEnable} disabled={busy || !pin}>
                  Re-enable
                </Button>
              </div>
              {enableError && <p className="mt-3 text-xs text-destructive">{enableError}</p>}
              <div className="mt-4">
                <Button variant="destructive" size="sm" onClick={handleRemove}>
                  Delete saved data instead
                </Button>
              </div>
            </>
          ) : (
            <>
              <h2 className="mb-3 text-sm font-semibold text-foreground">Enable Unrestricted Mode</h2>
              <p className="mb-4 text-xs text-muted-foreground">
                Confirm you are 18 or older and choose a 4–8 digit PIN. The date of birth is a
                self-declaration, not a real age check. It is saved once so you only enter it now.
              </p>
              <div className="grid gap-4 sm:grid-cols-3">
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-foreground">Date of birth</span>
                  <Input
                    type="date"
                    value={dob}
                    onChange={(event) => setDob(event.target.value)}
                    max={new Date().toISOString().slice(0, 10)}
                    className="h-10"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-foreground">PIN (4–8 digits)</span>
                  <Input
                    type="password"
                    inputMode="numeric"
                    value={pin}
                    onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 8))}
                    className="h-10"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-foreground">Confirm PIN</span>
                  <Input
                    type="password"
                    inputMode="numeric"
                    value={confirm}
                    onChange={(event) => setConfirm(event.target.value.replace(/\D/g, "").slice(0, 8))}
                    className="h-10"
                  />
                </label>
              </div>
              {enableError && <p className="mt-3 text-xs text-destructive">{enableError}</p>}
              <div className="mt-4">
                <Button onClick={handleEnable} disabled={busy || !dob || !pin}>
                  Enable Unrestricted Mode
                </Button>
              </div>
            </>
          )}
        </section>
      )}

      {/* Unlock flow */}
      {status.enabled && !status.unlocked && (
        <section className="rounded-xl border border-border bg-card p-4">
          <h2 className="mb-3 text-sm font-semibold text-foreground">Unlock Unrestricted Mode</h2>
          <p className="mb-4 text-xs text-muted-foreground">
            Unrestricted Mode is locked. Enter the PIN to unlock it for 30 minutes.
          </p>
          <div className="flex max-w-xs gap-2">
            <Input
              type="password"
              inputMode="numeric"
              placeholder="Enter PIN"
              value={unlockPin}
              onChange={(event) => setUnlockPin(event.target.value.replace(/\D/g, "").slice(0, 8))}
              className="h-10"
              onKeyDown={(event) => event.key === "Enter" && handleUnlock()}
            />
            <Button onClick={handleUnlock} disabled={busy || !unlockPin}>
              Unlock
            </Button>
          </div>
          {unlockError && <p className="mt-3 text-xs text-destructive">{unlockError}</p>}
          <div className="mt-4 flex gap-2">
            <Button variant="outline" size="sm" onClick={handleLock}>
              Lock now
            </Button>
            <Button variant="destructive" size="sm" onClick={handleDisable}>
              Turn off
            </Button>
          </div>
        </section>
      )}

      {/* Unlocked: full video experience + site directory */}
      {status.enabled && status.unlocked && (
        <UnlockedExperience onLock={handleLock} onDisable={handleDisable} onRemove={handleRemove} />
      )}
    </div>
  );
}

function UnlockedExperience({
  onLock,
  onDisable,
  onRemove,
}: {
  onLock: () => void;
  onDisable: () => void;
  onRemove: () => void;
}) {
  const { activeProfile } = useOmnvid();
  const [view, setView] = useState<"videos" | "uploads" | "sites">("videos");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [storageOpen, setStorageOpen] = useState(false);
  const [uploads, setUploads] = useState<NativeVideo[]>(() =>
      listNativeVideos(activeProfile.id, "adult"),
    );
  const [playing, setPlaying] = useState<NativeVideo | null>(null);

  const refreshUploads = () => {
    // Unrestricted Mode panel: only show this profile's Unrestricted uploads — normal
    // mode uploads (Prism) must never appear here.
    setUploads(listNativeVideos(activeProfile.id, "adult"));
  };

  useEffect(() => {
    const handler = () => refreshUploads();
    window.addEventListener("omnvid:native-videos-changed", handler);
    return () => window.removeEventListener("omnvid:native-videos-changed", handler);
  }, []);

  return (
    <section className="rounded-xl border border-border bg-card p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-lg border border-border p-0.5">
          <Button
            type="button"
            size="sm"
            variant={view === "videos" ? "default" : "ghost"}
            onClick={() => setView("videos")}
            className="gap-1.5"
          >
            <Film className="size-3.5" /> Videos
          </Button>
          <Button
            type="button"
            size="sm"
            variant={view === "uploads" ? "default" : "ghost"}
            onClick={() => setView("uploads")}
            className="gap-1.5"
          >
            <Upload className="size-3.5" /> Uploads
          </Button>
          <Button
            type="button"
            size="sm"
            variant={view === "sites" ? "default" : "ghost"}
            onClick={() => setView("sites")}
            className="gap-1.5"
          >
            <Link2 className="size-3.5" /> Sites
          </Button>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setStorageOpen(true)} className="gap-1.5">
            <Cloud className="size-3.5" /> Storage
          </Button>
          <Button size="sm" onClick={() => setUploadOpen(true)} className="gap-1.5">
            <Upload className="size-3.5" /> Upload
          </Button>
          <Button variant="outline" size="sm" onClick={onLock}>
            <EyeOff className="size-3.5" />
            Lock now
          </Button>
          <Button variant="destructive" size="sm" onClick={onDisable}>
            Turn off
          </Button>
          <Button variant="ghost" size="sm" onClick={onRemove} className="text-muted-foreground">
            Delete data
          </Button>
        </div>
      </div>
      {view === "videos" ? (
        <VideosView />
      ) : view === "uploads" ? (
        <UploadsView uploads={uploads} onPlay={setPlaying} onUploaded={refreshUploads} />
      ) : (
        <SitesView />
      )}

      <UploadVideoDialog
        open={uploadOpen}
        onOpenChange={(v) => {
          setUploadOpen(v);
          if (!v) refreshUploads();
        }}
        community={false}
      />
      <StorageDialog open={storageOpen} onOpenChange={setStorageOpen} />
      <NativeVideoPlayer video={playing} onOpenChange={(open) => !open && setPlaying(null)} />
    </section>
  );
}

/** Resolves a category or subcategory id to a display label. */
function adultFilterLabel(id: string): string {
  if (!id || id === ADULT_CATEGORY_ALL) return "All";
  const sub = adultSubcategoryById(id);
  if (sub) return sub.name;
  const cat = adultCategoryById(id);
  return cat?.name ?? id;
}

/** Renders the adult category taxonomy as a two-level chip tree. */
function CategoryChips({
  category,
  onSelect,
}: {
  category: string;
  onSelect: (id: string) => void;
}) {
  const activeParent = adultParentOfSubcategory(category)?.id ?? (adultCategoryById(category)?.id ?? null);
  const subs = activeParent ? adultCategoryById(activeParent)?.subcategories ?? [] : [];
  const parentColor = activeParent ? adultCategoryById(activeParent)?.color ?? "#888" : "#888";

  return (
    <div className="mb-4 flex flex-col gap-2" role="group" aria-label="Filter by category">
      <div className="flex flex-wrap gap-1.5">
        {[ADULT_CATEGORY_ALL, ...ADULT_CATEGORIES.map((c) => c.id)].map((id) => {
          const active = category === id;
          const label = id === ADULT_CATEGORY_ALL ? "All" : adultCategoryById(id)?.name ?? id;
          const color = id === ADULT_CATEGORY_ALL ? "#888" : adultCategoryById(id)?.color ?? "#888";
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelect(id)}
              aria-pressed={active}
              className={
                "flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors " +
                (active
                  ? "border-foreground bg-foreground text-background"
                  : "border-border bg-background text-muted-foreground hover:text-foreground")
              }
            >
              <span
                className="size-1.5 rounded-full"
                style={{ backgroundColor: color }}
                aria-hidden="true"
              />
              {label}
            </button>
          );
        })}
      </div>
      {subs.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pl-1.5">
          {subs.map((sub) => {
            const active = category === sub.id;
            return (
              <button
                key={sub.id}
                type="button"
                onClick={() => onSelect(sub.id)}
                aria-pressed={active}
                className={
                  "flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors " +
                  (active
                    ? "border-foreground bg-foreground text-background"
                    : "border-border bg-background text-muted-foreground hover:text-foreground")
                }
              >
                <span
                  className="size-1 rounded-full"
                  style={{ backgroundColor: parentColor }}
                  aria-hidden="true"
                />
                {sub.name}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function VideosView() {
  const [category, setCategory] = useState("all");
  const [sourceType, setSourceType] = useState<"all" | import("@/lib/adult-sites").AdultSiteType>("all");
  const [query, setQuery] = useState("");
  const [playing, setPlaying] = useState<MediaItem | null>(null);
  const [urlInput, setUrlInput] = useState("");
  const [urlError, setUrlError] = useState<string | null>(null);

  const feed = useAdultFeed("trending", category);
  const search = useAdultSearch(query);

  const searching = query.trim().length >= 2;
  const allItems = searching ? search.data?.items ?? [] : feed.data?.items ?? [];

  // Filter videos by the source site's category or subcategory (client-side).
  const items = useMemo(() => {
    const subjectFiltered = category === "all" ? allItems : (() => {
      const subIds = new Set(adultSubcategoriesOf(category).map((s) => s.id));
      return allItems.filter((item) => {
        const cats = adultSiteById(item.platformId)?.categories ?? [];
        return subIds.size > 0 ? cats.some((c) => subIds.has(c)) : cats.includes(category);
      });
    })();
    return sourceType === "all" ? subjectFiltered : subjectFiltered.filter((item) => adultSiteType(adultSiteById(item.platformId)) === sourceType);
  }, [allItems, category, sourceType]);

  const sources = searching ? search.data?.sources : feed.data?.sources;

  const playFromUrl = () => {
    setUrlError(null);
    const item = resolveVideoFromUrl(urlInput);
    if (!item) {
      setUrlError("Couldn't recognise that URL. Paste a video page URL from a configured site.");
      return;
    }
    setPlaying(item);
    setUrlInput("");
  };

  return (
    <div>
      <SourceTypeTabs sites={validAdultSites()} value={sourceType} onChange={setSourceType} />
      <CategoryChips category={category} onSelect={setCategory} />

      {/* Play a video directly from a URL */}
      <div className="mb-4 rounded-lg border border-border bg-background p-3">
        <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-foreground">
          <Play className="size-3.5" aria-hidden="true" />
          Play a video by URL
        </label>
        <div className="flex gap-2">
          <Input
            value={urlInput}
            onChange={(event) => setUrlInput(event.target.value)}
            placeholder="https://www.pornhub.com/view_video.php?viewkey=..."
            aria-label="Video URL"
            className="h-10"
            onKeyDown={(event) => event.key === "Enter" && playFromUrl()}
          />
          <Button onClick={playFromUrl} disabled={!urlInput.trim()}>
            Play
          </Button>
        </div>
        {urlError && <p className="mt-1.5 text-xs text-destructive">{urlError}</p>}
        <p className="mt-1.5 text-[11px] text-muted-foreground">
          Paste any video page URL from a configured site to play it instantly in the built-in
          player.
        </p>
      </div>

      <div className="relative mb-4 max-w-md">
        <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search Unrestricted videos"
          aria-label="Search Unrestricted videos"
          className="h-10 pl-9"
        />
      </div>

      {/* Source status line */}
      {sources && sources.length > 0 && (
        <p className="mb-3 text-xs text-muted-foreground">
          {sources.filter((s) => s.state === "ok").length} of {sources.length} sources loaded
          {searching ? ` · searching "${query}"` : ""}.
        </p>
      )}

      {feed.error && <p className="mb-3 text-xs text-destructive">{feed.error.message}</p>}

      {items.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border p-8 text-center">
          <Film className="size-6 text-muted-foreground" aria-hidden="true" />
          <p className="text-sm font-medium text-foreground">
            {searching ? "No videos found" : "No videos loaded yet"}
          </p>
          <p className="max-w-md text-xs text-muted-foreground">
            {searching
              ? "Try a different search term or a different category."
              : "Feeds load on demand from each site. If a site can't be reached or blocks access, use “Play a video by URL” above to play a specific video directly, or browse a site from the Sites tab."}
          </p>
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((item) => (
            <li key={item.id}>
              <VideoCard item={item} onPlay={setPlaying} compact />
            </li>
          ))}
        </ul>
      )}

      <VideoPlayer item={playing} onOpenChange={(open) => !open && setPlaying(null)} />
    </div>
  );
}

function UploadsView({
  uploads,
  onPlay,
  onUploaded,
}: {
  uploads: NativeVideo[];
  onPlay: (video: NativeVideo) => void;
  onUploaded: () => void;
}) {
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async (video: NativeVideo) => {
    if (!await appConfirm(`Delete "${video.title}"? This removes the stored file and cannot be undone.`, "Delete video")) return;
    setDeleting(true);
    try {
      await deleteNativeVideo(video.id);
      onUploaded();
    } finally {
      setDeleting(false);
    }
  };

  if (uploads.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border p-8 text-center">
        <Upload className="size-6 text-muted-foreground" aria-hidden="true" />
        <p className="text-sm font-medium text-foreground">No uploads yet</p>
        <p className="max-w-md text-xs text-muted-foreground">
          Use the Upload button above to add your own private videos. They play in the built-in
          player with captions, speed, and full controls.
        </p>
      </div>
    );
  }

  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {uploads.map((video) => (
        <li
          key={video.id}
          className="group flex flex-col overflow-hidden rounded-xl border border-border bg-background"
        >
          <button
            type="button"
            onClick={() => onPlay(video)}
            className="relative block aspect-video w-full overflow-hidden bg-muted text-left"
            aria-label={`Play ${video.title}`}
          >
            <span className="absolute inset-0 flex items-center justify-center text-2xl font-bold text-violet-500/70">
              NV
            </span>
            <span className="absolute left-2 top-2 rounded bg-violet-500/90 px-1.5 py-0.5 text-[10px] font-bold text-white">
              My Videos
            </span>
            {video.durationSeconds ? (
              <span className="absolute bottom-2 right-2 rounded bg-background/85 px-1.5 py-0.5 text-[11px] font-medium">
                {formatTimecode(video.durationSeconds)}
              </span>
            ) : null}
          </button>
          <div className="flex flex-1 flex-col gap-1.5 p-3">
            <h3 className="line-clamp-2 text-sm font-medium leading-snug">{video.title}</h3>
            <p className="truncate text-xs text-muted-foreground">{video.channel}</p>
            <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
              <span>{video.views} views</span>
              <span aria-hidden="true">·</span>
              <span>{new Date(video.uploadedAt).toLocaleDateString()}</span>
            </div>
            <div className="mt-auto flex justify-end pt-1">
              <Button
                variant="ghost"
                size="icon"
                className="size-7 text-destructive hover:text-destructive"
                onClick={() => handleDelete(video)}
                disabled={deleting}
                aria-label="Delete video"
              >
                <Trash2 className="size-3.5" />
              </Button>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

function SitesView() {
  const [category, setCategory] = useState("all");
  const [sourceType, setSourceType] = useState<"all" | import("@/lib/adult-sites").AdultSiteType>("all");
  const [query, setQuery] = useState("");

  const sites = validAdultSites();
  const byType = sourceType === "all" ? sites : sites.filter((site) => adultSiteType(site) === sourceType);
  const byCategory = filterSitesByCategory(byType, category);
  const filtered = query.trim()
    ? byCategory.filter((site) => site.name.toLowerCase().includes(query.trim().toLowerCase()))
    : byCategory;

  return (
    <div>
      <SourceTypeTabs sites={sites} value={sourceType} onChange={setSourceType} />
      <CategoryChips category={category} onSelect={setCategory} />

      <div className="relative mb-4 max-w-md">
        <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search sites"
          aria-label="Search Unrestricted sources"
          className="h-10 pl-9"
        />
      </div>

      {sites.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border p-8 text-center">
          <p className="text-sm font-medium text-foreground">No sites configured</p>
          <p className="max-w-md text-xs text-muted-foreground">
            Edit <code className="rounded bg-muted px-1">lib/adult-sites.ts</code> to add entries.
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          {category !== "all"
            ? `No sites in the “${adultFilterLabel(category)}” category.`
            : `No sites match “${query}”.`}
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((site) => (
            <SiteCard key={site.id} site={site} query={query} />
          ))}
        </ul>
      )}
    </div>
  );
}

function SourceTypeTabs({
  sites,
  value,
  onChange,
}: {
  sites: AdultSite[];
  value: "all" | import("@/lib/adult-sites").AdultSiteType;
  onChange: (value: "all" | import("@/lib/adult-sites").AdultSiteType) => void;
}) {
  return (
    <div className="mb-4 flex flex-wrap gap-1.5" role="tablist" aria-label="Video source types">
      <button type="button" role="tab" aria-selected={value === "all"} onClick={() => onChange("all")} className={value === "all" ? "rounded-md bg-foreground px-3 py-1.5 text-xs font-medium text-background" : "rounded-md border border-border px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground"}>
        All sources <span className="ml-1 opacity-70">({sites.length})</span>
      </button>
      {ADULT_SITE_TYPES.map((type) => {
        const count = sites.filter((site) => adultSiteType(site) === type.id).length;
        return (
          <button key={type.id} type="button" role="tab" aria-selected={value === type.id} onClick={() => onChange(type.id)} title={type.description} className={value === type.id ? "rounded-md bg-foreground px-3 py-1.5 text-xs font-medium text-background" : "rounded-md border border-border px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground"}>
            {type.label} <span className="ml-1 opacity-70">({count})</span>
          </button>
        );
      })}
    </div>
  );
}

function SiteCard({ site, query }: { site: AdultSite; query: string }) {
  const href = siteLink(site, query);
  const cats = (site.categories ?? [])
    .map((id) => {
      const sub = adultSubcategoryById(id);
      if (!sub) return null;
      const parent = adultParentOfSubcategory(id);
      return { id: sub.id, name: sub.name, color: parent?.color ?? "#888" };
    })
    .filter((c): c is NonNullable<typeof c> => Boolean(c));
  const hasVideo = site.kind === "video" && site.embedUrl;
  return (
    <li className="flex flex-col gap-2 rounded-xl border border-border bg-background p-3">
      <div className="flex items-center gap-2">
        <span
          className="size-2 rounded-full"
          style={{ backgroundColor: hasVideo ? "#22c55e" : "#destructive" }}
          aria-hidden="true"
        />
        <span className="truncate text-sm font-medium text-foreground">{site.name}</span>
      </div>
      {cats.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {cats.map((cat) => (
            <span
              key={cat.id}
              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium"
              style={{ backgroundColor: `${cat.color}22`, color: cat.color }}
            >
              <span className="size-1 rounded-full" style={{ backgroundColor: cat.color }} aria-hidden="true" />
              {cat.name}
            </span>
          ))}
        </div>
      )}
      <p className="truncate text-xs text-muted-foreground">{site.url}</p>
      <Button asChild size="sm" variant="outline" className="mt-1 justify-start gap-1.5">
        <a href={href} target="_blank" rel="noopener noreferrer">
          {hasVideo ? "Browse site" : "Open site"}
          <ExternalLink className="size-3.5" aria-hidden="true" />
        </a>
      </Button>
    </li>
  );
}
