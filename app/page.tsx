import { TooltipProvider } from "@/components/ui/tooltip";
import { AppShell } from "@/components/app-shell";
import { OmnvidProvider } from "@/hooks/use-omnvid-state";

export default function Home() {
  return (
    <TooltipProvider delayDuration={200}>
      <OmnvidProvider>
        <AppShell />
      </OmnvidProvider>
    </TooltipProvider>
  );
}
