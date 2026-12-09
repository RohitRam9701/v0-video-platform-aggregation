"use client";

/**
 * Channel name dialog — lets the user set/own the channel name for the
 * active profile. The channel name is what appears under "Your channel" in
 * the left navigation and as the creator of uploaded (Prism/Spectrum) videos.
 */

import { useEffect, useState } from "react";
import { Radio } from "lucide-react";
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
import { useOmnvid } from "@/hooks/use-omnvid-state";
import { setChannelName } from "@/lib/profile-store";

export function ChannelNameDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { activeProfile, refresh } = useOmnvid();
  const [name, setName] = useState(activeProfile.channelName);

  useEffect(() => {
    if (open) setName(activeProfile.channelName);
  }, [open, activeProfile.channelName]);

  const handleSave = () => {
    setChannelName(activeProfile.id, name);
    refresh();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Radio className="size-5" />
            Channel name
          </DialogTitle>
          <DialogDescription>
            Set the name of your channel. It appears under "Your channel" in the
            left navigation and as the creator of your uploaded videos.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          <Label htmlFor="channel-name">Channel name</Label>
          <Input
            id="channel-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your channel name"
            onKeyDown={(e) => e.key === "Enter" && handleSave()}
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={!name.trim()}>
            Save channel name
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
