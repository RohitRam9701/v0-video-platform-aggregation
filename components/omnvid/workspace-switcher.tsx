"use client";

import * as React from "react";
import {
  Briefcase,
  Clapperboard,
  Compass,
  Gamepad2,
  GraduationCap,
  MoreHorizontal,
  Settings,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import {
  reorderWorkspaces,
  setWorkspaceActivated,
} from "@/lib/profile-store";
import {
  WORKSPACE_ORDER,
  WORKSPACES,
  type WorkspaceId,
} from "@/lib/workspaces";

const ICONS: Record<string, React.ComponentType<{ className?: string; style?: React.CSSProperties }>> = {
  GraduationCap,
  Briefcase,
  Clapperboard,
  Gamepad2,
  Compass,
};

export function WorkspaceSwitcher({
  onOpenSettings,
}: {
  onOpenSettings: () => void;
}) {
  const { activeProfile, activeWorkspace, setActiveWorkspace, refresh } = useOmnvid();
  const active = WORKSPACES[activeWorkspace];
  const ActiveIcon = ICONS[active.icon] ?? Compass;

  const handleToggle = (workspaceId: WorkspaceId) => {
    setWorkspaceActivated(activeProfile.id, workspaceId, !activeProfile.workspaces.activated.includes(workspaceId));
    refresh();
  };

  const handleMove = (workspaceId: WorkspaceId, direction: -1 | 1) => {
    const current = WORKSPACE_ORDER.filter((id) =>
      activeProfile.workspaces.activated.includes(id),
    );
    const index = current.indexOf(workspaceId);
    const target = index + direction;
    if (target < 0 || target >= current.length) return;
    [current[index], current[target]] = [current[target], current[index]];
    reorderWorkspaces(activeProfile.id, current);
    refresh();
  };

  return (
    <div className="flex items-center gap-2">
      <Button
        variant="outline"
        size="sm"
        className="h-9 gap-2 border-border/80 bg-background/50 hover:bg-accent"
        onClick={() => setActiveWorkspace(activeWorkspace)}
        style={{ color: active.color }}
        aria-label="Active workspace"
      >
        <ActiveIcon className="size-4" />
        <span className="text-sm font-medium">{active.shortName}</span>
      </Button>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="size-8 text-muted-foreground hover:text-foreground"
            aria-label="Switch workspace"
          >
            <MoreHorizontal className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-72">
          <div className="px-2 py-1.5 text-xs font-medium text-muted-foreground">
            Workspaces · {activeProfile.workspaces.activated.length} active
          </div>
          <DropdownMenuSeparator />
          {WORKSPACE_ORDER.map((workspaceId) => {
            const def = WORKSPACES[workspaceId];
            const Icon = ICONS[def.icon] ?? Compass;
            const isActive = workspaceId === activeWorkspace;
            const isActivated = activeProfile.workspaces.activated.includes(workspaceId);
            const order = activeProfile.workspaces.activated.indexOf(workspaceId);
            return (
              <DropdownMenuItem
                key={workspaceId}
                onClick={() => {
                  if (!isActivated) {
                    handleToggle(workspaceId);
                  }
                  setActiveWorkspace(workspaceId);
                }}
                className="flex flex-col gap-1 py-2"
              >
                <div className="flex items-center gap-2">
                  <Icon className="size-4" style={{ color: def.color }} />
                  <span className="text-sm font-medium">{def.shortName}</span>
                  {isActive && (
                    <span className="ml-auto size-2 rounded-full bg-primary" />
                  )}
                  {!isActivated && (
                    <span className="text-[10px] text-muted-foreground">off</span>
                  )}
                </div>
                <div className="flex items-center gap-2 pl-6">
                  <button
                    type="button"
                    className="rounded px-1.5 py-0.5 text-[10px] text-muted-foreground hover:bg-accent disabled:opacity-30"
                    disabled={order <= 0}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleMove(workspaceId, -1);
                    }}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="rounded px-1.5 py-0.5 text-[10px] text-muted-foreground hover:bg-accent disabled:opacity-30"
                    disabled={order >= activeProfile.workspaces.activated.length - 1}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleMove(workspaceId, 1);
                    }}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    className="ml-auto text-[10px] text-muted-foreground hover:text-foreground"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleToggle(workspaceId);
                    }}
                  >
                    {isActivated ? "Deactivate" : "Activate"}
                  </button>
                </div>
              </DropdownMenuItem>
            );
          })}
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={onOpenSettings}>
            <Settings className="size-4" />
            Workspace settings
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
