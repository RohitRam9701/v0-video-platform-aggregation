"use client";

import { useCallback, useState } from "react";
import { Database, Flame, LayoutGrid, Radio, Tv } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PlatformSidebar } from "@/components/platform-sidebar";
import { MainFeed } from "@/components/main-feed";
import { ShortsSection } from "@/components/shorts-section";
import { PlatformBrowser } from "@/components/platform-browser";
import { LiveSection } from "@/components/live-section";
import { SourcesPanel } from "@/components/sources-panel";
import { UnifiedSearch } from "@/components/unified-search";
import { ApiConfigPanel } from "@/components/api-config-panel";
import { CountrySelect } from "@/components/country-select";
import { TopBar } from "@/components/top-bar";
import { DEFAULT_COUNTRY } from "@/lib/countries";
import type { Platform } from "@/lib/platforms";

const TAB_TRIGGER_CLASS =
  "flex items-center gap-2 data-[state=active]:bg-primary/10 data-[state=active]:text-primary";

export function AppShell() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeTab, setActiveTab] = useState("feed");
  const [country, setCountry] = useState<string>(DEFAULT_COUNTRY);
  const [browsePlatform, setBrowsePlatform] = useState<Platform | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [apiConfigOpen, setApiConfigOpen] = useState(false);

  const handleSelectPlatform = useCallback((platform: Platform | null) => {
    setBrowsePlatform(platform);
    setActiveTab("browse");
  }, []);

  const handleOpenInNewTab = useCallback((url: string) => {
    window.open(url, "_blank", "noopener,noreferrer");
  }, []);

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <PlatformSidebar
        isOpen={sidebarOpen}
        onToggle={() => setSidebarOpen(!sidebarOpen)}
        onBrowsePlatform={handleSelectPlatform}
        onOpenInNewTab={handleOpenInNewTab}
        activePlatformId={browsePlatform?.id}
      />

      <div className="flex flex-1 flex-col overflow-hidden">
        <TopBar
          onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
          onOpenSearch={() => setSearchOpen(true)}
          onOpenApiConfig={() => setApiConfigOpen(true)}
          sidebarOpen={sidebarOpen}
        />

        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex items-center gap-3 border-b border-border bg-card/50 px-4">
            <TabsList className="h-11 bg-transparent">
              <TabsTrigger value="feed" className={TAB_TRIGGER_CLASS}>
                <LayoutGrid className="size-4" />
                <span className="hidden sm:inline">Feed</span>
              </TabsTrigger>
              <TabsTrigger value="shorts" className={TAB_TRIGGER_CLASS}>
                <Flame className="size-4" />
                <span className="hidden sm:inline">Shorts</span>
              </TabsTrigger>
              <TabsTrigger value="live" className={TAB_TRIGGER_CLASS}>
                <Radio className="size-4" />
                <span className="hidden sm:inline">Live</span>
              </TabsTrigger>
              <TabsTrigger value="browse" className={TAB_TRIGGER_CLASS}>
                <Tv className="size-4" />
                <span className="hidden sm:inline">Platforms</span>
              </TabsTrigger>
              <TabsTrigger value="sources" className={TAB_TRIGGER_CLASS}>
                <Database className="size-4" />
                <span className="hidden sm:inline">Sources</span>
              </TabsTrigger>
            </TabsList>

            <div className="ml-auto flex items-center gap-3">
              {browsePlatform && activeTab === "browse" && (
                <span className="flex items-center gap-2 text-sm font-medium text-foreground">
                  <span className="size-2 rounded-full" style={{ backgroundColor: browsePlatform.color }} aria-hidden="true" />
                  {browsePlatform.name}
                </span>
              )}
              <CountrySelect value={country} onValueChange={setCountry} />
            </div>
          </div>

          <TabsContent value="feed" className="flex-1 overflow-auto">
            <MainFeed country={country} />
          </TabsContent>
          <TabsContent value="shorts" className="flex-1 overflow-hidden">
            <ShortsSection country={country} />
          </TabsContent>
          <TabsContent value="live" className="flex-1 overflow-auto">
            <LiveSection country={country} />
          </TabsContent>
          <TabsContent value="browse" className="flex-1 overflow-hidden">
            <PlatformBrowser platform={browsePlatform} onSelectPlatform={handleSelectPlatform} country={country} />
          </TabsContent>
          <TabsContent value="sources" className="flex-1 overflow-auto">
            <SourcesPanel />
          </TabsContent>
        </Tabs>
      </div>

      <UnifiedSearch open={searchOpen} onOpenChange={setSearchOpen} country={country} />
      <ApiConfigPanel open={apiConfigOpen} onOpenChange={setApiConfigOpen} />
    </div>
  );
}
