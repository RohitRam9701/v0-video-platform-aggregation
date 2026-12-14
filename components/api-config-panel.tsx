"use client";

import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { SourceStatusList } from "@/components/source-status-list";

interface ApiConfigPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ApiConfigPanel({ open, onOpenChange }: ApiConfigPanelProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle>API sources</SheetTitle>
          <SheetDescription>
            Provider key status and access for the active profile. Manage keys per profile from the
            API sources tab.
          </SheetDescription>
        </SheetHeader>
        <div className="px-4 pb-6">
          <SourceStatusList />
        </div>
      </SheetContent>
    </Sheet>
  );
}
