"use client";

import { useEffect, useMemo, useState } from "react";
import { Radio } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getAllPlatforms, getPlatformType } from "@/lib/platforms";

export function GoLiveButton({ mode = "normal" }: { mode?: string }) {
  const [open, setOpen] = useState(false);
  const [destination, setDestination] = useState(mode === "adult" ? "spectrum" : "prism");
  const [error, setError] = useState("");
  const platforms = useMemo(
    () => getAllPlatforms().filter((platform) => platform.id !== "prism" && platform.id !== "spectrum" && getPlatformType(platform) === "creator" && platform.category.includes("live")),
    [],
  );
  const inAppDestination = destination === "prism" || destination === "spectrum";

  useEffect(() => {
    setDestination(mode === "adult" ? "spectrum" : "prism");
  }, [mode]);

  const openPlatform = () => {
    const platform = platforms.find((item) => item.id === destination);
    if (!platform) {
      setError("Choose a valid streaming platform.");
      return;
    }

    try {
      const url = new URL(platform.url);
      if (url.protocol !== "https:" && url.protocol !== "http:") {
        throw new Error("Unsupported platform URL.");
      }
      window.open(url.toString(), "_blank", "noopener,noreferrer");
      setError("");
      setOpen(false);
    } catch {
      setError("Could not open this platform. Check its configured website address.");
    }
  };

  return (
    <>
      <Button
        type="button"
        variant="outline"
        className="h-9 gap-2 border-border/80 bg-background/50 hover:bg-accent"
        onClick={() => setOpen(true)}
        aria-label="Go live"
      >
        <Radio className="size-3.5 text-primary" />
        <span className="hidden text-sm font-medium sm:inline">Go live</span>
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Go live</DialogTitle>
            <DialogDescription>
              Choose an in-app destination or a creator platform that supports live streaming. OTT services and TV broadcasters are not live destinations.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <label htmlFor="live-destination" className="text-sm font-medium">
              Streaming destination
            </label>
            <select
              id="live-destination"
              value={destination}
              onChange={(event) => {
                setDestination(event.target.value);
                setError("");
              }}
              className="h-9 rounded-md border border-border bg-background px-3 text-sm text-foreground"
            >
              <option value="prism">Prism · in-app (normal mode)</option>
              <option value="spectrum">Spectrum · in-app (Unrestricted Mode)</option>
              <optgroup label="Creator platforms with live streaming">
                {platforms.map((platform) => (
                  <option key={platform.id} value={platform.id}>
                    {platform.name}
                  </option>
                ))}
              </optgroup>
            </select>
            {inAppDestination ? (
              <p className="rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
                In-app live broadcasting is not configured yet. Prism and Spectrum currently
                store uploads locally; secure live streaming needs authenticated accounts and
                LiveKit server credentials.
              </p>
            ) : (
              <p className="rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
                OmniVid will open the selected platform in a new tab. Streaming and account
                setup are handled by that platform.
              </p>
            )}
            {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
            <div className="flex justify-end">
              {inAppDestination ? (
                <Button type="button" disabled title="LiveKit server setup and account authentication are required">
                  In-app streaming unavailable
                </Button>
              ) : (
                <Button type="button" onClick={openPlatform}>
                  Open platform
                </Button>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
