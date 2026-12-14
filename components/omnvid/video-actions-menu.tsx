"use client";

import { useState } from "react";
import {
  Bookmark,
  BookOpen,
  Check,
  Heart,
  ListVideo,
  PencilLine,
  Plus,
  Save,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { MediaItem } from "@/lib/aggregator/types";
import {
  addToCollection,
  addToPlaylist,
  createCollection,
  createPlaylist,
  createNote,
  isSaved,
  isLiked,
  isFollowed,
  listCollections,
  listPlaylists,
  toggleFollowPlatform,
  toggleLike,
  toggleSave,
} from "@/lib/library";
import type { Profile } from "@/lib/profile-store";
import { getActiveMode } from "@/lib/adult-mode";

interface VideoActionsMenuProps {
  profile: Profile;
  item: MediaItem;
  onChange?: () => void;
}

export function VideoActionsMenu({ profile, item, onChange }: VideoActionsMenuProps) {
  const [collectionDialog, setCollectionDialog] = useState(false);
  const [playlistDialog, setPlaylistDialog] = useState(false);
  const [noteDialog, setNoteDialog] = useState(false);
  const [collectionName, setCollectionName] = useState("");
  const [playlistName, setPlaylistName] = useState("");
  const [noteContent, setNoteContent] = useState("");
  const [error, setError] = useState("");

  const pid = profile.id;
  const mode = getActiveMode(pid);
  const saved = isSaved(pid, item.id, mode);
  const liked = isLiked(pid, item.id, mode);
  const followed = isFollowed(pid, item.platformId);

  const handleSave = () => {
    toggleSave(pid, item, mode);
    onChange?.();
  };

  const handleLike = () => {
    toggleLike(pid, item, mode);
    onChange?.();
  };

  const handleFollow = () => {
    toggleFollowPlatform(pid, item.platformId);
    onChange?.();
  };

  const handleAddCollection = () => {
    const name = collectionName.trim();
    if (!name) {
      setError("Enter a collection name.");
      return;
    }
    const collection = createCollection(pid, name, mode);
    addToCollection(pid, collection.id, item.id, mode);
    setCollectionName("");
    setCollectionDialog(false);
    onChange?.();
  };

  const handleAddPlaylist = () => {
    const name = playlistName.trim();
    if (!name) {
      setError("Enter a playlist name.");
      return;
    }
    const cols = listCollections(pid, mode);
    const targetCol = cols[0];
    let playlist;
    if (!targetCol) {
      const col = createCollection(pid, "My Collection", mode);
      playlist = createPlaylist(pid, col.id, name, mode);
    } else {
      playlist = createPlaylist(pid, targetCol.id, name, mode);
    }
    addToPlaylist(pid, playlist.id, item.id, mode);
    setPlaylistName("");
    setPlaylistDialog(false);
    onChange?.();
  };

  const handleSaveNote = () => {
    if (!noteContent.trim()) {
      setError("Note content cannot be empty.");
      return;
    }
    createNote(pid, item.id, item.title, noteContent.trim(), mode);
    setNoteContent("");
    setNoteDialog(false);
    onChange?.();
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="size-8 text-muted-foreground hover:text-foreground"
            aria-label="Video actions"
          >
            <Save className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuItem onClick={handleSave}>
            <Save className="size-4" />
            {saved ? "Remove from library" : "Save to library"}
            {saved && <Check className="ml-auto size-3.5 text-primary" />}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={handleLike}>
            <Heart className="size-4" />
            {liked ? "Remove from liked" : "Like video"}
            {liked && <Check className="ml-auto size-3.5 text-primary" />}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={handleFollow}>
            <BookOpen className="size-4" />
            {followed ? "Unfollow platform" : "Follow platform"}
            {followed && <Check className="ml-auto size-3.5 text-primary" />}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setCollectionDialog(true)}>
            <Bookmark className="size-4" />
            Add to collection
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setPlaylistDialog(true)}>
            <ListVideo className="size-4" />
            Add to playlist
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setNoteDialog(true)}>
            <PencilLine className="size-4" />
            Add a note
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* New collection dialog */}
      <Dialog open={collectionDialog} onOpenChange={setCollectionDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add to collection</DialogTitle>
            <DialogDescription>
              {listCollections(pid).length > 0
                ? "Choose an existing collection or create a new one."
                : "Create a collection to organize this video."}
            </DialogDescription>
          </DialogHeader>
          {listCollections(pid).length > 0 && (
            <div className="flex flex-col gap-1">
              {listCollections(pid).map((collection) => (
                <Button
                  key={collection.id}
                  variant="outline"
                  className="justify-start"
                  onClick={() => {
                    addToCollection(pid, collection.id, item.id);
                    setCollectionDialog(false);
                    onChange?.();
                  }}
                >
                  <Bookmark className="size-4" />
                  {collection.name}
                  <span className="ml-auto text-xs text-muted-foreground">
                    {collection.videoIds.length}
                  </span>
                </Button>
              ))}
            </div>
          )}
          <div className="flex flex-col gap-2">
            <label className="text-sm text-muted-foreground" htmlFor="collection-name">
              New collection name
            </label>
            <Input
              id="collection-name"
              value={collectionName}
              onChange={(e) => setCollectionName(e.target.value)}
              placeholder="e.g. React course"
            />
            {error && <p className="text-xs text-destructive">{error}</p>}
            <Button onClick={handleAddCollection}>
              <Plus className="size-4" />
              Create & add
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* New playlist dialog */}
      <Dialog open={playlistDialog} onOpenChange={setPlaylistDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add to playlist</DialogTitle>
            <DialogDescription>Choose an existing playlist or create a new one.</DialogDescription>
          </DialogHeader>
          {listPlaylists(pid, mode).length > 0 && (
            <div className="flex flex-col gap-1">
              {listPlaylists(pid, mode).map((playlist) => (
                <Button
                  key={playlist.id}
                  variant="outline"
                  className="justify-start"
                  onClick={() => {
                    addToPlaylist(pid, playlist.id, item.id);
                    setPlaylistDialog(false);
                    onChange?.();
                  }}
                >
                  <ListVideo className="size-4" />
                  {playlist.name}
                  <span className="ml-auto text-xs text-muted-foreground">
                    {playlist.videoIds.length}
                  </span>
                </Button>
              ))}
            </div>
          )}
          <div className="flex flex-col gap-2">
            <label className="text-sm text-muted-foreground" htmlFor="playlist-name">
              New playlist name
            </label>
            <Input
              id="playlist-name"
              value={playlistName}
              onChange={(e) => setPlaylistName(e.target.value)}
              placeholder="e.g. Watch later"
            />
            {error && <p className="text-xs text-destructive">{error}</p>}
            <Button onClick={handleAddPlaylist}>
              <Plus className="size-4" />
              Create & add
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Note dialog */}
      <Dialog open={noteDialog} onOpenChange={setNoteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Note on video</DialogTitle>
            <DialogDescription>
              <span className="line-clamp-1">{item.title}</span>
            </DialogDescription>
          </DialogHeader>
          <textarea
            value={noteContent}
            onChange={(e) => setNoteContent(e.target.value)}
            placeholder="Write your notes, key points, timestamps..."
            className="min-h-32 w-full rounded-md border border-input bg-transparent p-3 text-sm shadow-sm outline-none focus-visible:ring-1 focus-visible:ring-ring"
          />
          {error && <p className="text-xs text-destructive">{error}</p>}
          <Button onClick={handleSaveNote}>Save note</Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
