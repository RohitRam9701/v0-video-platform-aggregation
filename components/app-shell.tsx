"use client";

import { useState, useCallback } from "react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { PlatformSidebar } from "@/components/platform-sidebar";
import { MainFeed } from "@/components/main-feed";
import { ShortsSection } from "@/components/shorts-section";
import { PlatformBrowser } from "@/components/platform-browser";
import { OriginalPlatform } from "@/components/original-platform";
import { LiveSection } from "@/components/live-section";
import { UnifiedSearch } from "@/components/unified-search";
import { ApiConfigPanel } from "@/components/api-config-panel";
import { MySpace } from "@/components/my-space";
import { AdultMode } from "@/components/adult-mode";
import { useProfile } from "@/components/profile-provider";
import { ProfileGate } from "@/components/profile-gate";
import { TopBar } from "@/components/top-bar";
import type { Platform } from "@/lib/platforms";
import {
  Flame,
  Tv,
  Sparkles,
  LayoutGrid,
  Radio,
  FolderHeart,
  ShieldAlert,
} from "lucide-react";

export function AppShell() {
  const { me } = useProfile();
  const showAdult = me?.mode === "account" && me.activeProfile?.kind === "adult";
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeTab, setActiveTab] = useState("feed");
  const [browsePlatform, setBrowsePlatform] = useState<Platform | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [apiConfigOpen, setApiConfigOpen] = useState(false);

  const handleBrowsePlatform = useCallback((platform: Platform | null) => {
    setBrowsePlatform(platform);
    setActiveTab("browse");
  }, []);

  const handleOpenInNewTab = useCallback((url: string) => {
    window.open(url, "_blank", "noopener,noreferrer");
  }, []);

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Sidebar */}
      <PlatformSidebar
        isOpen={sidebarOpen}
        onToggle={() => setSidebarOpen(!sidebarOpen)}
        onBrowsePlatform={handleBrowsePlatform}
        onOpenInNewTab={handleOpenInNewTab}
        activePlatformId={browsePlatform?.id}
      />

      {/* Main content */}
      <div className="flex flex-1 flex-col overflow-hidden">
        <TopBar
          onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
          onOpenSearch={() => setSearchOpen(true)}
          onOpenApiConfig={() => setApiConfigOpen(true)}
          sidebarOpen={sidebarOpen}
        />

        <Tabs
          value={activeTab}
          onValueChange={setActiveTab}
          className="flex flex-1 flex-col overflow-hidden"
        >
          <div className="flex items-center border-b border-border bg-card/50 px-4">
            <TabsList className="h-11 bg-transparent">
              <TabsTrigger
                value="feed"
                className="flex items-center gap-2 data-[state=active]:bg-primary/10 data-[state=active]:text-primary"
              >
                <LayoutGrid className="size-4" />
                <span className="hidden sm:inline">Feed</span>
              </TabsTrigger>
              <TabsTrigger
                value="shorts"
                className="flex items-center gap-2 data-[state=active]:bg-primary/10 data-[state=active]:text-primary"
              >
                <Flame className="size-4" />
                <span className="hidden sm:inline">Shorts</span>
              </TabsTrigger>
              <TabsTrigger
                value="live"
                className="flex items-center gap-2 data-[state=active]:bg-primary/10 data-[state=active]:text-primary"
              >
                <Radio className="size-4" />
                <span className="hidden sm:inline">Live</span>
              </TabsTrigger>
              <TabsTrigger
                value="myspace"
                className="flex items-center gap-2 data-[state=active]:bg-primary/10 data-[state=active]:text-primary"
              >
                <FolderHeart className="size-4" />
                <span className="hidden sm:inline">My Space</span>
              </TabsTrigger>
              {showAdult && (
                <TabsTrigger
                  value="adult"
                  className="flex items-center gap-2 data-[state=active]:bg-primary/10 data-[state=active]:text-primary"
                >
                  <ShieldAlert className="size-4" />
                  <span className="hidden sm:inline">Adult</span>
                </TabsTrigger>
              )}
              <TabsTrigger
                value="browse"
                className="flex items-center gap-2 data-[state=active]:bg-primary/10 data-[state=active]:text-primary"
              >
                <Tv className="size-4" />
                <span className="hidden sm:inline">Browse</span>
              </TabsTrigger>
              <TabsTrigger
                value="omnivid"
                className="flex items-center gap-2 data-[state=active]:bg-primary/10 data-[state=active]:text-primary"
              >
                <Sparkles className="size-4" />
                <span className="hidden sm:inline">OmniVid</span>
              </TabsTrigger>
            </TabsList>

            {browsePlatform && activeTab === "browse" && (
              <div className="ml-auto flex items-center gap-2">
                <div
                  className="size-2 rounded-full"
                  style={{ backgroundColor: browsePlatform.color }}
                />
                <span className="text-sm font-medium text-foreground">
                  {browsePlatform.name}
                </span>
                <button
                  onClick={() => handleOpenInNewTab(browsePlatform.url)}
                  className="ml-2 text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
                >
                  Open in new tab
                </button>
              </div>
            )}
          </div>

          <TabsContent value="feed" className="flex-1 overflow-auto">
            <MainFeed onOpenApiConfig={() => setApiConfigOpen(true)} />
          </TabsContent>
          <TabsContent value="shorts" className="flex-1 overflow-hidden">
            <ShortsSection onOpenApiConfig={() => setApiConfigOpen(true)} />
          </TabsContent>
          <TabsContent value="live" className="flex-1 overflow-hidden">
            <LiveSection onOpenApiConfig={() => setApiConfigOpen(true)} />
          </TabsContent>
          <TabsContent value="myspace" className="flex-1 overflow-auto">
            <MySpace />
          </TabsContent>
          {showAdult && (
            <TabsContent value="adult" className="flex-1 overflow-auto">
              <AdultMode />
            </TabsContent>
          )}
          <TabsContent value="browse" className="flex-1 overflow-hidden">
            <PlatformBrowser
              platform={browsePlatform}
              onSelectPlatform={handleBrowsePlatform}
              onOpenApiConfig={() => setApiConfigOpen(true)}
            />
          </TabsContent>
          <TabsContent value="omnivid" className="flex-1 overflow-auto">
            <OriginalPlatform />
          </TabsContent>
        </Tabs>
      </div>

      <ProfileGate />

      {/* Search overlay */}
      <UnifiedSearch open={searchOpen} onOpenChange={setSearchOpen} />

      {/* API Config panel */}
      <ApiConfigPanel open={apiConfigOpen} onOpenChange={setApiConfigOpen} />
    </div>
  );
}
