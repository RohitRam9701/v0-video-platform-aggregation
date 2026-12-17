"use client";

import { useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  Bookmark,
  Check,
  Clock,
  Globe,
  Heart,
  ListVideo,
  PencilLine,
  Plus,
  Radio,
  Save,
  Search,
  Tag,
  Share2,
  Ban,
  Flag,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { MediaItem } from "@/lib/aggregator/types";
import { formatAgo, formatCount, formatDuration, resolvePlatformBadge } from "@/lib/media";
import { readableColor } from "@/lib/platforms";
import { cn } from "@/lib/utils";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import {
  addToCollection,
  addToPlaylist,
  createCollection,
  createNote,
  createPlaylist,
  isFollowedChannel,
  isLiked,
  isSaved,
  listCollections,
  listPlaylists,
  toggleFollowChannel,
  toggleLike,
  toggleSave,
} from "@/lib/library";
import { getActiveMode } from "@/lib/adult-mode";
import { blockChannel, isChannelBlocked, reportChannel } from "@/lib/channel-moderation";

interface VideoCardProps {
  item: MediaItem;
  onPlay: (item: MediaItem) => void;
  /** Compact density for dense grids (e.g. search) — tighter, more square cards. */
  compact?: boolean;
  /** Keep saved-note cards visible when their channel is blocked elsewhere. */
  showWhenBlocked?: boolean;
}

export function VideoCard({ item, onPlay, compact, showWhenBlocked }: VideoCardProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const [blocked, setBlocked] = useState(() => isChannelBlocked(item.creator));
  const [reportDialog, setReportDialog] = useState(false);
  const [reportReason, setReportReason] = useState("Misleading or harmful channel content");
  const { activeProfile } = useOmnvid();
  const mode = getActiveMode(activeProfile.id);
  const pid = activeProfile.id;

  // Local state for instant UI feedback — mirrors library state but updates
  // synchronously on click, so the highlight appears immediately (no delay).
  const [saved, setSaved] = useState(() => isSaved(pid, item.id, mode));
  const [liked, setLiked] = useState(() => isLiked(pid, item.id, mode));
  const [followed, setFollowed] = useState(() => isFollowedChannel(pid, item.creator));

  // Dialog state
  const [saveDialog, setSaveDialog] = useState(false);
  const [collectionDialog, setCollectionDialog] = useState(false);
  const [playlistDialog, setPlaylistDialog] = useState(false);
  const [noteDialog, setNoteDialog] = useState(false);
  const [noteContent, setNoteContent] = useState("");
  const [noteError, setNoteError] = useState("");

  const handleSave = () => {
    const nowSaved = toggleSave(pid, item, mode);
    setSaved(nowSaved);
  };

  const handleLike = () => {
    const nowLiked = toggleLike(pid, item, mode);
    setLiked(nowLiked);
  };

  const handleFollow = () => {
    const nowFollowed = toggleFollowChannel(pid, item.creator);
    setFollowed(nowFollowed);
  };

  const handleBlock = () => {
    blockChannel(item.creator);
    setBlocked(true);
  };
  const handleShare = async () => {
    const url = item.url;
    if (typeof navigator !== "undefined" && navigator.share) {
      try { await navigator.share({ title: item.title, url }); } catch { /* User cancelled sharing. */ }
    } else if (typeof navigator !== "undefined" && navigator.clipboard) {
      await navigator.clipboard.writeText(url);
    }
  };
  const handleReport = () => {
    reportChannel(item, reportReason);
    setReportDialog(false);
  };

  useEffect(() => {
    const sync = () => setBlocked(isChannelBlocked(item.creator));
    window.addEventListener("omnivid:channel-moderation-changed", sync);
    return () => window.removeEventListener("omnivid:channel-moderation-changed", sync);
  }, [item.creator]);

  const handleSaveNote = () => {
    if (!noteContent.trim()) {
      setNoteError("Note content cannot be empty.");
      return;
    }
    createNote(pid, item.id, item.title, noteContent.trim(), mode, item);
    setNoteContent("");
    setNoteError("");
    setNoteDialog(false);
  };

  if (blocked && !showWhenBlocked) return null;

  const platform = resolvePlatformBadge(item.platformId);
  const showImage = Boolean(item.thumbnail) && !imageFailed;
  const labelColor = platform ? readableColor(platform.color) : undefined;
  const audienceText = item.isLive
    ? `${formatCount(item.viewers)} watching`
    : item.views !== undefined
      ? `${formatCount(item.views)} views`
      : "";

  const titleClass = compact ? "line-clamp-1 text-xs" : "line-clamp-2 text-sm";
  const bodyClass = compact ? "p-2.5" : "p-3";
  const creatorClass = compact ? "text-[10px]" : "text-xs";
  const metaClass = compact ? "mt-1 gap-2 text-[10px]" : "mt-2 gap-3 text-[11px]";
  const tagClass = compact ? "mt-1.5 text-[9px]" : "mt-2 text-[11px]";
  const visibleTags = (item.tags ?? []).filter(Boolean).slice(0, compact ? 3 : 5);

  // All videos open in the built-in embedded player — same as the browse feed.
  // The VideoStage derives an embed URL from the watch URL when needed, so
  // saved/liked/history/playlist videos play the same way.
  const activate = () => {
    onPlay(item);
  };

  return (
    <>
      <article className="group flex h-full flex-col overflow-hidden rounded-xl border border-border bg-card transition-colors hover:border-primary/40">
        <button
          type="button"
          onClick={activate}
          aria-label={`Play: ${item.title}`}
          className="flex min-h-0 w-full flex-1 flex-col text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="relative shrink-0 aspect-video overflow-hidden bg-muted">
            {showImage ? (
              <img
                src={item.thumbnail}
                alt=""
                loading="lazy"
                onError={() => setImageFailed(true)}
                className="absolute inset-0 size-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
            ) : (
              <span
                className="absolute inset-0 flex items-center justify-center text-2xl font-bold"
                style={{ color: labelColor }}
                aria-hidden="true"
              >
                {platform?.icon}
              </span>
            )}
            {item.pricing === "paid" && (
              <Badge className="absolute right-2 top-2 border-0 bg-amber-500/90 text-[10px] font-bold text-white backdrop-blur-sm">
                Paid
              </Badge>
            )}
            <span className="absolute bottom-2 right-2 flex items-center gap-1.5">
              {item.isLive ? (
                <Badge className="gap-1 border-0 bg-destructive text-[10px] font-bold text-destructive-foreground">
                  <Radio className="size-2.5" aria-hidden="true" />
                  LIVE
                </Badge>
              ) : (
                formatDuration(item.durationSeconds) && (
                  <span className="rounded-md bg-background/85 px-1.5 py-0.5 text-[11px] font-medium text-foreground">
                    {formatDuration(item.durationSeconds)}
                  </span>
                )
              )}
            </span>

          </span>

          <span className={`flex flex-1 flex-col ${bodyClass}`}>
            <div className="flex flex-col gap-1">
              <span className={`block font-medium leading-snug text-foreground transition-colors group-hover:text-primary ${titleClass}`}>
                {item.title}
              </span>
              {/* Single horizontal line: channel · views · time · platform */}
              <span className={`flex items-center text-muted-foreground ${metaClass}`}>
                <span className="truncate" title={item.creator}>
                  {item.creator}
                </span>
                {audienceText && (
                  <span className="shrink-0">· {audienceText}</span>
                )}
                {item.publishedAt && !item.isLive && (
                  <span className="shrink-0">· {formatAgo(item.publishedAt)}</span>
                )}
                {platform && (
                  <span
                    className="shrink-0 font-medium"
                    style={{ color: labelColor }}
                    title={`Provider: ${platform.name}`}
                  >
                    · {platform.name}
                  </span>
                )}
              </span>
              {/* Tags / hashtags in one sequence */}
              {visibleTags.length > 0 && (
                <span className={`flex flex-wrap items-center gap-1 text-muted-foreground ${tagClass}`}>
                  <Tag className="size-3 shrink-0" aria-hidden="true" />
                  {visibleTags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded bg-muted/70 px-1 py-0.5 leading-tight"
                    >
                      #{tag}
                    </span>
                  ))}
                </span>
              )}
              {item.note && (
                <span className="flex items-start gap-1 text-[10px] leading-snug text-muted-foreground">
                  <PencilLine className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
                  <span className="line-clamp-2">{item.note}</span>
                </span>
              )}
            </div>
          </span>
        </button>

        {/* Six action icons — fixed at the bottom, independent of metadata height. */}
        <div className="mt-auto flex min-h-9 w-full min-w-0 shrink-0 flex-nowrap items-center justify-start gap-0.5 overflow-hidden border-t border-border/40 px-1.5 py-1.5">
              <VideoActionButton
                icon={Save}
                label={saved ? "Remove from Watch Later" : "Save to Watch Later"}
                active={saved}
                onClick={() => setSaveDialog(true)}
              />
              <VideoActionButton
                icon={Heart}
                label={liked ? "Remove from liked" : "Like video"}
                active={liked}
                onClick={handleLike}
              />
              <VideoActionButton
                icon={BookOpen}
                label={followed ? "Unfollow channel" : "Follow channel"}
                active={followed}
                onClick={handleFollow}
              />
              <VideoActionButton
                icon={Bookmark}
                label="Add to collection"
                onClick={() => setCollectionDialog(true)}
              />
              <VideoActionButton
                icon={ListVideo}
                label="Add to playlist"
                onClick={() => setPlaylistDialog(true)}
              />
              <VideoActionButton
                icon={PencilLine}
                label="Add a note"
                onClick={() => setNoteDialog(true)}
              />
              <VideoActionButton icon={Share2} label="Share video" onClick={handleShare} />
              <VideoActionButton icon={Ban} label={`Block ${item.creator}`} onClick={handleBlock} />
              <VideoActionButton icon={Flag} label={`Report ${item.creator}`} onClick={() => setReportDialog(true)} />
        </div>
      </article>

      {/* Save dialog — asks WHERE to save: Watch Later, Collection, or Playlist */}
      <Dialog open={saveDialog} onOpenChange={setSaveDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Save video</DialogTitle>
            <DialogDescription className="line-clamp-1">{item.title}</DialogDescription>
          </DialogHeader>
          <SaveDialogBody
            pid={pid}
            mode={mode}
            onWatchLater={() => {
              handleSave();
              setSaveDialog(false);
            }}
            onPickCollection={(cid) => {
              addToCollection(pid, cid, item.id, mode, item);
              setSaveDialog(false);
            }}
            onPickPlaylist={(plId) => {
              addToPlaylist(pid, plId, item.id, mode, item);
              setSaveDialog(false);
            }}
            onNewCollection={(name) => {
              const col = createCollection(pid, name, mode);
              addToCollection(pid, col.id, item.id, mode, item);
              setSaveDialog(false);
            }}
            onNewPlaylist={(name) => {
              const playlist = createPlaylist(pid, "", name, mode);
              addToPlaylist(pid, playlist.id, item.id, mode, item);
              setSaveDialog(false);
            }}
          />
        </DialogContent>
      </Dialog>

      {/* Collection dialog — searchable list of collections */}
      <Dialog open={collectionDialog} onOpenChange={setCollectionDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add to collection</DialogTitle>
            <DialogDescription>Choose an existing collection or create a new one.</DialogDescription>
          </DialogHeader>
          <CollectionPicker
            pid={pid}
            mode={mode}
            onPick={(cid) => {
              addToCollection(pid, cid, item.id, mode, item);
              setCollectionDialog(false);
            }}
            onCreate={(name) => {
              const col = createCollection(pid, name, mode);
              addToCollection(pid, col.id, item.id, mode, item);
              setCollectionDialog(false);
            }}
          />
        </DialogContent>
      </Dialog>

      {/* Playlist dialog — searchable list of playlists */}
      <Dialog open={playlistDialog} onOpenChange={setPlaylistDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add to playlist</DialogTitle>
            <DialogDescription>Choose an existing playlist or create a new one.</DialogDescription>
          </DialogHeader>
          <PlaylistPicker
            pid={pid}
            mode={mode}
            onPick={(plId) => {
              addToPlaylist(pid, plId, item.id, mode, item);
              setPlaylistDialog(false);
            }}
            onCreate={(name) => {
              const playlist = createPlaylist(pid, "", name, mode);
              addToPlaylist(pid, playlist.id, item.id, mode, item);
              setPlaylistDialog(false);
            }}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={reportDialog} onOpenChange={setReportDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Report channel</DialogTitle>
            <DialogDescription>Report {item.creator}. This prototype records the report locally and does not send it to a moderation team.</DialogDescription>
          </DialogHeader>
          <label className="text-sm font-medium" htmlFor={`report-reason-${item.id}`}>Reason</label>
          <select id={`report-reason-${item.id}`} value={reportReason} onChange={event => setReportReason(event.target.value)} className="h-10 rounded-md border border-input bg-background px-3 text-sm">
            <option>Misleading or harmful channel content</option>
            <option>Spam or scam</option>
            <option>Harassment or hate</option>
            <option>Copyright or impersonation</option>
            <option>Other</option>
          </select>
          <Button onClick={handleReport}>Submit report</Button>
        </DialogContent>
      </Dialog>

      {/* Note dialog */}
      <Dialog open={noteDialog} onOpenChange={setNoteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Note on video</DialogTitle>
            <DialogDescription className="line-clamp-1">{item.title}</DialogDescription>
          </DialogHeader>
          <textarea
            value={noteContent}
            onChange={(e) => {
              setNoteContent(e.target.value);
              setNoteError("");
            }}
            placeholder="Write your notes, key points, timestamps..."
            className="min-h-32 w-full rounded-md border border-input bg-transparent p-3 text-sm shadow-sm outline-none focus-visible:ring-1 focus-visible:ring-ring"
          />
          {noteError && <p className="text-xs text-destructive">{noteError}</p>}
          <Button onClick={handleSaveNote}>Save note</Button>
        </DialogContent>
      </Dialog>
    </>
  );
}

/* ── Video action button ── */

function VideoActionButton({
  icon: Icon,
  label,
  active,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      aria-label={label}
      title={label}
      className={cn(
        "flex size-6 shrink-0 items-center justify-center rounded-md transition-colors",
        active
          ? "bg-primary/15 text-primary"
          : "text-muted-foreground hover:bg-accent hover:text-foreground",
      )}
    >
      <Icon className="size-3" />
    </button>
  );
}

/* ── Save dialog body ── */

function SaveDialogBody({
  pid,
  mode,
  onWatchLater,
  onPickCollection,
  onPickPlaylist,
  onNewCollection,
  onNewPlaylist,
}: {
  pid: string;
  mode: ReturnType<typeof getActiveMode>;
  onWatchLater: () => void;
  onPickCollection: (collectionId: string) => void;
  onPickPlaylist: (playlistId: string) => void;
  onNewCollection: (name: string) => void;
  onNewPlaylist: (name: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [newColName, setNewColName] = useState("");
  const [newPlName, setNewPlName] = useState("");

  const collections = useMemo(
    () => listCollections(pid, mode),
    [pid, mode],
  );
  const [playlists, setPlaylists] = useState(() => listPlaylists(pid, mode));
  useEffect(() => {
    const refreshPlaylists = () => setPlaylists(listPlaylists(pid, mode));
    refreshPlaylists();
    window.addEventListener("omnvid:library-changed", refreshPlaylists);
    return () => window.removeEventListener("omnvid:library-changed", refreshPlaylists);
  }, [pid, mode]);

  const filteredCollections = search.trim()
    ? collections.filter((c) => c.name.toLowerCase().includes(search.toLowerCase()))
    : collections;
  const filteredPlaylists = search.trim()
    ? playlists.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()))
    : playlists;

  return (
    <div className="flex flex-col gap-4">
      {/* Search bar */}
      <div className="relative">
        <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search collections and playlists…"
          className="pl-8 py-1.5"
        />
      </div>

      {/* Watch Later */}
      <div>
        <h4 className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
          <Save className="size-3" /> Watch Later
        </h4>
        <Button
          variant="outline"
          className="w-full justify-start"
          onClick={onWatchLater}
        >
          <Save className="size-4" />
          Save to Watch Later
        </Button>
      </div>

      {/* Collections */}
      <div>
        <h4 className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
          <Bookmark className="size-3" /> Collections ({filteredCollections.length})
        </h4>
        <div className="flex flex-col gap-1">
          {filteredCollections.map((c) => (
            <Button
              key={c.id}
              variant="outline"
              className="justify-start"
              onClick={() => onPickCollection(c.id)}
            >
              <Bookmark className="size-4" />
              {c.name}
              <span className="ml-auto text-xs text-muted-foreground">
                {c.videoIds.length}
              </span>
            </Button>
          ))}
          {filteredCollections.length === 0 && (
            <p className="text-xs text-muted-foreground">No collections found.</p>
          )}
        </div>
        <div className="mt-2 flex gap-1.5">
          <Input
            value={newColName}
            onChange={(e) => setNewColName(e.target.value)}
            placeholder="New collection name"
            className="py-1.5"
          />
          <Button
            size="sm"
            variant="secondary"
            disabled={!newColName.trim()}
            onClick={() => {
              onNewCollection(newColName.trim());
              setNewColName("");
            }}
          >
            <Plus className="size-3.5" />
            Create
          </Button>
        </div>
      </div>

      {/* Playlists */}
      <div>
        <h4 className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
          <ListVideo className="size-3" /> Playlists ({filteredPlaylists.length})
        </h4>
        <div className="flex flex-col gap-1">
          {filteredPlaylists.map((p) => (
            <Button
              key={p.id}
              variant="outline"
              className="justify-start"
              onClick={() => onPickPlaylist(p.id)}
            >
              <ListVideo className="size-4" />
              {p.name}
              <span className="ml-auto text-xs text-muted-foreground">
                {p.videoIds.length}
              </span>
            </Button>
          ))}
          {filteredPlaylists.length === 0 && (
            <p className="text-xs text-muted-foreground">No playlists found.</p>
          )}
        </div>
        <div className="mt-2 flex gap-1.5">
          <Input
            value={newPlName}
            onChange={(e) => setNewPlName(e.target.value)}
            placeholder="New playlist name"
            className="py-1.5"
          />
          <Button
            size="sm"
            variant="secondary"
            disabled={!newPlName.trim()}
            onClick={() => {
              onNewPlaylist(newPlName.trim());
              setNewPlName("");
            }}
          >
            <Plus className="size-3.5" />
            Create
          </Button>
        </div>
      </div>
    </div>
  );
}

/* ── Collection picker (with search) ── */

function CollectionPicker({
  pid,
  mode,
  onPick,
  onCreate,
}: {
  pid: string;
  mode: ReturnType<typeof getActiveMode>;
  onPick: (collectionId: string) => void;
  onCreate: (name: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [newName, setNewName] = useState("");

  const collections = useMemo(() => listCollections(pid, mode), [pid, mode]);
  const filtered = search.trim()
    ? collections.filter((c) => c.name.toLowerCase().includes(search.toLowerCase()))
    : collections;

  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search collections…"
          className="pl-8 py-1.5"
        />
      </div>
      <div className="flex max-h-48 flex-col gap-1 overflow-y-auto">
        {filtered.map((c) => (
          <Button
            key={c.id}
            variant="outline"
            className="justify-start"
            onClick={() => onPick(c.id)}
          >
            <Bookmark className="size-4" />
            {c.name}
            <span className="ml-auto text-xs text-muted-foreground">
              {c.videoIds.length}
            </span>
            {c.videoIds.includes(c.videoIds[0]) && (
              <Check className="ml-1 size-3.5 text-primary" />
            )}
          </Button>
        ))}
        {filtered.length === 0 && (
          <p className="text-xs text-muted-foreground py-2">No collections found.</p>
        )}
      </div>
      <div className="flex gap-1.5">
        <Input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="New collection name"
        />
        <Button
          size="sm"
          variant="secondary"
          disabled={!newName.trim()}
          onClick={() => {
            onCreate(newName.trim());
            setNewName("");
          }}
        >
          <Plus className="size-3.5" />
          Create
        </Button>
      </div>
    </div>
  );
}

/* ── Playlist picker (with search) ── */

function PlaylistPicker({
  pid,
  mode,
  onPick,
  onCreate,
}: {
  pid: string;
  mode: ReturnType<typeof getActiveMode>;
  onPick: (playlistId: string) => void;
  onCreate: (name: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [newName, setNewName] = useState("");

  const [playlists, setPlaylists] = useState(() => listPlaylists(pid, mode));
  useEffect(() => {
    const refreshPlaylists = () => setPlaylists(listPlaylists(pid, mode));
    refreshPlaylists();
    window.addEventListener("omnvid:library-changed", refreshPlaylists);
    return () => window.removeEventListener("omnvid:library-changed", refreshPlaylists);
  }, [pid, mode]);
  const filtered = search.trim()
    ? playlists.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()))
    : playlists;

  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search playlists…"
          className="pl-8 py-1.5"
        />
      </div>
      <div className="flex max-h-48 flex-col gap-1 overflow-y-auto">
        {filtered.map((p) => (
          <Button
            key={p.id}
            variant="outline"
            className="justify-start"
            onClick={() => onPick(p.id)}
          >
            <ListVideo className="size-4" />
            {p.name}
            <span className="ml-auto text-xs text-muted-foreground">
              {p.videoIds.length}
            </span>
          </Button>
        ))}
        {filtered.length === 0 && (
          <p className="text-xs text-muted-foreground py-2">No playlists found.</p>
        )}
      </div>
      <div className="flex gap-1.5">
        <Input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="New playlist name"
        />
        <Button
          size="sm"
          variant="secondary"
          disabled={!newName.trim()}
          onClick={() => {
            onCreate(newName.trim());
            setNewName("");
          }}
        >
          <Plus className="size-3.5" />
          Create
        </Button>
      </div>
    </div>
  );
}
