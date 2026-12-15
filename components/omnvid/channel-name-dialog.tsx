"use client";

/**
 * Channels manager — lets the user create multiple channels for the active
 * profile and switch between them. The active channel is what appears under
 * "Your channel" in the left navigation and as the creator of uploaded
 * (Prism/Spectrum) videos. Each profile owns its own set of channels.
 */

import { useEffect, useState } from "react";
import { Check, CircleDot, Pencil, Plus, Radio, Trash2, Crown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AvatarPicker, AvatarVisual } from "@/components/omnvid/avatar-picker";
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
import { ScrollArea } from "@/components/ui/scroll-area";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import {
  createChannel,
  deleteChannel,
  getActiveChannel,
  listChannels,
  updateChannel,
  type Channel,
} from "@/lib/profile-store";
import { getActiveMode } from "@/lib/adult-mode";

export function ChannelNameDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { activeProfile, refresh } = useOmnvid();
  const mode = getActiveMode(activeProfile.id);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [newName, setNewName] = useState("");
  const [newAvatar, setNewAvatar] = useState("");
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<Channel | null>(null);
  const [editName, setEditName] = useState("");
  const [editAvatar, setEditAvatar] = useState("");

  const sync = () => {
    setChannels(listChannels(activeProfile.id, mode));
  };

  useEffect(() => {
    if (open) sync();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, activeProfile.id, mode, refresh]);

  useEffect(() => {
    if (editing) {
      setEditName(editing.name);
      setEditAvatar(editing.avatar ?? "");
    }
  }, [editing]);

  const totalPersonalChannels = listChannels(activeProfile.id, "normal").length + listChannels(activeProfile.id, "adult").length;
  const activeId =
    channels.find((c) => c.id === getActiveChannel(activeProfile.id, mode)?.id)?.id ??
    channels[0]?.id;

  const handleCreate = () => {
    setError("");
    const name = newName.trim();
    if (!name) return;
    try {
      createChannel(activeProfile.id, name, mode, newAvatar || undefined);
      setNewName("");
      setNewAvatar("");
      sync();
      refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create channel.");
    }
  };

  const handleSaveEdit = () => {
    if (!editing) return;
    setError("");
    try {
      updateChannel(
        activeProfile.id,
        editing.id,
        editName,
        mode,
        editAvatar,
      );
      setEditing(null);
      sync();
      refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update channel.");
    }
  };

  const handleDelete = (channel: Channel) => {
    setError("");
    try {
      deleteChannel(activeProfile.id, channel.id, mode);
      sync();
      refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete channel.");
    }
  };

  const activeChannel = getActiveChannel(activeProfile.id, mode);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Radio className="size-5" />
            Channels · {activeProfile.name}
          </DialogTitle>
          <DialogDescription>
            Each profile has its own Personal channels. The free plan includes up to 3 Personal channels per profile. Community channels have a separate limit and manager.
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="max-h-[42vh] pr-3">
          <div className="flex flex-col gap-2">
            {channels.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
                No channels yet. Create one below.
              </p>
            ) : (
              channels.map((channel) => {
                const isActive = channel.id === activeId;
                return (
                  <div
                    key={channel.id}
                    className={`flex items-center gap-2 rounded-lg border p-2.5 ${
                      isActive
                        ? "border-primary/40 bg-primary/5"
                        : "border-border bg-card/40"
                    }`}
                  >
                    <span
                      className={`flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-md ${
                        isActive
                          ? "bg-primary/15 text-primary"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {channel.avatar ? (
                        <AvatarVisual value={channel.avatar} className="size-full" />
                      ) : isActive ? (
                        <CircleDot className="size-3.5" />
                      ) : (
                        <Radio className="size-3.5" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 text-sm font-medium">
                        {channel.name}
                        {isActive && (
                          <span className="rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                            Active
                          </span>
                        )}
                      </span>
                    </div>
                    {isActive && <span className="flex items-center gap-1 text-xs text-muted-foreground"><Check className="size-3.5" /> Open in tabs</span>}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7"
                      onClick={() => setEditing(channel)}
                      aria-label="Edit channel"
                    >
                      <Pencil className="size-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7 text-destructive hover:text-destructive"
                      onClick={() => handleDelete(channel)}
                      aria-label="Delete channel"
                      disabled={channels.length <= 1}
                      title={
                        channels.length <= 1
                          ? "A profile must keep at least one channel"
                          : "Delete channel"
                      }
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                );
              })
            )}
          </div>
        </ScrollArea>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/30 p-3">
          <div><p className="text-sm font-semibold">Free Personal channels: {totalPersonalChannels}/3</p><p className="text-xs text-muted-foreground">Limit applies to this profile across Normal and Adult modes.</p></div>
          {totalPersonalChannels >= 3 && <Button size="sm" variant="outline" onClick={() => window.location.assign("/channel-plans?type=personal")}><Crown className="mr-1 size-3.5" />Get more channels</Button>}
        </div>
        <div className="rounded-lg border border-dashed border-border p-3">
          <h3 className="mb-2 text-sm font-semibold">Add a new channel</h3>
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="channel-name">Channel name</Label>
              <Input
                id="channel-name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Tech Reviews"
                onKeyDown={(e) => e.key === "Enter" && handleCreate()}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Display picture</Label>
              <AvatarPicker value={newAvatar} onChange={setNewAvatar} compact />
            </div>
            <Button onClick={handleCreate} disabled={!newName.trim() || totalPersonalChannels >= 3}>
              <Plus className="size-4" />
              Add channel
            </Button>
            {totalPersonalChannels >= 3 && <p className="text-xs text-muted-foreground">You have reached this profile's free limit. Use Get more channels to view upgrade options.</p>}
          </div>
        </div>

        <DialogFooter>
          <span className="mr-auto text-xs text-muted-foreground">
            Active: {activeChannel?.name ?? "—"}
          </span>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Done
          </Button>
        </DialogFooter>

        {/* Edit channel dialog — rename + display picture */}
        <Dialog open={Boolean(editing)} onOpenChange={(v) => !v && setEditing(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit channel</DialogTitle>
              <DialogDescription>
                Update the channel name and its display picture.
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="edit-channel-name">Channel name</Label>
                <Input
                  id="edit-channel-name"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSaveEdit()}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Display picture</Label>
                <AvatarPicker value={editAvatar} onChange={setEditAvatar} compact />
              </div>
              <Button onClick={handleSaveEdit} disabled={!editName.trim()}>
                Save changes
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </DialogContent>
    </Dialog>
  );
}
