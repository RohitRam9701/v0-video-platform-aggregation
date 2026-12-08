"use client";

import { useCallback, useEffect, useMemo, useState, type ComponentType } from "react";
import {
  Database,
  Flame,
  Globe,
  LayoutGrid,
  Radio,
  ShieldCheck,
  Satellite,
  Tv,
  Upload,
  type LucideProps,
} from "lucide-react";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { WorkspaceSidebar } from "@/components/omnvid/workspace-sidebar";
import { MainFeed } from "@/components/main-feed";
import { ShortsSection } from "@/components/shorts-section";
import { PlatformBrowser } from "@/components/platform-browser";
import { LiveSection } from "@/components/live-section";
import { SourcesPanel } from "@/components/sources-panel";
import { ApiConfigPanel } from "@/components/api-config-panel";
import { TopBar } from "@/components/top-bar";
import { WorkspaceDashboard } from "@/components/omnvid/workspace-dashboard";
import { LibraryPanel } from "@/components/omnvid/library-panel";
import { WorkspaceSettingsDialog } from "@/components/omnvid/workspace-settings-dialog";
import { AiCustomizeDialog } from "@/components/omnvid/ai-customize-dialog";
import { AdultModeDialog } from "@/components/omnvid/adult-mode-dialog";
import { ProfileManagerDialog } from "@/components/omnvid/profile-manager-dialog";
import { ProfileApiKeysDialog } from "@/components/omnvid/profile-api-keys-dialog";
import { SearchView } from "@/components/omnvid/search-view";
import { MyVideosPanel } from "@/components/omnvid/my-videos-panel";
import { UploadVideoDialog } from "@/components/omnvid/upload-video-dialog";
import { DiscoveryAgentPanel } from "@/components/discovery-agent-panel";
import { AdultModePanel } from "@/components/omnvid/adult-mode-panel";
import {
  AdultFeedTab,
  AdultPlatformsTab,
  AdultUnlockScreen,
  AdultWorkspaceTab,
} from "@/components/omnvid/adult-shell-views";
import { DEFAULT_COUNTRY, getCountry } from "@/lib/countries";
import type { Platform } from "@/lib/platforms";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import { cn } from "@/lib/utils";
import {
  disableAdultMode,
  getAdultStatus,
  lockAdultMode,
  type AdultStatus,
} from "@/lib/adult-mode";

interface TabDef {
  value: string;
  label: string;
  icon: ComponentType<LucideProps>;
}

const TABS: TabDef[] = [
  { value: "workspace", label: "Workspace", icon: LayoutGrid },
  { value: "feed", label: "Feed", icon: Flame },
  { value: "shorts", label: "Shorts", icon: Flame },
  { value: "live", label: "Live", icon: Radio },
  { value: "browse", label: "Platforms", icon: Tv },
  { value: "sources", label: "API sources", icon: Database },
  { value: "discover", label: "Discover", icon: Satellite },
  { value: "my-videos", label: "My Videos", icon: Upload },
];

const TAB_BUTTON_CLASS =
  "flex items-center gap-2 rounded-md px-3 h-9 text-sm font-medium transition-colors text-muted-foreground hover:text-foreground";

function TabBar({
  activeTab,
  tabs,
  onSelect,
}: {
  activeTab: string;
  tabs: TabDef[];
  onSelect: (value: string) => void;
}) {
  return (
    <div className="flex items-center gap-1" role="tablist" aria-label="Main sections">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const active = activeTab === tab.value;
        return (
          <Button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={active}
            variant="ghost"
            size="sm"
            className={cn(TAB_BUTTON_CLASS, active && "bg-primary/10 text-primary")}
            onClick={() => onSelect(tab.value)}
          >
            <Icon className="size-4" aria-hidden="true" />
            <span className="hidden sm:inline">{tab.label}</span>
          </Button>
        );
      })}
    </div>
  );
}

export function AppShell() {
  const { activeProfile } = useOmnvid();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeTab, setActiveTab] = useState("workspace");
  const [country, setCountry] = useState<string>(DEFAULT_COUNTRY);
  const [browsePlatform, setBrowsePlatform] = useState<Platform | null>(null);
  const [searchMode, setSearchMode] = useState(false);
  const [apiConfigOpen, setApiConfigOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [workspaceSettingsOpen, setWorkspaceSettingsOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [adultOpen, setAdultOpen] = useState(false);
  const [profileManagerOpen, setProfileManagerOpen] = useState(false);
  const [apiKeysOpen, setApiKeysOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);

  // Track the separate Adult Mode state for this profile. When it is enabled AND
  // unlocked, the whole app switches to a dedicated Adult Mode view (normal
  // feeds/search/platforms are hidden) so it works as a true separate mode.
  const [adultStatus, setAdultStatus] = useState<AdultStatus>(() =>
    getAdultStatus(activeProfile.id),
  );

  const refreshAdult = useCallback(() => {
    setAdultStatus(getAdultStatus(activeProfile.id));
  }, [activeProfile.id]);

  useEffect(() => {
    refreshAdult();
  }, [refreshAdult]);

  useEffect(() => {
    const handler = () => refreshAdult();
    window.addEventListener("omnvid:adult-status-change", handler);
    return () => window.removeEventListener("omnvid:adult-status-change", handler);
  }, [refreshAdult]);

  // Adult Mode is "active" when enabled. When unlocked, the app shows the
  // NORMAL shell framework (sidebar + top bar + tabs + feeds + search +
  // player) but serving ADULT content, so it looks and works like the rest of
  // OmniVid — only the content sources and category taggings differ. When
  // locked, the same shell shows a PIN unlock screen in the content area.
  // Locking or disabling returns to the normal app.
  const adultActive = adultStatus.enabled;
  const adultUnlocked = adultStatus.unlocked;

  const handleSelectPlatform = useCallback((platform: Platform | null) => {
    setBrowsePlatform(platform);
    setSearchMode(false);
    setActiveTab("browse");
  }, []);

  // ProfileSwitcher triggers this event to open family management.
  useEffect(() => {
    const handler = () => setProfileManagerOpen(true);
    window.addEventListener("omnvid:open-profile-manager", handler);
    return () => window.removeEventListener("omnvid:open-profile-manager", handler);
  }, []);

  // Selecting a tab leaves search mode.
  const handleTabSelect = useCallback((value: string) => {
    setSearchMode(false);
    setActiveTab(value);
  }, []);

  // Tabs shown when Adult Mode is unlocked — the familiar framework, but
  // serving adult content (workspace / feed / platforms / my videos).
  const ADULT_TABS: TabDef[] = [
    { value: "workspace", label: "Workspace", icon: LayoutGrid },
    { value: "feed", label: "Feed", icon: Flame },
    { value: "browse", label: "Platforms", icon: Tv },
    { value: "discover", label: "Discover", icon: Satellite },
    { value: "my-videos", label: "My Videos", icon: Upload },
  ];

  // The separate Adult Mode tab (management/setup) is only available to
  // eligible (non-child) profiles when Adult Mode is NOT active.
  const tabs = useMemo(() => {
    const list = [...TABS];
    if (!activeProfile.isChild) {
      list.push({ value: "adult", label: "Adult", icon: ShieldCheck });
    }
    return list;
  }, [activeProfile.isChild]);

  // In Adult Mode (unlocked), use the adult tab set and reset to the workspace tab.
  useEffect(() => {
    if (adultActive && adultUnlocked) {
      if (!ADULT_TABS.some((t) => t.value === activeTab)) {
        setActiveTab("workspace");
      }
    }
  }, [adultActive, adultUnlocked, activeTab]);

  const handleLockAdult = () => {
    lockAdultMode(activeProfile.id);
    refreshAdult();
  };
  const handleTurnOffAdult = () => {
    if (
      !window.confirm(
        "Turn off Adult Mode? Your date of birth and PIN are kept, so you can re-enable with your PIN anytime.",
      )
    )
      return;
    disableAdultMode(activeProfile.id);
    refreshAdult();
  };

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Sidebar — the same framework is shown in every mode, including
          Adult Mode, so the app looks and works consistently. */}
      <WorkspaceSidebar
        isOpen={sidebarOpen}
        selectedCountry={country}
        onSelectCountry={setCountry}
        onBrowsePlatform={handleSelectPlatform}
      />

      <div className="flex flex-1 flex-col overflow-hidden">
        <TopBar
          onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
          onOpenSearch={() => setSearchMode(true)}
          onOpenApiConfig={() => setApiConfigOpen(true)}
          sidebarOpen={sidebarOpen}
          onOpenLibrary={() => setLibraryOpen(true)}
          onOpenWorkspaceSettings={() => setWorkspaceSettingsOpen(true)}
          onOpenAi={() => setAiOpen(true)}
          onOpenAdult={() => setAdultOpen(true)}
          onOpenProfileManager={() => setProfileManagerOpen(true)}
          onOpenApiKeys={() => setApiKeysOpen(true)}
          onOpenUpload={() => setUploadOpen(true)}
          adult={adultActive && adultUnlocked}
          onLockAdult={handleLockAdult}
          onTurnOffAdult={handleTurnOffAdult}
        />

        {/* Adult Mode enabled but locked: show the PIN unlock screen inside the
            normal shell framework (sidebar + top bar still visible). */}
        {adultActive && !adultUnlocked ? (
          <div className="flex flex-1 flex-col overflow-hidden">
            <AdultUnlockScreen />
          </div>
        ) : (
        <>
        {/* Tab bar (always visible so users can leave search) */}
        <div className="flex items-center gap-3 border-b border-border bg-card/50 px-4">
          <TabBar
            activeTab={searchMode ? "search" : activeTab}
            tabs={adultActive && adultUnlocked ? ADULT_TABS : tabs}
            onSelect={handleTabSelect}
          />

          <div className="ml-auto flex items-center gap-3">
            {!(adultActive && adultUnlocked) && browsePlatform && !searchMode && activeTab === "browse" && (
              <span className="flex items-center gap-2 text-sm font-medium text-foreground">
                <span
                  className="size-2 rounded-full"
                  style={{ backgroundColor: browsePlatform.color }}
                  aria-hidden="true"
                />
                {browsePlatform.name}
              </span>
            )}
            {!(adultActive && adultUnlocked) && (
              <span
                className="flex items-center gap-2 text-sm text-muted-foreground"
                aria-label={`Showing ${getCountry(country).name}`}
              >
                <Globe className="size-3.5" aria-hidden="true" />
                {getCountry(country).name}
              </span>
            )}
          </div>
        </div>

        {/* Main content: search view (in-page) OR the section tabs */}
        {searchMode ? (
          <div className="flex flex-1 flex-col overflow-hidden">
            <SearchView adult={adultActive && adultUnlocked} />
          </div>
        ) : (
          <Tabs
            value={adultActive && adultUnlocked && !ADULT_TABS.some((t) => t.value === activeTab) ? "workspace" : activeTab}
            onValueChange={setActiveTab}
            className="flex flex-1 flex-col overflow-hidden"
          >
            {adultActive && adultUnlocked ? (
              <>
                {/* Adult Mode: same framework, adult sources + adult categories */}
                <TabsContent value="workspace" className="flex-1 overflow-auto">
                  <AdultWorkspaceTab />
                </TabsContent>
                <TabsContent value="feed" className="flex-1 overflow-auto">
                  <AdultFeedTab />
                </TabsContent>
                <TabsContent value="browse" className="flex-1 overflow-hidden">
                  <AdultPlatformsTab />
                </TabsContent>
                <TabsContent value="discover" className="flex-1 overflow-hidden">
                  <DiscoveryAgentPanel country={country} setCountry={setCountry} />
                </TabsContent>
                <TabsContent value="my-videos" className="flex-1 overflow-hidden">
                  <MyVideosPanel />
                </TabsContent>
              </>
            ) : (
              <>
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
                <TabsContent value="discover" className="flex-1 overflow-hidden">
                  <DiscoveryAgentPanel country={country} setCountry={setCountry} />
                </TabsContent>
                <TabsContent value="my-videos" className="flex-1 overflow-hidden">
                  <MyVideosPanel />
                </TabsContent>
                <TabsContent value="adult" className="flex-1 overflow-auto">
                  <AdultModePanel />
                </TabsContent>
              </>
            )}
          </Tabs>
        )}
        </>
        )}
      </div>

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
      <UploadVideoDialog open={uploadOpen} onOpenChange={setUploadOpen} />
    </div>
  );
}
