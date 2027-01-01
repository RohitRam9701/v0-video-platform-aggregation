"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function PopupTestHarness() {
  const [open, setOpen] = useState(false);

  return (
    <main className="min-h-screen bg-background p-8 text-foreground">
      <button
        type="button"
        aria-label="Open drag test dialog"
        onClick={() => setOpen(true)}
        className="rounded-md border px-4 py-2"
      >
        Open drag test dialog
      </button>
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
