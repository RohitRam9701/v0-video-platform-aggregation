"use client";

import { useState } from "react";
import {
  Bookmark,
  BookOpen,
  History,
  ListVideo,
  NotebookPen,
  Save,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DialogHeader,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import {
  deleteBookmark,
  deleteCollection,
  deleteNote,
  deletePlaylist,
  listBookmarks,
  listCollections,
  listHistory,
  listNotes,
  listPlaylists,
  listSaved,
  listSearchHistory,
  unsaveVideo,
} from "@/lib/library";
import { platformById } from "@/lib/platforms";
import { getActiveMode } from "@/lib/adult-mode";

export function LibraryPanel() {
  const { activeProfile, refresh } = useOmnvid();
  const mode = getActiveMode(activeProfile.id);
  const pid = activeProfile.id;
  const [syncTick, setSyncTick] = useState(0);

  const sync = () => {
    setSyncTick((n) => n + 1);
    refresh();
  };

  const saved = listSaved(pid, mode);
  const collections = listCollections(pid, mode);
  const playlists = listPlaylists(pid, mode);
  const notes = listNotes(pid, mode);
  const bookmarks = listBookmarks(pid, mode);
  const history = listHistory(pid, mode);
  const searches = listSearchHistory(pid, mode);

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="flex h-full flex-col overflow-hidden">
        <DialogHeader className="border-b border-border px-5 py-4">
          <h2 className="flex items-center gap-2 text-lg leading-none font-semibold">
            <BookOpen className="size-5" />
            Library · {activeProfile.name}
          </h2>
          <p className="text-muted-foreground text-sm">
            Saved videos, collections, playlists, notes, bookmarks and history for this profile.
          </p>
        </DialogHeader>

        <Tabs defaultValue="saved" className="flex-1 flex-col overflow-hidden">
          <div className="flex items-center justify-between border-b border-border px-4 py-2">
            <TabsList>
              <TabsTrigger value="saved">
                <Save className="size-3.5" /> Saved ({saved.length})
              </TabsTrigger>
              <TabsTrigger value="collections">
                <Bookmark className="size-3.5" /> Collections ({collections.length})
              </TabsTrigger>
              <TabsTrigger value="playlists">
                <ListVideo className="size-3.5" /> Playlists ({playlists.length})
              </TabsTrigger>
              <TabsTrigger value="notes">
                <NotebookPen className="size-3.5" /> Notes ({notes.length})
              </TabsTrigger>
              <TabsTrigger value="bookmarks">
                <BookOpen className="size-3.5" /> Bookmarks ({bookmarks.length})
              </TabsTrigger>
              <TabsTrigger value="history">
                <History className="size-3.5" /> History ({history.length})
              </TabsTrigger>
            </TabsList>
          </div>

          <ScrollArea className="h-[50vh]">
            <TabsContent value="saved" className="mt-0 p-4">
              <SavedList pid={pid} items={saved} onChange={sync} />
            </TabsContent>
            <TabsContent value="collections" className="mt-0 p-4">
              <CollectionsList pid={pid} collections={collections} onChange={sync} />
            </TabsContent>
            <TabsContent value="playlists" className="mt-0 p-4">
              <PlaylistsList pid={pid} mode={mode} playlists={playlists} onChange={sync} />
            </TabsContent>
            <TabsContent value="notes" className="mt-0 p-4">
              <NotesList pid={pid} mode={mode} notes={notes} onChange={sync} />
            </TabsContent>
            <TabsContent value="bookmarks" className="mt-0 p-4">
              <BookmarksList pid={pid} mode={mode} bookmarks={bookmarks} onChange={sync} />
            </TabsContent>
            <TabsContent value="history" className="mt-0 p-4">
              <HistoryList pid={pid} items={history} searches={searches} onChange={sync} />
            </TabsContent>
          </ScrollArea>
        </Tabs>
      </div>
    </div>
  );
}

function EmptyState({ icon, message }: { icon: React.ReactNode; message: string }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border p-8 text-center">
      <div className="text-muted-foreground">{icon}</div>
      <p className="text-sm text-muted-foreground">{message}</p>
    </div>
  );
}

function SavedList({
  pid,
  items,
  onChange,
}: {
  pid: string;
  items: ReturnType<typeof listSaved>;
  onChange: () => void;
}) {
  if (items.length === 0)
    return <EmptyState icon={<Save className="size-6" />} message="No saved videos yet. Use the video actions menu to save." />;
  return (
    <div className="flex flex-col gap-2">
      {items.map((item) => {
        const platform = platformById(item.platformId);
        return (
          <div key={item.id} className="flex items-center gap-3 rounded-lg border border-border bg-card/40 p-3">
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex flex-col min-w-0 flex-1"
            >
              <span className="truncate text-sm font-medium">{item.title}</span>
              <span className="truncate text-xs text-muted-foreground">
                {item.creator} · {platform?.name ?? item.platformId}
              </span>
            </a>
            <Button
              variant="ghost"
              size="icon"
              className="size-8 text-destructive hover:text-destructive"
              onClick={() => {
                unsaveVideo(pid, item.id);
                onChange();
              }}
              aria-label="Remove from library"
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
        );
      })}
    </div>
  );
}

function CollectionsList({
  pid,
  collections,
  onChange,
}: {
  pid: string;
  collections: ReturnType<typeof listCollections>;
  onChange: () => void;
}) {
  if (collections.length === 0)
    return <EmptyState icon={<Bookmark className="size-6" />} message="No collections yet." />;
  return (
    <div className="flex flex-col gap-3">
      {collections.map((collection) => (
        <div key={collection.id} className="rounded-lg border border-border bg-card/40 p-3">
          <div className="flex items-center gap-2">
            <Bookmark className="size-4" />
            <span className="text-sm font-medium">{collection.name}</span>
            <span className="ml-auto text-xs text-muted-foreground">{collection.videoIds.length} videos</span>
            <Button
              variant="ghost"
              size="icon"
              className="size-7 text-destructive hover:text-destructive"
              onClick={() => {
                deleteCollection(pid, collection.id);
                onChange();
              }}
              aria-label="Delete collection"
            >
              <Trash2 className="size-3.5" />
            </Button>
          </div>
          {collection.description && (
            <p className="mt-1 text-xs text-muted-foreground">{collection.description}</p>
          )}
        </div>
      ))}
    </div>
  );
}

function PlaylistsList({
  pid,
  mode,
  playlists,
  onChange,
}: {
  pid: string;
  mode: ReturnType<typeof getActiveMode>;
  playlists: ReturnType<typeof listPlaylists>;
  onChange: () => void;
}) {
  if (playlists.length === 0)
    return <EmptyState icon={<ListVideo className="size-6" />} message="No playlists yet." />;
  return (
    <div className="flex flex-col gap-3">
      {playlists.map((playlist) => (
        <div key={playlist.id} className="rounded-lg border border-border bg-card/40 p-3">
          <div className="flex items-center gap-2">
            <ListVideo className="size-4" />
            <span className="text-sm font-medium">{playlist.name}</span>
            <span className="ml-auto text-xs text-muted-foreground">{playlist.videoIds.length} videos</span>
            <Button
              variant="ghost"
              size="icon"
              className="size-7 text-destructive hover:text-destructive"
              onClick={() => {
                deletePlaylist(pid, playlist.id, mode);
                onChange();
              }}
              aria-label="Delete playlist"
            >
              <Trash2 className="size-3.5" />
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}

function NotesList({
  pid,
  mode,
  notes,
  onChange,
}: {
  pid: string;
  mode: ReturnType<typeof getActiveMode>;
  notes: ReturnType<typeof listNotes>;
  onChange: () => void;
}) {
  if (notes.length === 0)
    return <EmptyState icon={<NotebookPen className="size-6" />} message="No notes yet." />;
  return (
    <div className="flex flex-col gap-2">
      {notes.map((note) => (
        <div key={note.id} className="rounded-lg border border-border bg-card/40 p-3">
          <div className="flex items-center gap-2">
            <NotebookPen className="size-4" />
            <span className="truncate text-sm font-medium">{note.videoTitle}</span>
            <Button
              variant="ghost"
              size="icon"
              className="size-7 ml-auto text-destructive hover:text-destructive"
              onClick={() => {
                deleteNote(pid, note.id, mode);
                onChange();
              }}
              aria-label="Delete note"
            >
              <Trash2 className="size-3.5" />
            </Button>
          </div>
          <p className="mt-1 whitespace-pre-wrap text-xs text-muted-foreground">{note.content}</p>
        </div>
      ))}
    </div>
  );
}

function BookmarksList({
  pid,
  mode,
  bookmarks,
  onChange,
}: {
  pid: string;
  mode: ReturnType<typeof getActiveMode>;
  bookmarks: ReturnType<typeof listBookmarks>;
  onChange: () => void;
}) {
  if (bookmarks.length === 0)
    return <EmptyState icon={<BookOpen className="size-6" />} message="No bookmarks yet." />;
  return (
    <div className="flex flex-col gap-2">
      {bookmarks.map((bookmark) => (
        <div key={bookmark.id} className="flex items-center gap-2 rounded-lg border border-border bg-card/40 p-3">
          <BookOpen className="size-4 shrink-0" />
          <div className="flex flex-col min-w-0 flex-1">
            <span className="truncate text-sm font-medium">{bookmark.videoTitle}</span>
            <span className="text-[10px] text-muted-foreground">
              {bookmark.categoryIds.length} categories
            </span>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="size-7 text-destructive hover:text-destructive"
            onClick={() => {
              deleteBookmark(pid, bookmark.id, mode);
              onChange();
            }}
            aria-label="Remove bookmark"
          >
            <Trash2 className="size-3.5" />
          </Button>
        </div>
      ))}
    </div>
  );
}

function HistoryList({
  pid,
  items,
  searches,
  onChange,
}: {
  pid: string;
  items: ReturnType<typeof listHistory>;
  searches: ReturnType<typeof listSearchHistory>;
  onChange: () => void;
}) {
  if (items.length === 0 && searches.length === 0)
    return <EmptyState icon={<History className="size-6" />} message="No history yet." />;
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h4 className="mb-2 text-sm font-semibold">Watch history</h4>
        <div className="flex flex-col gap-2">
          {items.map((entry) => (
            <div key={entry.id} className="flex items-center gap-2 rounded-lg border border-border bg-card/40 p-2">
              <History className="size-4 shrink-0" />
              <span
                className="truncate text-sm"
                title={entry.videoTitle}
              >
                {entry.videoTitle}
              </span>
              <span className="ml-auto text-[10px] text-muted-foreground">
                {Math.round(entry.progressSeconds)}s
              </span>
            </div>
          ))}
        </div>
      </div>
      {searches.length > 0 && (
        <div>
          <h4 className="mb-2 text-sm font-semibold">Search history</h4>
          <div className="flex flex-wrap gap-1.5">
            {searches.map((entry) => (
              <span key={entry.id} className="rounded-full bg-muted px-2 py-1 text-xs">
                {entry.query}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
