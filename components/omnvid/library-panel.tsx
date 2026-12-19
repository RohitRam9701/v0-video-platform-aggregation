"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUp,
  ArrowDown,
  BookOpen,
  Clapperboard,
  Download,
  Clock,
  Eye,
  EyeOff,
  ListVideo,
  Lock,
  NotebookPen,
  Bold,
  Italic,
  Underline as UnderlineIcon,
  List,
  ListOrdered,
  Heading2,
  Link2,
  Check,
  Plus,
  Save,
  Search,
  Trash2,
  Globe,
  X,
  Pencil,
  FolderOpen,
  LayoutGrid,
  Music,
  Disc3,
  Podcast,
  GraduationCap,
  Film,
  Newspaper,
  SlidersHorizontal,
  Video,
  ListFilter,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DialogHeader } from "@/components/ui/dialog";

import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader as SubDialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import { appConfirm, appPrompt } from "@/components/omnvid/app-dialog-provider";
import { VideoCard } from "@/components/video-card";
import { VideoPlayer } from "@/components/video-player";
import type { MediaItem } from "@/lib/aggregator/types";
import {
  addToCollection,
  addToPlaylist,
  createCollection,
  createNote,
  createPlaylist,
  deleteCollection,
  deleteNote,
  deletePlaylist,
  deleteSaved,
  getCollectionPlaylists,
  listCollections,
  listNotes,
  listPlaylists,
  listSaved,
  listHistory,
  historyEntryToMediaItem,
  movePlaylistItem,
  removeFromCollection,
  removeFromPlaylist,
  renameCollection,
  renamePlaylist,
  searchLibrary,
  setCollectionVisibility,
  setPlaylistVisibility,
  setPlaylistCollection,
  setSavedVisibility,
  updateNote,
  type Visibility,
} from "@/lib/library";
import { platformById } from "@/lib/platforms";
import { getActiveMode } from "@/lib/adult-mode";

const VISIBILITY_ICON: Record<Visibility, React.ReactNode> = {
  private: <Lock className="size-3.5" />,
  public: <Globe className="size-3.5" />,
  unlisted: <EyeOff className="size-3.5" />,
};

const VISIBILITY_LABEL: Record<Visibility, string> = {
  private: "Private",
  public: "Public",
  unlisted: "Unlisted",
};

export function LibraryPanel() {
  const { activeProfile, refresh } = useOmnvid();
  const mode = getActiveMode(activeProfile.id);
  const pid = activeProfile.id;
  const [syncTick, setSyncTick] = useState(0);
  const [globalSearch, setGlobalSearch] = useState("");
  const [playing, setPlaying] = useState<MediaItem | null>(null);
  const [section, setSection] = useState("saved");

  const sync = () => {
    setSyncTick((n) => n + 1);
    refresh();
  };
  useEffect(() => {
    const handleLibraryChange = () => setSyncTick((n) => n + 1);
    const openClips = () => setSection("clips");
    window.addEventListener("omnivid:library-changed", handleLibraryChange);
    window.addEventListener("omnivid:open-library-clips", openClips);
    return () => {
      window.removeEventListener("omnivid:library-changed", handleLibraryChange);
      window.removeEventListener("omnivid:open-library-clips", openClips);
    };
  }, []);
  const onPlay = setPlaying;

  const saved = useMemo(() => listSaved(pid, mode), [pid, mode, syncTick]);
  const collections = useMemo(() => listCollections(pid, mode), [pid, mode, syncTick]);
  const notes = useMemo(() => listNotes(pid, mode), [pid, mode, syncTick]);
  const playlists = useMemo(() => listPlaylists(pid, mode), [pid, mode, syncTick]);
  const history = useMemo(() => listHistory(pid, mode), [pid, mode, syncTick]);

  const searchResults = useMemo(() => {
    if (!globalSearch.trim()) return null;
    return searchLibrary(pid, globalSearch, mode);
  }, [pid, mode, globalSearch, syncTick]);

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <DialogHeader className="border-b border-border px-5 py-4">
        <h2 className="flex items-center gap-2 text-lg leading-none font-semibold">
          <BookOpen className="size-5" />
          Library · {activeProfile.name}
        </h2>
        <p className="text-muted-foreground text-sm">
          Your saved content, offline downloads, clips, notes and watch history.
        </p>
      </DialogHeader>

      {/* Global library search */}
      <div className="border-b border-border px-4 py-2">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={globalSearch}
            onChange={(e) => setGlobalSearch(e.target.value)}
            placeholder="Search across all library sections…"
            className="pl-8 py-1.5"
          />
        </div>
      </div>

      {/* Library sections */}
      <Tabs value={section} onValueChange={setSection} className="flex-1 flex-col overflow-hidden">
        <div className="border-b border-border px-3 py-2">
          <TabsList className="h-auto flex-wrap justify-start">
            <TabsTrigger value="history"><Clock className="size-3.5" /> History ({history.length})</TabsTrigger>
            <TabsTrigger value="saved"><Save className="size-3.5" /> Saved ({saved.length})</TabsTrigger>
            <TabsTrigger value="downloads"><Download className="size-3.5" /> Downloaded</TabsTrigger>
            <TabsTrigger value="clips"><Clapperboard className="size-3.5" /> My Clips</TabsTrigger>
            <TabsTrigger value="notes"><NotebookPen className="size-3.5" /> Notes ({notes.length})</TabsTrigger>
          </TabsList>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto">
          {searchResults ? (
            <div className="p-4">
              <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Global search: "{globalSearch}"</h3>
              <GlobalSearchResults pid={pid} mode={mode} results={searchResults} onChange={sync} />
            </div>
          ) : (
            <>
              <TabsContent value="saved" className="mt-0 p-4">
                <SavedLibrarySection
                  pid={pid} mode={mode} items={saved} collections={collections}
                  playlists={playlists} onChange={sync} tick={syncTick} onPlay={onPlay}
                />
              </TabsContent>
              <TabsContent value="downloads" className="mt-0 p-4">
                <EmptyState icon={<Download className="size-6" />} message="Your offline downloads will appear here. Download availability depends on the source platform and its permissions. Offline download and playback integration is not connected yet." />
              </TabsContent>
              <TabsContent value="clips" className="mt-0 p-4">
                <EmptyState icon={<Clapperboard className="size-6" />} message="Your created or extracted clips will appear here. My Clips stays separate from uploaded videos and Browse Feed shorts." />
              </TabsContent>
              <TabsContent value="notes" className="mt-0 p-4">
                <NotesSection pid={pid} mode={mode} notes={notes} onChange={sync} onPlay={onPlay} />
              </TabsContent>
              <TabsContent value="history" className="mt-0 p-4">
                <HistoryLibrarySection entries={history} onPlay={onPlay} />
              </TabsContent>
            </>
          )}
        </div>
      </Tabs>
      <VideoPlayer item={playing} onOpenChange={(open) => !open && setPlaying(null)} />
    </div>
  );
}

/* ── Saved library: content type and access filters ── */

function SavedLibrarySection({
  pid, mode, items, collections, playlists, onChange, tick, onPlay,
}: {
  pid: string;
  mode: ReturnType<typeof getActiveMode>;
  items: ReturnType<typeof listSaved>;
  collections: ReturnType<typeof listCollections>;
  playlists: ReturnType<typeof listPlaylists>;
  onChange: () => void;
  tick: number;
  onPlay: (item: MediaItem) => void;
}) {
  const [kind, setKind] = useState("all");
  const [access, setAccess] = useState("all");
  const [mediaCategory, setMediaCategory] = useState("all");
  const [customCategory, setCustomCategory] = useState("");
  const addCustomCategory = async () => {
    const value = await appPrompt("Name your custom filter. Enter a keyword to match video titles, creators, or tags.", "", "Custom filter");
    if (value?.trim()) { setCustomCategory(value.trim()); setMediaCategory("custom"); }
  };
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <span className="text-xs font-semibold text-muted-foreground">Media category</span>
        <div className="flex flex-wrap gap-1">
          {[
            ["all", "All", <LayoutGrid key="all" className="mr-1 size-3.5" />],
            ["music", "Music", <Music key="music" className="mr-1 size-3.5" />],
            ["albums", "Albums", <Disc3 key="albums" className="mr-1 size-3.5" />],
            ["podcasts", "Podcasts", <Podcast key="podcasts" className="mr-1 size-3.5" />],
            ["courses", "Courses", <GraduationCap key="courses" className="mr-1 size-3.5" />],
            ["movies", "Movies", <Film key="movies" className="mr-1 size-3.5" />],
            ["news", "News", <Newspaper key="news" className="mr-1 size-3.5" />],
          ].map(([value, label, icon]) => (
            <Button key={value as string} size="sm" variant={mediaCategory === value ? "default" : "outline"} onClick={() => setMediaCategory(value as string)}>
              {icon}{label as string}
            </Button>
          ))}
          <Button size="sm" variant={mediaCategory === "custom" ? "default" : "outline"} onClick={addCustomCategory}>
            <SlidersHorizontal className="mr-1 size-3.5" />{customCategory ? "Custom: " + customCategory : "+ Custom filter"}
          </Button>
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-xs font-semibold text-muted-foreground">Content type</span>
        <div className="flex flex-wrap gap-1">
          {[
            ["all", "All types", ListFilter], ["videos", "Videos", Video], ["playlists", "Playlists", ListVideo],
            ["collections", "Collections", FolderOpen],
          ].map(([value, label, Icon]) => {
            const FilterIcon = Icon as React.ElementType;
            return <Button key={value as string} size="sm" variant={kind === value ? "default" : "outline"} onClick={() => setKind(value as string)}><FilterIcon className="mr-1 size-3.5" />{label as string}</Button>;
          })}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-xs font-semibold text-muted-foreground">Access</span>
        <div className="flex flex-wrap gap-1">
          {[
            ["all", "All", <LayoutGrid key="all" className="mr-1 size-3.5" />],
            ["free", "Free", <Globe key="free" className="mr-1 size-3.5" />],
            ["rented", "Rented", <Clock key="rented" className="mr-1 size-3.5" />],
            ["purchased", "Purchased", <BookOpen key="purchased" className="mr-1 size-3.5" />],
          ].map(([value, label, icon]) => (
            <Button key={value as string} size="sm" variant={access === value ? "default" : "outline"} onClick={() => setAccess(value as string)}>
              {icon}{label as string}
            </Button>
          ))}
        </div>
      </div>
      {kind === "all" || kind === "videos" ? (
        <SavedSection pid={pid} mode={mode} items={items} onChange={onChange} accessFilter={access} categoryFilter={mediaCategory} customCategory={customCategory} />
      ) : null}
      {access === "all" && kind === "playlists" ? (
        <PlaylistsSection pid={pid} mode={mode} playlists={playlists} onChange={onChange} tick={tick} onPlay={onPlay} />
      ) : null}
      {access === "all" && kind === "collections" ? (
        <CollectionsSection pid={pid} mode={mode} collections={collections} onChange={onChange} tick={tick} onPlay={onPlay} />
      ) : null}
      {access !== "all" && kind !== "videos" ? (
        <p className="rounded-md border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
          Access status for playlists and collections will appear when verified product entitlements are connected.
        </p>
      ) : null}
      {kind === "all" && access === "all" ? (
        <div className="flex flex-col gap-2">
          {collections.length > 0 && <CollectionsSection pid={pid} mode={mode} collections={collections} onChange={onChange} tick={tick} onPlay={onPlay} />}
          {playlists.length > 0 && <PlaylistsSection pid={pid} mode={mode} playlists={playlists} onChange={onChange} tick={tick} onPlay={onPlay} />}
        </div>
      ) : null}
      {kind === "all" && access !== "all" ? (
        <p className="rounded-md border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
          Access filtering for playlists and collections requires verified product entitlements. Video filtering is currently based on the saved item's free/paid metadata.
        </p>
      ) : null}
    </div>
  );
}

function HistoryLibrarySection({
  entries, onPlay,
}: {
  entries: ReturnType<typeof listHistory>;
  onPlay: (item: MediaItem) => void;
}) {
  if (entries.length === 0) {
    return <EmptyState icon={<Clock className="size-6" />} message="Videos you watch will appear here." />;
  }
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {entries.map((entry) => {
        const item = historyEntryToMediaItem(entry);
        return (
          <div key={entry.id} className="flex flex-col gap-1">
            <VideoCard item={item} onPlay={onPlay} />
            <p className="text-xs text-muted-foreground">Watched {new Date(entry.watchedAt).toLocaleString()}</p>
          </div>
        );
      })}
    </div>
  );
}

/* ── Shared sub-components ── */

function EmptyState({ icon, message }: { icon: React.ReactNode; message: string }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border p-8 text-center">
      <div className="text-muted-foreground">{icon}</div>
      <p className="text-sm text-muted-foreground">{message}</p>
    </div>
  );
}

function VisibilityBadge({ visibility }: { visibility: Visibility }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
      {VISIBILITY_ICON[visibility]}
      {VISIBILITY_LABEL[visibility]}
    </span>
  );
}

function VisibilitySelector({
  current,
  onChange,
}: {
  current: Visibility;
  onChange: (v: Visibility) => void;
}) {
  return (
    <div className="flex items-center gap-1">
      {(["private", "public", "unlisted"] as Visibility[]).map((v) => (
        <Button
          key={v}
          variant="ghost"
          size="icon"
          className={cn(
            "size-7",
            current === v && "bg-muted text-foreground",
          )}
          onClick={() => onChange(v)}
          aria-label={`Set ${VISIBILITY_LABEL[v]}`}
          title={`Set ${VISIBILITY_LABEL[v]}`}
        >
          {VISIBILITY_ICON[v]}
        </Button>
      ))}
    </div>
  );
}

/* ── Saved (Watch Later) ── */

function SavedSection({
  pid,
  mode,
  items,
  onChange,
  accessFilter = "all",
  categoryFilter = "all",
  customCategory = "",
}: {
  pid: string;
  mode: ReturnType<typeof getActiveMode>;
  items: ReturnType<typeof listSaved>;
  onChange: () => void;
  accessFilter?: string;
  categoryFilter?: string;
  customCategory?: string;
}) {
  const [search, setSearch] = useState("");
  const [playing, setPlaying] = useState<MediaItem | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const categoryKeywords: Record<string, string[]> = {
    music: ["music", "song", "audio", "track", "singer"],
    albums: ["album", "discography", "music collection"],
    podcasts: ["podcast", "talk show", "interview show"],
    courses: ["course", "tutorial", "lesson", "learn", "masterclass", "guide"],
    movies: ["movie", "film", "cinema", "feature film"],
    news: ["news", "breaking", "headline", "report"],
  };
  const filtered = items.filter((item) => {
    if (accessFilter === "free" && item.pricing !== "free") return false;
    if (accessFilter === "rented" || accessFilter === "purchased") return false; // Requires verified entitlement data.
    const haystack = (item.title + " " + item.creator + " " + (item.tags ?? []).join(" ")).toLowerCase();
    const keywords = categoryFilter === "custom" ? [customCategory.toLowerCase()] : categoryKeywords[categoryFilter];
    if (categoryFilter !== "all" && keywords && !keywords.some((keyword) => haystack.includes(keyword))) return false;
    return true;
  }).filter((v) => search.trim()
    ? v.title.toLowerCase().includes(search.toLowerCase()) ||
      v.creator.toLowerCase().includes(search.toLowerCase())
    : true);

  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search saved videos by title, channel…"
          className="pl-8 py-1.5"
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={<Save className="size-6" />} message="No saved videos match these filters. Use the video actions menu to save content." />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-muted/30 px-3 py-2">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={filtered.length > 0 && filtered.every((item) => selectedIds.includes(item.id))}
                onChange={(e) => setSelectedIds((current) => e.target.checked ? Array.from(new Set([...current, ...filtered.map((item) => item.id)])) : current.filter((id) => !filtered.some((item) => item.id === id)))}
                className="size-4 accent-primary"
              />
              Select all ({filtered.length})
            </label>
            {selectedIds.filter((id) => filtered.some((item) => item.id === id)).length > 0 && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">{selectedIds.filter((id) => filtered.some((item) => item.id === id)).length} selected</span>
                <Button size="sm" variant="destructive" onClick={async () => {
                  const ids = selectedIds.filter((id) => filtered.some((item) => item.id === id));
                  if (!await appConfirm("Permanently remove " + ids.length + " selected video" + (ids.length === 1 ? "" : "s") + " from Saved?", "Delete selected videos")) return;
                  ids.forEach((id) => deleteSaved(pid, id, mode));
                  setSelectedIds([]);
                  onChange();
                }}>
                  <Trash2 className="mr-1 size-3.5" /> Delete selected
                </Button>
              </div>
            )}
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filtered.map((item) => {
              // Use the full stored data so embedUrl is available for native playback.
              const mediaItem: MediaItem = {
                id: item.id,
                platformId: item.platformId,
                title: item.title,
                creator: item.creator,
                url: item.url,
                thumbnail: item.thumbnail,
                embedUrl: item.embedUrl,
                twitchChannel: item.twitchChannel,
                description: item.description,
                tags: item.tags,
                durationSeconds: item.durationSeconds,
                views: item.views,
                likes: item.likes,
                viewers: item.viewers,
                isLive: item.isLive ?? false,
                kind: item.kind ?? "long",
                publishedAt: item.publishedAt,
                pricing: item.pricing ?? "free",
              };
              return (
                <div key={item.id} className="relative">
                  <VideoCard item={mediaItem} onPlay={setPlaying} />
                  <div className="absolute right-2 top-2 flex items-center gap-1">
                    <VisibilityBadge visibility={item.visibility} />
                  </div>
                  <label className="absolute left-2 top-2 z-10 flex size-7 cursor-pointer items-center justify-center rounded-md border border-border bg-background/90 shadow-sm backdrop-blur-sm" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(item.id)}
                      onChange={(e) => setSelectedIds((current) => e.target.checked ? [...current, item.id] : current.filter((id) => id !== item.id))}
                      aria-label={"Select " + item.title}
                      className="size-4 accent-primary"
                    />
                  </label>
                </div>
              );
            })}
          </div>
          <VideoPlayer item={playing} onOpenChange={(open) => !open && setPlaying(null)} />
        </>
      )}
    </div>
  );
}

/* ── Collections (Organized) — includes nested Playlists ── */

function CollectionsSection({
  pid,
  mode,
  collections,
  onChange,
  tick,
  onPlay,
}: {
  pid: string;
  mode: ReturnType<typeof getActiveMode>;
  collections: ReturnType<typeof listCollections>;
  onChange: () => void;
  tick: number;
  onPlay: (item: MediaItem) => void;
}) {
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  const filtered = search.trim()
    ? collections.filter((c) =>
        c.name.toLowerCase().includes(search.toLowerCase()),
      )
    : collections;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search collections by name…"
            className="pl-8 py-1.5"
          />
        </div>
        <Button size="sm" className="gap-1" onClick={() => setShowCreate(true)}>
          <Plus className="size-3.5" /> New
        </Button>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={<BookOpen className="size-6" />} message="No collections yet. Create one to organize your videos." />
      ) : (
        <div className="flex flex-col gap-3">
          {filtered.map((collection) => {
            const isExpanded = expandedId === collection.id;
            const playlists = getCollectionPlaylists(pid, collection.id, mode);
            return (
              <div
                key={collection.id}
                className="rounded-lg border border-border bg-card/40 p-3"
              >
                {/* Collection header — whole row clickable to expand/collapse */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : collection.id)}
                    className="flex flex-1 items-center gap-2 rounded-md py-1 pl-1 pr-2 text-left hover:bg-accent hover:text-foreground"
                    aria-label={isExpanded ? "Collapse" : "Expand"}
                  >
                    <BookOpen className={cn("size-4 shrink-0 text-primary", isExpanded && "rotate-90")} />
                    <span className="text-sm font-medium">{collection.name}</span>
                    <VisibilityBadge visibility={collection.visibility} />
                    <span className="ml-auto flex items-center gap-1 text-xs text-muted-foreground">
                      {collection.videoIds.length} videos · {playlists.length} playlists
                    </span>
                  </button>
                  <VisibilitySelector
                    current={collection.visibility}
                    onChange={(v) => {
                      setCollectionVisibility(pid, collection.id, v, mode);
                      onChange();
                    }}
                  />
                  <RenameDeleteButton
                    onRename={async () => {
                      const name = await appPrompt("Rename collection:", collection.name, "Rename collection");
                      if (name && name.trim()) {
                        renameCollection(pid, collection.id, name.trim());
                        onChange();
                      }
                    }}
                    onDelete={async () => {
                      if (await appConfirm(`Delete collection "${collection.name}"? Videos remain saved.`, "Delete collection")) {
                        deleteCollection(pid, collection.id, mode);
                        onChange();
                      }
                    }}
                  />
                </div>

                {collection.description && (
                  <p className="mt-1 pl-8 text-xs text-muted-foreground">
                    {collection.description}
                  </p>
                )}

                {isExpanded && (
                  <CollectionContent
                    pid={pid}
                    mode={mode}
                    collection={collection}
                    playlists={playlists}
                    tick={tick}
                    onChange={onChange}
                    onPlay={onPlay}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create collection dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent>
          <SubDialogHeader>
            <DialogTitle>New Collection</DialogTitle>
            <DialogDescription>
              Create a new collection to organize your saved videos.
            </DialogDescription>
          </SubDialogHeader>
          <CollectionCreateForm
            onSubmit={(name, description, visibility) => {
              createCollection(pid, name, description, mode, visibility);
              onChange();
              setShowCreate(false);
            }}
            onCancel={() => setShowCreate(false)}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}

function CollectionContent({
  pid,
  mode,
  collection,
  playlists,
  tick,
  onChange,
  onPlay,
}: {
  pid: string;
  mode: ReturnType<typeof getActiveMode>;
  collection: ReturnType<typeof listCollections>[0];
  playlists: ReturnType<typeof getCollectionPlaylists>;
  tick: number;
  onChange: () => void;
  onPlay: (item: MediaItem) => void;
}) {
  const [search, setSearch] = useState("");

  // Build a flat list of all videos in the collection: direct + from playlists.
  const allVideos = useMemo(() => {
    const saved = listSaved(pid, mode);
    const map = new Map<string, ReturnType<typeof listSaved>[0]>();
    // Prefer collection snapshots, then fall back to Watch Later for legacy entries.
    for (const video of collection.videoItems ?? []) map.set(video.id, video);
    for (const vid of collection.videoIds) {
      if (map.has(vid)) continue;
      const v = saved.find((s) => s.id === vid);
      if (v) map.set(v.id, v);
    }
    for (const pl of playlists) {
      for (const vid of pl.videoIds) {
        const v = pl.videoItems?.find((item) => item.id === vid) ?? saved.find((item) => item.id === vid);
        if (v) map.set(v.id, v);
      }
    }
    return [...map.values()];
  }, [pid, mode, collection.id, collection.videoIds, playlists, tick]);

  const filteredVideos = search.trim()
    ? allVideos.filter(
        (v) =>
          v.title.toLowerCase().includes(search.toLowerCase()) ||
          v.creator.toLowerCase().includes(search.toLowerCase()),
      )
    : allVideos;

  // Playlist search inside collection
  const filteredPlaylists = search.trim()
    ? playlists.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()))
    : playlists;

  return (
    <div className="mt-3 ml-8 flex flex-col gap-3 border-t border-border pt-3">
      {/* Collection-level search */}
      <div className="relative">
        <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search inside collection (videos & playlists)…"
          className="pl-8 py-1.5"
        />
      </div>

      {/* Individual videos in this collection */}
      <div>
        <h4 className="mb-1 flex items-center gap-2 text-xs font-semibold text-muted-foreground">
          <Save className="size-3" /> Individual Videos ({filteredVideos.length})
        </h4>
        {filteredVideos.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            No individual videos in this collection.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredVideos.map((v) => {
              const mediaItem: MediaItem = {
                id: v.id,
                platformId: v.platformId,
                title: v.title,
                creator: v.creator,
                url: v.url,
                thumbnail: v.thumbnail,
                embedUrl: v.embedUrl,
                twitchChannel: v.twitchChannel,
                description: v.description,
                tags: v.tags,
                durationSeconds: v.durationSeconds,
                views: v.views,
                likes: v.likes,
                viewers: v.viewers,
                isLive: v.isLive ?? false,
                kind: v.kind ?? "long",
                publishedAt: v.publishedAt,
                pricing: v.pricing ?? "free",
              };
              return (
                <div key={v.id} className="relative">
                  <VideoCard item={mediaItem} onPlay={onPlay} />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-2 top-2 size-6 bg-background/80 text-destructive hover:text-destructive backdrop-blur-sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeFromCollection(pid, collection.id, v.id);
                      onChange();
                    }}
                    aria-label="Remove from collection"
                    title="Remove from collection (video stays saved)"
                  >
                    <X className="size-3.5" />
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Playlists inside collection */}
      <div>
        <div className="mb-1 flex items-center justify-between">
          <h4 className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
            <ListVideo className="size-3" /> Playlists ({filteredPlaylists.length})
          </h4>
          <Button size="sm" className="gap-1" onClick={async () => {
            const name = await appPrompt("Playlist name:", "New Playlist", "Create playlist");
            if (name && name.trim()) {
              createPlaylist(pid, collection.id, name.trim(), mode);
              onChange();
            }
          }}>
            <Plus className="size-3" /> Add
          </Button>
        </div>
        <div className="flex flex-col gap-2">
          {filteredPlaylists.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No playlists in this collection yet.
            </p>
          ) : (
            filteredPlaylists.map((pl) => (
              <PlaylistRow
                key={pl.id}
                pid={pid}
                mode={mode}
                playlist={pl}
                onChange={onChange}
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function PlaylistRow({
  pid,
  mode,
  playlist,
  onChange,
}: {
  pid: string;
  mode: ReturnType<typeof getActiveMode>;
  playlist: ReturnType<typeof listPlaylists>[0];
  onChange: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [search, setSearch] = useState("");

  const saved = listSaved(pid, mode);
  const videos = playlist.videoIds
    .map((vid) => playlist.videoItems?.find((item) => item.id === vid) ?? saved.find((item) => item.id === vid))
    .filter((v): v is NonNullable<typeof v> => v !== undefined);

  const filteredVideos = search.trim()
    ? videos.filter(
        (v) =>
          v.title.toLowerCase().includes(search.toLowerCase()) ||
          v.creator.toLowerCase().includes(search.toLowerCase()),
      )
    : videos;

  return (
    <div className="rounded-md border border-border bg-card/30 p-2">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          className="flex flex-1 items-center gap-2 rounded-md py-1 pl-1 pr-2 text-left hover:bg-accent hover:text-foreground"
          aria-label={expanded ? "Collapse" : "Expand"}
        >
          <ListVideo className={cn("size-3.5 shrink-0 text-primary", expanded && "rotate-90")} />
          <span className="text-xs font-medium">{playlist.name}</span>
          <VisibilityBadge visibility={playlist.visibility} />
          <span className="ml-auto text-[10px] text-muted-foreground">
            {videos.length} videos
          </span>
        </button>
        <VisibilitySelector
          current={playlist.visibility}
          onChange={(v) => {
            setPlaylistVisibility(pid, playlist.id, v, mode);
            onChange();
          }}
        />
        <RenameDeleteButton
          onRename={async () => {
            const name = await appPrompt("Rename playlist:", playlist.name, "Rename playlist");
            if (name && name.trim()) {
              renamePlaylist(pid, playlist.id, name.trim(), mode);
              onChange();
            }
          }}
          onDelete={async () => {
            if (await appConfirm(`Delete playlist "${playlist.name}"? Videos stay saved.`, "Delete playlist")) {
              deletePlaylist(pid, playlist.id, mode);
              onChange();
            }
          }}
        />
      </div>

      {expanded && (
        <div className="mt-2 flex flex-col gap-1 border-t border-border pt-2">
          <div className="relative mb-1">
            <Search className="absolute left-2 top-1/2 size-3 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search inside playlist…"
              className="h-7 pl-7 text-xs py-0"
            />
          </div>
          {filteredVideos.length === 0 ? (
            <p className="text-[10px] text-muted-foreground">No videos in this playlist.</p>
          ) : (
            filteredVideos.map((v, idx) => {
              const platform = platformById(v.platformId);
              return (
                <div
                  key={v.id}
                  className="flex items-center gap-1.5 rounded px-1.5 py-1"
                >
                  <span className="text-[10px] text-muted-foreground w-4 text-center">
                    {idx + 1}
                  </span>
                  <span className="truncate text-xs">{v.title}</span>
                  <span className="truncate text-[10px] text-muted-foreground">
                    {platform?.name}
                  </span>
                  <div className="ml-auto flex items-center gap-0.5">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-5"
                      onClick={() => {
                        movePlaylistItem(pid, playlist.id, v.id, -1, mode);
                        onChange();
                      }}
                      disabled={idx === 0}
                      aria-label="Move up"
                      title="Move up"
                    >
                      <ArrowUp className="size-3" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-5"
                      onClick={() => {
                        movePlaylistItem(pid, playlist.id, v.id, 1, mode);
                        onChange();
                      }}
                      disabled={idx === filteredVideos.length - 1}
                      aria-label="Move down"
                      title="Move down"
                    >
                      <ArrowDown className="size-3" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-5 text-destructive hover:text-destructive"
                      onClick={() => {
                        removeFromPlaylist(pid, playlist.id, v.id, mode);
                        onChange();
                      }}
                      aria-label="Remove from playlist"
                      title="Remove from playlist (video stays saved)"
                    >
                      <X className="size-3" />
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

function RenameDeleteButton({
  onRename,
  onDelete,
}: {
  onRename: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="flex items-center gap-0.5">
      <Button
        variant="ghost"
        size="icon"
        className="size-6"
        onClick={onRename}
        aria-label="Rename"
        title="Rename"
      >
        <Pencil className="size-3" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="size-6 text-destructive hover:text-destructive"
        onClick={onDelete}
        aria-label="Delete"
        title="Delete"
      >
        <Trash2 className="size-3" />
      </Button>
    </div>
  );
}

/* ── Playlists (top-level in Library) ── */

function PlaylistsSection({
  pid,
  mode,
  playlists,
  onChange,
  tick,
  onPlay,
}: {
  pid: string;
  mode: ReturnType<typeof getActiveMode>;
  playlists: ReturnType<typeof listPlaylists>;
  onChange: () => void;
  tick: number;
  onPlay: (item: MediaItem) => void;
}) {
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  const filtered = search.trim()
    ? playlists.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()))
    : playlists;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search playlists…"
            className="pl-8 py-1.5"
          />
        </div>
        <Button size="sm" className="gap-1" onClick={() => setShowCreate(true)}>
          <Plus className="size-3.5" /> New
        </Button>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={<ListVideo className="size-6" />} message="No playlists yet. Create one to organize videos." />
      ) : (
        <div className="flex flex-col gap-3">
          {filtered.map((playlist) => {
            const isExpanded = expandedId === playlist.id;
            const saved = listSaved(pid, mode);
            const videos = playlist.videoIds
              .map((vid) => playlist.videoItems?.find((item) => item.id === vid) ?? saved.find((item) => item.id === vid))
              .filter((v): v is NonNullable<typeof v> => v !== undefined);

            return (
              <div key={playlist.id} className="overflow-hidden rounded-lg border border-border bg-card/40">
                <div className="flex items-center gap-2 p-3">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : playlist.id)}
                    className="flex flex-1 items-center gap-2 rounded-md py-1 pl-1 pr-2 text-left hover:bg-accent hover:text-foreground"
                    aria-label={isExpanded ? "Collapse" : "Expand"}
                  >
                    <ListVideo className={cn("size-4 shrink-0 text-primary", isExpanded && "rotate-90")} />
                    <span className="text-sm font-medium">{playlist.name}</span>
                    <VisibilityBadge visibility={playlist.visibility} />
                    <span className="ml-auto text-xs text-muted-foreground">{videos.length} videos</span>
                  </button>
                  <select value={playlist.collectionId || ""} onChange={(e) => { setPlaylistCollection(pid, playlist.id, e.target.value, mode); onChange(); }} aria-label={`Collection for ${playlist.name}`} className="h-8 max-w-40 rounded-md border border-border bg-background px-2 text-xs">
                    <option value="">No collection</option>
                    {listCollections(pid, mode).map((collection) => <option key={collection.id} value={collection.id}>{collection.name}</option>)}
                  </select>
                  <VisibilitySelector
                    current={playlist.visibility}
                    onChange={(v) => {
                      setPlaylistVisibility(pid, playlist.id, v, mode);
                      onChange();
                    }}
                  />
                  <RenameDeleteButton
                    onRename={async () => {
                      const name = await appPrompt("Rename playlist:", playlist.name, "Rename playlist");
                      if (name && name.trim()) {
                        renamePlaylist(pid, playlist.id, name.trim());
                        onChange();
                      }
                    }}
                    onDelete={async () => {
                      if (await appConfirm(`Delete playlist "${playlist.name}"? Videos stay saved.`, "Delete playlist")) {
                        deletePlaylist(pid, playlist.id, mode);
                        onChange();
                      }
                    }}
                  />
                </div>

                {isExpanded && (
                  <div className="border-t border-border bg-card/20 p-3">
                    {videos.length === 0 ? (
                      <p className="text-xs text-muted-foreground">No videos in this playlist.</p>
                    ) : (
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                        {videos.map((v) => {
                          const mediaItem: MediaItem = {
                            id: v.id,
                            platformId: v.platformId,
                            title: v.title,
                            creator: v.creator,
                            url: v.url,
                            thumbnail: v.thumbnail,
                            embedUrl: v.embedUrl,
                            twitchChannel: v.twitchChannel,
                            description: v.description,
                            tags: v.tags,
                            durationSeconds: v.durationSeconds,
                            views: v.views,
                            likes: v.likes,
                            viewers: v.viewers,
                            isLive: v.isLive ?? false,
                            kind: v.kind ?? "long",
                            publishedAt: v.publishedAt,
                            pricing: v.pricing ?? "free",
                          };
                          return (
                            <div key={v.id} className="relative">
                              <VideoCard item={mediaItem} onPlay={onPlay} />
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="absolute right-2 top-2 size-6 bg-background/80 text-destructive hover:text-destructive backdrop-blur-sm"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  removeFromPlaylist(pid, playlist.id, v.id, mode);
                                  onChange();
                                }}
                                aria-label="Remove from playlist"
                                title="Remove from playlist (video stays saved)"
                              >
                                <X className="size-3.5" />
                              </Button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent>
          <SubDialogHeader>
            <DialogTitle>New Playlist</DialogTitle>
            <DialogDescription>Create a new playlist to organize videos.</DialogDescription>
          </SubDialogHeader>
          <PlaylistCreateForm
            collections={listCollections(pid, mode)}
            onSubmit={(name, visibility, collectionId) => {
              createPlaylist(pid, collectionId, name, mode, visibility);
              onChange();
              setShowCreate(false);
            }}
            onCancel={() => setShowCreate(false)}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}

function PlaylistCreateForm({
  collections,
  onSubmit,
  onCancel,
}: {
  collections: ReturnType<typeof listCollections>;
  onSubmit: (name: string, visibility: Visibility, collectionId: string) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState("");
  const [visibility, setVisibility] = useState<Visibility>("private");
  const [collectionId, setCollectionId] = useState("");

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <label className="text-xs font-medium">Name</label>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="My Playlist" />
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-xs font-medium">Collection (optional)</label>
        <select value={collectionId} onChange={(e) => setCollectionId(e.target.value)} className="h-9 rounded-md border border-border bg-background px-3 text-sm">
          <option value="">No collection (standalone)</option>
          {collections.map((collection) => <option key={collection.id} value={collection.id}>{collection.name}</option>)}
        </select>
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-xs font-medium">Privacy</label>
        <div className="flex items-center gap-1">
          {(["private", "public", "unlisted"] as Visibility[]).map((v) => (
            <Button
              key={v}
              type="button"
              variant={visibility === v ? "default" : "outline"}
              size="sm"
              onClick={() => setVisibility(v)}
            >
              {VISIBILITY_ICON[v]} {VISIBILITY_LABEL[v]}
            </Button>
          ))}
        </div>
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>Cancel</Button>
        <Button type="button" size="sm" onClick={() => onSubmit(name, visibility, collectionId)} disabled={!name.trim()}>
          Create
        </Button>
      </div>
    </div>
  );
}

/* ── Notes ── */

function NotesSection({
  pid,
  mode,
  notes,
  onChange,
  onPlay,
}: {
  pid: string;
  mode: ReturnType<typeof getActiveMode>;
  notes: ReturnType<typeof listNotes>;
  onChange: () => void;
  onPlay: (item: MediaItem) => void;
}) {
  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);

  const saved = useMemo(() => listSaved(pid, mode), [pid, mode, onChange]);
  const history = useMemo(() => listHistory(pid, mode), [pid, mode, onChange]);

  const filtered = search.trim()
    ? notes.filter(
        (n) =>
          n.content.toLowerCase().includes(search.toLowerCase()) ||
          n.videoTitle.toLowerCase().includes(search.toLowerCase()),
      )
    : notes;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search notes by content or video title…"
            className="pl-8 py-1.5"
          />
        </div>
        <Button size="sm" className="gap-1" onClick={() => setShowCreate(true)}>
          <Plus className="size-3.5" /> New
        </Button>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={<NotebookPen className="size-6" />} message="No notes yet. Create a note attached to a video." />
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filtered.map((note) => {
            const savedVideo = saved.find((v) => v.id === note.videoId);
            const historyVideo = history.find((entry) => entry.videoId === note.videoId);
            const mediaItem: MediaItem = note.mediaSnapshot ?? (savedVideo
              ? {
                  id: savedVideo.id,
                  platformId: savedVideo.platformId,
                  title: savedVideo.title,
                  creator: savedVideo.creator,
                  url: savedVideo.url,
                  thumbnail: savedVideo.thumbnail,
                  embedUrl: savedVideo.embedUrl,
                  directMime: savedVideo.directMime,
                  twitchChannel: savedVideo.twitchChannel,
                  description: savedVideo.description,
                  tags: savedVideo.tags,
                  durationSeconds: savedVideo.durationSeconds,
                  views: savedVideo.views,
                  likes: savedVideo.likes,
                  viewers: savedVideo.viewers,
                  isLive: savedVideo.isLive ?? false,
                  kind: savedVideo.kind ?? "long",
                  publishedAt: savedVideo.publishedAt,
                  pricing: savedVideo.pricing ?? "free",
                }
              : historyVideo ? historyEntryToMediaItem(historyVideo) : {
                  id: note.videoId,
                  platformId: "unknown",
                  title: note.videoTitle,
                  creator: "Unknown creator",
                  url: "",
                  thumbnail: "",
                  isLive: false,
                  kind: "long",
                  pricing: "free",
                });
            return (
              <div
                key={note.id}
                className="grid min-w-0 items-stretch grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
              >
                <div className="relative min-w-0">
                  <VideoCard item={mediaItem} onPlay={onPlay} />
                </div>
                <div className="min-w-0 sm:col-span-1 lg:col-span-2 xl:col-span-3"><InlineRichNoteEditor note={note} pid={pid} mode={mode} onChange={onChange} /></div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create note dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent>
          <SubDialogHeader>
            <DialogTitle>New Note</DialogTitle>
            <DialogDescription>Create a note attached to a saved video.</DialogDescription>
          </SubDialogHeader>
          <NoteEditForm
            notes={notes}
            initial={null}
            onSubmit={(title, content) => {
              createNote(pid, title, content, mode);
              onChange();
              setShowCreate(false);
            }}
            onCancel={() => setShowCreate(false)}
          />
        </DialogContent>
      </Dialog>

    </div>
  );
}

/* ── Inline rich-text editor for each video's Notes column ── */

function noteTextToHtml(value: string): string {
  if (/<\/?(?:p|br|strong|b|em|i|u|ul|ol|li|h2|h3|a)\b/i.test(value)) {
    return sanitizeNoteHtml(value);
  }
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .split(/\r?\n/)
    .map((line) => line ? `<p>${line}</p>` : "<p><br></p>")
    .join("");
}

function sanitizeNoteHtml(html: string): string {
  if (typeof DOMParser === "undefined") {
    return html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "").replace(/\son\w+=(?:"[^"]*"|'[^']*')/gi, "");
  }
  const parsed = new DOMParser().parseFromString(html, "text/html");
  const allowed = new Set(["P", "BR", "STRONG", "B", "EM", "I", "U", "UL", "OL", "LI", "H2", "H3", "A"]);
  const clean = (node: Node) => {
    [...node.childNodes].forEach((child) => {
      if (child.nodeType === Node.ELEMENT_NODE) {
        const element = child as HTMLElement;
        if (!allowed.has(element.tagName)) {
          element.replaceWith(...Array.from(element.childNodes));
          return;
        }
        const originalHref = element.tagName === "A" ? element.getAttribute("href") || "" : "";
        [...element.attributes].forEach((attribute) => element.removeAttribute(attribute.name));
        if (element.tagName === "A") {
          try {
            const url = new URL(originalHref);
            if (["http:", "https:", "mailto:"].includes(url.protocol)) {
              element.setAttribute("href", url.href);
              element.setAttribute("target", "_blank");
              element.setAttribute("rel", "noopener noreferrer");
            }
          } catch { /* Discard invalid links. */ }
        }
        clean(element);
      } else if (child.nodeType !== Node.TEXT_NODE) {
        child.remove();
      }
    });
  };
  clean(parsed.body);
  return parsed.body.innerHTML;
}

function InlineRichNoteEditor({
  note,
  pid,
  mode,
  onChange,
}: {
  note: ReturnType<typeof listNotes>[0];
  pid: string;
  mode: ReturnType<typeof getActiveMode>;
  onChange: () => void;
}) {
  const editorRef = useRef<HTMLDivElement>(null);
  const [dirty, setDirty] = useState(false);
  const [saved, setSaved] = useState(false);

  const format = async (command: string) => {
    editorRef.current?.focus();
    if (command === "createLink") {
      const href = await appPrompt("Enter the link URL", "https://", "Add link");
      if (!href?.trim()) return;
      document.execCommand(command, false, href.trim());
    } else {
      document.execCommand(command, false);
    }
    setDirty(true);
    setSaved(false);
  };

  const save = () => {
    if (!editorRef.current) return;
    const content = sanitizeNoteHtml(editorRef.current.innerHTML);
    updateNote(pid, note.id, { content }, mode);
    setDirty(false);
    setSaved(true);
    onChange();
  };

  return (
    <section className="flex h-full min-h-0 min-w-0 flex-col rounded-md border border-border bg-muted/25 p-3">
      <div className="mb-2 flex min-w-0 items-center gap-2">
        <NotebookPen className="size-4 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1 truncate text-sm font-semibold">{note.videoTitle}</span>
        <span className="shrink-0 text-[10px] text-muted-foreground">{new Date(note.createdAt).toLocaleDateString()}</span>
        <Button type="button" variant="ghost" size="icon" className="size-7 shrink-0 text-destructive hover:text-destructive" onClick={() => { deleteNote(pid, note.id, mode); onChange(); }} aria-label="Delete note" title="Delete note"><Trash2 className="size-3.5" /></Button>
      </div>
      <div className="mb-2 flex flex-wrap items-center gap-1 border-b border-border pb-2" role="toolbar" aria-label="Note formatting">
        <Button type="button" variant="outline" size="icon" className="size-7" onMouseDown={(event) => event.preventDefault()} onClick={() => void format("bold")} aria-label="Bold" title="Bold"><Bold className="size-3.5" /></Button>
        <Button type="button" variant="outline" size="icon" className="size-7" onMouseDown={(event) => event.preventDefault()} onClick={() => void format("italic")} aria-label="Italic" title="Italic"><Italic className="size-3.5" /></Button>
        <Button type="button" variant="outline" size="icon" className="size-7" onMouseDown={(event) => event.preventDefault()} onClick={() => void format("underline")} aria-label="Underline" title="Underline"><UnderlineIcon className="size-3.5" /></Button>
        <Button type="button" variant="outline" size="icon" className="size-7" onMouseDown={(event) => event.preventDefault()} onClick={() => void format("formatBlock")} aria-label="Heading" title="Heading"><Heading2 className="size-3.5" /></Button>
        <Button type="button" variant="outline" size="icon" className="size-7" onMouseDown={(event) => event.preventDefault()} onClick={() => void format("insertUnorderedList")} aria-label="Bulleted list" title="Bulleted list"><List className="size-3.5" /></Button>
        <Button type="button" variant="outline" size="icon" className="size-7" onMouseDown={(event) => event.preventDefault()} onClick={() => void format("insertOrderedList")} aria-label="Numbered list" title="Numbered list"><ListOrdered className="size-3.5" /></Button>
        <Button type="button" variant="outline" size="icon" className="size-7" onMouseDown={(event) => event.preventDefault()} onClick={() => void format("createLink")} aria-label="Add link" title="Add link"><Link2 className="size-3.5" /></Button>
        <span className="ml-auto text-[10px] text-muted-foreground">{dirty ? "Unsaved changes" : saved ? "Saved" : " "}</span>
        <Button type="button" size="sm" className="h-7 gap-1 px-2" onClick={save} disabled={!dirty}><Check className="size-3.5" />Save</Button>
      </div>
      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        onInput={() => { setDirty(true); setSaved(false); }}
        onKeyDown={(event) => {
          if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
            event.preventDefault();
            save();
          }
        }}
        dangerouslySetInnerHTML={{ __html: noteTextToHtml(note.content) }}
        className="min-h-0 flex-1 overflow-y-auto rounded-sm px-1 py-1 text-sm leading-relaxed outline-none empty:before:pointer-events-none empty:before:text-muted-foreground empty:before:content-['Write_your_notes_here…'] [&_a]:text-primary [&_a]:underline [&_h2]:my-2 [&_h2]:text-base [&_h2]:font-semibold [&_h3]:my-1 [&_h3]:font-semibold [&_li]:ml-5 [&_ol]:list-decimal [&_p]:mb-2 [&_ul]:list-disc"
      />
    </section>
  );
}

/* ── Global search results ── */

function GlobalSearchResults({
  pid,
  mode,
  results,
  onChange,
}: {
  pid: string;
  mode: ReturnType<typeof getActiveMode>;
  results: ReturnType<typeof searchLibrary>;
  onChange: () => void;
}) {
  const allSections =
    results.saved.length === 0 &&
    results.collections.length === 0 &&
    results.playlists.length === 0 &&
    results.notes.length === 0;

  if (allSections) {
    return <EmptyState icon={<Search className="size-6" />} message="No results found in your library." />;
  }

  return (
    <div className="flex flex-col gap-4">
      {results.saved.length > 0 && (
        <div>
          <h4 className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <Save className="size-3" /> Saved Videos ({results.saved.length})
          </h4>
          <div className="flex flex-col gap-1">
            {results.saved.map((v) => {
              const platform = platformById(v.platformId);
              return (
                <div key={v.id} className="flex items-center gap-2 rounded-md border border-border bg-card/30 px-2 py-1.5">
                  <a href={v.url} target="_blank" rel="noopener noreferrer" className="flex flex-col min-w-0 flex-1">
                    <span className="truncate text-xs font-medium">{v.title}</span>
                    <span className="text-[10px] text-muted-foreground">
                      {v.creator} · {platform?.name}
                    </span>
                  </a>
                  <VisibilityBadge visibility={v.visibility} />
                </div>
              );
            })}
          </div>
        </div>
      )}

      {results.collections.length > 0 && (
        <div>
          <h4 className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <BookOpen className="size-3" /> Collections ({results.collections.length})
          </h4>
          <div className="flex flex-col gap-1">
            {results.collections.map((c) => (
              <div key={c.id} className="flex items-center gap-2 rounded-md border border-border bg-card/30 px-2 py-1.5">
                <BookOpen className="size-3" />
                <span className="text-xs font-medium">{c.name}</span>
                <VisibilityBadge visibility={c.visibility} />
                <span className="ml-auto text-[10px] text-muted-foreground">
                  {c.videoIds.length} videos · {c.playlistIds.length} playlists
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {results.playlists.length > 0 && (
        <div>
          <h4 className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <ListVideo className="size-3" /> Playlists ({results.playlists.length})
          </h4>
          <div className="flex flex-col gap-1">
            {results.playlists.map((p) => (
              <div key={p.id} className="flex items-center gap-2 rounded-md border border-border bg-card/30 px-2 py-1.5">
                <ListVideo className="size-3" />
                <span className="text-xs font-medium">{p.name}</span>
                <VisibilityBadge visibility={p.visibility} />
                <span className="ml-auto text-[10px] text-muted-foreground">
                  {p.videoIds.length} videos
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {results.notes.length > 0 && (
        <div>
          <h4 className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <NotebookPen className="size-3" /> Notes ({results.notes.length})
          </h4>
          <div className="flex flex-col gap-1">
            {results.notes.map((n) => (
              <div key={n.id} className="rounded-md border border-border bg-card/30 px-2 py-1.5">
                <span className="text-xs font-medium">{n.videoTitle}</span>
                <p className="mt-0.5 line-clamp-1 text-[10px] text-muted-foreground">{n.content}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Forms ── */

function CollectionCreateForm({
  onSubmit,
  onCancel,
}: {
  onSubmit: (name: string, description: string, visibility: Visibility) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState<Visibility>("private");

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <label className="text-xs font-medium">Name</label>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="My Collection" />
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-xs font-medium">Description (optional)</label>
        <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What is this collection about?" />
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-xs font-medium">Privacy</label>
        <div className="flex items-center gap-1">
          {(["private", "public", "unlisted"] as Visibility[]).map((v) => (
            <Button
              key={v}
              variant={visibility === v ? "default" : "outline"}
              size="sm"
              onClick={() => setVisibility(v)}
            >
              {VISIBILITY_ICON[v]} {VISIBILITY_LABEL[v]}
            </Button>
          ))}
        </div>
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={onCancel}>Cancel</Button>
        <Button size="sm" onClick={() => onSubmit(name, description, visibility)} disabled={!name.trim()}>
          Create
        </Button>
      </div>
    </div>
  );
}

function NoteEditForm({
  notes,
  initial,
  onSubmit,
  onCancel,
}: {
  notes: ReturnType<typeof listNotes>;
  initial: ReturnType<typeof listNotes>[0] | null;
  onSubmit: (title: string, content: string) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(initial?.videoTitle ?? "");
  const [content, setContent] = useState(initial?.content ?? "");

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <label className="text-xs font-medium">Video title</label>
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Video this note is attached to"
          list="note-video-options"
        />
        <datalist id="note-video-options">
          {notes.map((n) => (
            <option key={n.id} value={n.videoTitle} />
          ))}
        </datalist>
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-xs font-medium">Note content</label>
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Write your note…"
          rows={4}
          className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm outline-none focus-visible:border-ring focus-visible:ring-ring/50"
        />
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={onCancel}>Cancel</Button>
        <Button size="sm" onClick={() => onSubmit(title, content)} disabled={!title.trim() && !content.trim()}>
          {initial ? "Save" : "Create"}
        </Button>
      </div>
    </div>
  );
}

/* ── cn helper (local to avoid extra import) ── */

function cn(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

/* ── syncTickLocal: returns a constant so useMemo dep is stable ── */

function syncTickLocal(_: () => void): number {
  return 0;
}
