import { TooltipProvider } from "@/components/ui/tooltip";
import { AppShell } from "@/components/app-shell";
import { RegionProvider } from "@/components/region-provider";
import { ProfileProvider } from "@/components/profile-provider";
import { PlayerProvider } from "@/components/player-provider";

export default function Home() {
  return (
    <RegionProvider>
      <ProfileProvider>
      <PlayerProvider>
        <TooltipProvider delayDuration={200}>
          <AppShell />
        </TooltipProvider>
      </PlayerProvider>
    </ProfileProvider>
    </RegionProvider>
  );
}
