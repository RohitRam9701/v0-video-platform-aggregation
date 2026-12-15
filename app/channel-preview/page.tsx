import { TooltipProvider } from "@/components/ui/tooltip";
import { OmnvidProvider } from "@/hooks/use-omnvid-state";
import { ChannelPreviewPage } from "@/components/omnvid/channel-preview-page";

export default function ChannelPreviewRoute() {
  return (
    <TooltipProvider delayDuration={200}>
      <OmnvidProvider>
        <ChannelPreviewPage />
      </OmnvidProvider>
    </TooltipProvider>
  );
}
