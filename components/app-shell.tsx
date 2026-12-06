"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Database,
  Flame,
  Globe,
  LayoutGrid,
  Radio,
  Tv,
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { WorkspaceSidebar } from "@/components/omnvid/workspace-sidebar";
import { MainFeed } from "@/components/main-feed";
import { ShortsSection } from "@/components/shorts-section";
import { PlatformBrowser } from "@/components/platform-browser";
import { LiveSection } from "@/components/live-section";
import { SourcesPanel } from "@/components/sources-panel";
import { UnifiedSearch } from "@/components/unified-search";
import { ApiConfigPanel } from "@/components/api-config-panel";
import { TopBar } from "@/components/top-bar";
import { WorkspaceDashboard } from "@/components/omnvid/workspace-dashboard";
import { LibraryPanel } from "@/components/omnvid/library-panel";
import { WorkspaceSettingsDialog } from "@/components/omnvid/workspace-settings-dialog";
import { AiCustomizeDialog } from "@/components/omnvid/ai-customize-dialog";
import { AdultModeDialog } from "@/components/omnvid/adult-mode-dialog";
import { ProfileManagerDialog } from "@/components/omnvid/profile-manager-dialog";
import { ProfileApiKeysDialog } from "@/components/omnvid/profile-api-keys-dialog";
import { DEFAULT_COUNTRY, getCountry } from "@/lib/countries";
import type { Platform } from "@/lib/platforms";
import { useOmnvid } from "@/hooks/use-omnvid-state";

const TAB_TRIGGER_CLASS =
  "flex items-center gap-2 data-[state=active]:bg-primary/10 data-[state=active]:text-primary";

export function AppShell() {
  const { activeProfile } = useOmnvid();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeTab, setActiveTab] = useState("workspace");
  const [country, setCountry] = useState<string>(DEFAULT_COUNTRY);
  const [browsePlatform, setBrowsePlatform] = useState<Platform | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [apiConfigOpen, setApiConfigOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [workspaceSettingsOpen, setWorkspaceSettingsOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [adultOpen, setAdultOpen] = useState(false);
  const [profileManagerOpen, setProfileManagerOpen] = useState(false);
  const [apiKeysOpen, setApiKeysOpen] = useState(false);

  const handleSelectPlatform = useCallback((platform: Platform | null) => {
    setBrowsePlatform(platform);
    setActiveTab("browse");
  }, []);

  // ProfileSwitcher triggers this event to open family management.
  useEffect(() => {
    const handler = () => setProfileManagerOpen(true);
    window.addEventListener("omnvid:open-profile-manager", handler);
    return () => window.removeEventListener("omnvid:open-profile-manager", handler);
  }, []);

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <WorkspaceSidebar
        isOpen={sidebarOpen}
        selectedCountry={country}
        onSelectCountry={setCountry}
        onBrowsePlatform={handleSelectPlatform}
        onOpenLibrary={() => setLibraryOpen(true)}
      />

      <div className="flex flex-1 flex-col overflow-hidden">
        <TopBar
          onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
          onOpenSearch={() => setSearchOpen(true)}
          onOpenApiConfig={() => setApiConfigOpen(true)}
          sidebarOpen={sidebarOpen}
          onOpenLibrary={() => setLibraryOpen(true)}
          onOpenWorkspaceSettings={() => setWorkspaceSettingsOpen(true)}
          onOpenAi={() => setAiOpen(true)}
          onOpenAdult={() => setAdultOpen(true)}
          onOpenProfileManager={() => setProfileManagerOpen(true)}
          onOpenApiKeys={() => setApiKeysOpen(true)}
        />

        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex items-center gap-3 border-b border-border bg-card/50 px-4">
            <TabsList className="h-11 bg-transparent">
              <TabsTrigger value="workspace" className={TAB_TRIGGER_CLASS}>
                <LayoutGrid className="size-4" />
                <span className="hidden sm:inline">Workspace</span>
              </TabsTrigger>
              <TabsTrigger value="feed" className={TAB_TRIGGER_CLASS}>
                <Flame className="size-4" />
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
                  <span
                    className="size-2 rounded-full"
                    style={{ backgroundColor: browsePlatform.color }}
                    aria-hidden="true"
                  />
                  {browsePlatform.name}
                </span>
              )}
              <span
                className="flex items-center gap-2 text-sm text-muted-foreground"
                aria-label={`Showing ${getCountry(country).name}`}
              >
                <Globe className="size-3.5" aria-hidden="true" />
                {getCountry(country).name}
              </span>
            </div>
          </div>

          <TabsContent value="workspace" className="flex-1 overflow-auto">
            <WorkspaceDashboard onOpenAi={() => setAiOpen(true)} />
          </TabsContent>
          <TabsContent value="feed" className="flex-1 overflow-auto">
            <MainFeed country={country} onBrowsePlatform={handleSelectPlatform} />
          </TabsContent>
          <TabsContent value="shorts" className="flex-1 overflow-hidden">
            <ShortsSection country={country} />
          </TabsContent>
          <TabsContent value="live" className="flex-1 overflow-auto">
            <LiveSection country={country} />
          </TabsContent>
          <TabsContent value="browse" className="flex-1 overflow-hidden">
            <PlatformBrowser
              platform={browsePlatform}
              onSelectPlatform={handleSelectPlatform}
              country={country}
            />
          </TabsContent>
          <TabsContent value="sources" className="flex-1 overflow-auto">
            <SourcesPanel />
          </TabsContent>
        </Tabs>
      </div>

      <UnifiedSearch open={searchOpen} onOpenChange={setSearchOpen} country={country} />
      <ApiConfigPanel open={apiConfigOpen} onOpenChange={setApiConfigOpen} />
      <LibraryPanel open={libraryOpen} onOpenChange={setLibraryOpen} />
      <WorkspaceSettingsDialog
        open={workspaceSettingsOpen}
        onOpenChange={setWorkspaceSettingsOpen}
      />
      <AiCustomizeDialog open={aiOpen} onOpenChange={setAiOpen} />
      <AdultModeDialog open={adultOpen} onOpenChange={setAdultOpen} />
      <ProfileManagerDialog
        open={profileManagerOpen}
        onOpenChange={setProfileManagerOpen}
      />
      <ProfileApiKeysDialog
        profile={activeProfile}
        open={apiKeysOpen}
        onOpenChange={setApiKeysOpen}
        onChange={() => {}}
      />
    </div>
  );
}
