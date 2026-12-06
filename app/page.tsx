import { TooltipProvider } from "@/components/ui/tooltip";
import { AppShell } from "@/components/app-shell";
import { RegionProvider } from "@/components/region-provider";
import { PlayerProvider } from "@/components/player-provider";

export default function Home() {
  return (
    <RegionProvider>
      <PlayerProvider>
        <TooltipProvider delayDuration={200}>
          <AppShell />
        </TooltipProvider>
      </PlayerProvider>
    </RegionProvider>
  );
}
