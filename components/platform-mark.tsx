import type { ScopePlatform } from "@/lib/country-platforms";
import { readableColor, type Platform } from "@/lib/platforms";
import { cn } from "@/lib/utils";

/** API platforms open in the in-app browser; everything else opens on its own site. */
export function openScopePlatform(entry: ScopePlatform, onBrowse: (platform: Platform) => void) {
  if (entry.platform && entry.access === "api") {
    onBrowse(entry.platform);
    return;
  }
  window.open(entry.url, "_blank", "noopener,noreferrer");
}

function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join("")
    .toUpperCase();
}

export function PlatformMark({ entry }: { entry: ScopePlatform }) {
  const color = entry.platform?.color;

  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-md text-[10px] font-bold",
        !color && "bg-muted text-muted-foreground",
      )}
      style={color ? { backgroundColor: `${color}20`, color: readableColor(color) } : undefined}
    >
      {entry.platform?.icon ?? initialsOf(entry.name)}
    </span>
  );
}
