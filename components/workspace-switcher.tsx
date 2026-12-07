"use client";

import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Check, ChevronsUpDown, Layers } from "lucide-react";
import { toast } from "sonner";
import { useProfile } from "@/components/profile-provider";

export function WorkspaceSwitcher() {
  const { workspace, workspaces, setWorkspace } = useProfile();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="h-9 gap-2" aria-label="Switch workspace">
          <Layers className="size-4 text-primary" />
          <span className="hidden max-w-40 truncate sm:inline">{workspace.name}</span>
          <ChevronsUpDown className="size-3.5 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-72">
        <DropdownMenuLabel>Workspaces</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {workspaces.map((w) => (
          <DropdownMenuItem key={w.id} className="flex items-start gap-2"
            onSelect={() => setWorkspace(w.id).catch((e) => toast.error(e instanceof Error ? e.message : "Could not switch workspace"))}>
            <Check className={`mt-0.5 size-4 ${w.id === workspace.id ? "opacity-100" : "opacity-0"}`} />
            <span><span className="block text-sm font-medium">{w.name}</span><span className="block text-xs text-muted-foreground">{w.description}</span></span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
