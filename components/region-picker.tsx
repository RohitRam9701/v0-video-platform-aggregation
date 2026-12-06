"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { REGIONS } from "@/lib/providers/regions";
import { useRegion } from "@/components/region-provider";
import { Globe } from "lucide-react";

export function RegionPicker() {
  const { selected, setSelected, effective } = useRegion();
  return (
    <Select value={selected} onValueChange={setSelected}>
      <SelectTrigger size="sm" className="h-9 w-auto gap-2 bg-background/50" aria-label="Choose country for your feed">
        <Globe className="size-3.5 text-muted-foreground" />
        <SelectValue>
          {selected === "auto"
            ? `${effective?.flag ?? "🌐"} ${effective?.name ?? "Auto"}`
            : `${REGIONS.find((r) => r.code === selected)?.flag ?? ""} ${REGIONS.find((r) => r.code === selected)?.name ?? selected}`}
        </SelectValue>
      </SelectTrigger>
      <SelectContent align="end" className="max-h-80">
        <SelectItem value="auto">🌐 Auto-detect (my location)</SelectItem>
        {REGIONS.map((r) => (
          <SelectItem key={r.code} value={r.code}>
            {r.flag} {r.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
