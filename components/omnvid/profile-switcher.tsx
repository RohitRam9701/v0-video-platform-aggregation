"use client";

import { useState } from "react";
import { ChevronDown, Plus, Users } from "lucide-react";
import { AvatarVisual } from "@/components/omnvid/avatar-picker";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import { listProfiles } from "@/lib/profile-store";

export function ProfileSwitcher() {
  const { account, activeProfile, setActiveProfile, refresh } = useOmnvid();
  const [open, setOpen] = useState(false);

  const profiles = listProfiles();

  return (
    <DropdownMenu open={open} onOpenChange={(v) => { setOpen(v); if (!v) refresh(); }}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          className="h-9 gap-2 border-border/80 bg-background/50 hover:bg-accent"
          aria-label="Switch profile"
        >
          <Users className="size-3.5 text-muted-foreground" />
          <span className="flex size-5 items-center justify-center overflow-hidden rounded-full bg-primary/15">
            <AvatarVisual value={activeProfile.avatar} className="size-full" />
          </span>
          <span className="max-w-[8rem] truncate text-sm">{activeProfile.name}</span>
          <ChevronDown className="size-3.5 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuItem className="px-2 py-1.5 text-xs font-medium text-muted-foreground">
          {account.profiles.length} profiles · Family
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {profiles.map((profile) => (
          <DropdownMenuItem
            key={profile.id}
            onClick={() => {
              setActiveProfile(profile.id);
              setOpen(false);
            }}
            className="gap-2.5"
          >
            <span className="flex size-7 items-center justify-center overflow-hidden rounded-full bg-primary/15">
              <AvatarVisual value={profile.avatar} className="size-full" />
            </span>
            <div className="flex flex-col">
              <span className="flex items-center gap-1.5 text-sm">
                {profile.name}
                {profile.id === account.ownerProfileId && (
                  <span className="rounded bg-muted px-1 py-0.5 text-[9px] uppercase text-muted-foreground">
                    Owner
                  </span>
                )}
              </span>
              {profile.isChild && (
                <span className="text-[10px] text-muted-foreground">Child · restrictions on</span>
              )}
              {profile.pinHash && !profile.isChild && (
                <span className="text-[10px] text-muted-foreground">PIN protected</span>
              )}
            </div>
            {profile.id === activeProfile.id && (
              <span className="ml-auto size-2 rounded-full bg-primary" />
            )}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={() => {
            window.dispatchEvent(new CustomEvent("omnvid:open-profile-manager"));
            setOpen(false);
          }}
        >
          <Plus className="size-4" />
          Manage family
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
