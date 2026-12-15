"use client";

/** Create a Personal channel for the active profile and mode. Existing channel
 *  identity, rename and deletion controls live in the selected channel's
 *  Channel Settings tab. */
import { useEffect, useState } from "react";
import { Plus, Radio, Crown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AvatarPicker } from "@/components/omnvid/avatar-picker";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import { createChannel, listChannels } from "@/lib/profile-store";
import { getActiveMode } from "@/lib/adult-mode";

export function ChannelNameDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { activeProfile, refresh } = useOmnvid();
  const mode = getActiveMode(activeProfile.id);
  const [newName, setNewName] = useState("");
  const [newAvatar, setNewAvatar] = useState("");
  const [error, setError] = useState("");
  const totalPersonalChannels = listChannels(activeProfile.id, "normal").length + listChannels(activeProfile.id, "adult").length;

  useEffect(() => {
    if (!open) {
      setNewName("");
      setNewAvatar("");
      setError("");
    }
  }, [open]);

  const handleCreate = () => {
    setError("");
    if (!newName.trim()) return;
    try {
      createChannel(activeProfile.id, newName, mode, newAvatar || undefined);
      setNewName("");
      setNewAvatar("");
      refresh();
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create channel.");
    }
  };

  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="max-w-lg">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2"><Radio className="size-5" />Create Personal channel</DialogTitle>
        <DialogDescription>Create a new channel for {activeProfile.name}. It will be added to the Personal channel tabs in this mode.</DialogDescription>
      </DialogHeader>
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1.5"><Label htmlFor="new-personal-channel-name">Channel name</Label><Input id="new-personal-channel-name" value={newName} onChange={event => setNewName(event.target.value)} placeholder="e.g. Tech Reviews" maxLength={60} /></div>
        <div className="flex flex-col gap-1.5"><Label>Display picture</Label><AvatarPicker value={newAvatar} onChange={setNewAvatar} compact /></div>
        <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/30 p-3">
          <div><p className="text-sm font-semibold">Free Personal channels: {totalPersonalChannels}/3</p><p className="text-xs text-muted-foreground">Per profile across Normal and Adult modes.</p></div>
          {totalPersonalChannels >= 3 && <Button size="sm" variant="outline" onClick={() => window.location.assign("/channel-plans?type=personal")}><Crown className="mr-1 size-3.5" />Get more</Button>}
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </div>
      <DialogFooter><Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button onClick={handleCreate} disabled={!newName.trim() || totalPersonalChannels >= 3}><Plus className="mr-1 size-4" />Create channel</Button></DialogFooter>
    </DialogContent>
  </Dialog>;
}
