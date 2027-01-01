"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useState } from "react";

export function PopupTestHarness() {
  const [open, setOpen] = useState(false);

  return (
    <main className="min-h-screen bg-background p-8 text-foreground">
      <div className="flex flex-wrap gap-4">
        <button
          type="button"
          aria-label="Open drag test dialog"
          onClick={() => setOpen(true)}
          className="rounded-md border px-4 py-2"
        >
          Open drag test dialog
        </button>

        <Popover>
          <PopoverTrigger asChild>
            <button type="button" className="rounded-md border px-4 py-2">Open popover test</button>
          </PopoverTrigger>
          <PopoverContent side="bottom" align="start">
            <p>Popover content is visible.</p>
          </PopoverContent>
        </Popover>

        <Select defaultValue="alpha">
          <SelectTrigger aria-label="Open select test">
            <SelectValue placeholder="Choose test option" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="alpha">Alpha option</SelectItem>
            <SelectItem value="beta">Beta option</SelectItem>
          </SelectContent>
        </Select>

        <Tooltip>
          <TooltipTrigger asChild>
            <button type="button" className="rounded-md border px-4 py-2">Hover tooltip test</button>
          </TooltipTrigger>
          <TooltipContent>Tooltip content is visible.</TooltipContent>
        </Tooltip>

        <HoverCard openDelay={0}>
          <HoverCardTrigger asChild>
            <button type="button" className="rounded-md border px-4 py-2">Hover card test</button>
          </HoverCardTrigger>
          <HoverCardContent>Hover card content is visible.</HoverCardContent>
        </HoverCard>

        <ContextMenu>
          <ContextMenuTrigger asChild>
            <button id="context-menu-test-trigger" type="button" className="rounded-md border px-4 py-2">
              Right-click context test
            </button>
          </ContextMenuTrigger>
          <ContextMenuContent>
            <ContextMenuItem>Context menu item</ContextMenuItem>
          </ContextMenuContent>
        </ContextMenu>

        <Sheet>
          <SheetTrigger asChild>
            <button type="button" className="rounded-md border px-4 py-2">Open sheet test</button>
          </SheetTrigger>
          <SheetContent>
            <SheetHeader>
              <SheetTitle>Sheet test</SheetTitle>
              <SheetDescription>Sheet content is visible.</SheetDescription>
            </SheetHeader>
          </SheetContent>
        </Sheet>

        <AlertDialog>
          <AlertDialogTrigger asChild>
            <button type="button" className="rounded-md border px-4 py-2">Open alert dialog test</button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Alert dialog test</AlertDialogTitle>
              <AlertDialogDescription>Alert dialog content is visible.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction>Continue</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Draggable popup test</DialogTitle>
            <DialogDescription>
              A compact test dialog used to verify horizontal and vertical dragging,
              repeated movement, and viewport edge clamping.
            </DialogDescription>
          </DialogHeader>
          <p className="text-sm">The dialog should follow the pointer without jumping.</p>
        </DialogContent>
      </Dialog>
    </main>
  );
}
