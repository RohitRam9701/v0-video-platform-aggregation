"use client";

import { useRef, useState } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";

/** Shared emoji choices for display pictures. */
export const AVATAR_OPTIONS = [
  "👤",
  "👑",
  "🐱",
  "🐶",
  "🦊",
  "🐼",
  "🦁",
  "🐸",
  "🐵",
  "🐰",
  "🦉",
  "🐧",
] as const;

/** Read an image File as a downscaled JPEG data URL (keeps localStorage small). */
export function readImageAsDataUrl(file: File, maxEdge = 224): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxEdge / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.onerror = () => reject(new Error("Could not read that image."));
      img.src = reader.result as string;
    };
    reader.onerror = () => reject(new Error("Could not read that file."));
    reader.readAsDataURL(file);
  });
}

/** Renders a picture value: an <img> when it is an image data URL, otherwise the
 *  emoji text. */
export function AvatarVisual({
  value,
  className,
  emojiClassName,
}: {
  value: string;
  className?: string;
  emojiClassName?: string;
}) {
  if (value?.startsWith("data:") || value?.startsWith("http")) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={value} alt="" className={cn("size-full object-cover", className)} />
    );
  }
  return <span className={emojiClassName}>{value || "👤"}</span>;
}

/** Compact picture picker used in both the profile manager and the channel
 *  manager. Supports uploading an image (data URL), choosing an emoji, and
 *  removing the current image. */
export function AvatarPicker({
  value,
  onChange,
  compact = false,
}: {
  value: string;
  onChange: (value: string) => void;
  compact?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const isImage = value?.startsWith("data:") || value?.startsWith("http");

  const handleFile = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try {
      onChange(await readImageAsDataUrl(file));
    } catch {
      // keep current value on failure
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2.5">
        <div
          className={cn(
            "flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/15 text-lg",
            compact ? "size-9" : "size-12",
          )}
        >
          <AvatarVisual value={value} className="size-full" />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <input
            type="file"
            accept="image/*"
            ref={inputRef}
            className="hidden"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-xs font-medium text-foreground transition hover:bg-accent disabled:opacity-60"
          >
            <ImagePlus className="size-3.5" />
            Upload picture
          </button>
          {isImage && (
            <button
              type="button"
              onClick={() => onChange("👤")}
              className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-xs font-medium text-foreground transition hover:bg-accent"
            >
              <Trash2 className="size-3.5" />
              Remove
            </button>
          )}
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {AVATAR_OPTIONS.map((emoji) => (
          <button
            key={emoji}
            type="button"
            onClick={() => onChange(emoji)}
            className={cn(
              "size-8 rounded-md border text-sm leading-none transition",
              value === emoji
                ? "border-primary bg-primary/15"
                : "border-border hover:bg-accent",
            )}
          >
            {emoji}
          </button>
        ))}
      </div>
    </div>
  );
}
