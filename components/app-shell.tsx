"use client";

import { useCallback, useEffect, useMemo, useState, type ComponentType } from "react";
import {
  LayoutGrid,
  Satellite,
  ShieldCheck,
  Tv,
  Upload,
  type LucideProps,
} from "lucide-react";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { WorkspaceSidebar } from "@/components/omnvid/workspace-sidebar";
import { PlatformsTab } from "@/components/platforms-tab";
import { TopBar } from "@/components/top-bar";
import { CategoryBrowseView } from "@/components/omnvid/category-browse";
import { LibraryPanel } from "@/components/omnvid/library-panel";
import { SectionsDialog } from "@/components/omnvid/sections-dialog";
import { AiCustomizeDialog } from "@/components/omnvid/ai-customize-dialog";
import { AdultModeDialog } from "@/components/omnvid/adult-mode-dialog";
import { ProfileManagerDialog } from "@/components/omnvid/profile-manager-dialog";
import { ProfileApiKeysDialog } from "@/components/omnvid/profile-api-keys-dialog";
import { SearchView } from "@/components/omnvid/search-view";
import { MyVideosPanel } from "@/components/omnvid/my-videos-panel";
import { UploadVideoDialog } from "@/components/omnvid/upload-video-dialog";
import { DiscoveryAgentPanel } from "@/components/discovery-agent-panel";
import { AdultModePanel } from "@/components/omnvid/adult-mode-panel";
import { ChannelNameDialog } from "@/components/omnvid/channel-name-dialog";
import {
  AdultPlatformsTab,
  AdultUnlockScreen,
  AdultWorkspaceTab,
} from "@/components/omnvid/adult-shell-views";
import { HistoryView, PlaylistsView, WatchLaterView, LikedView } from "@/components/omnvid/library-views";
import { getCountry } from "@/lib/countries";
import { platformById, type Platform } from "@/lib/platforms";
import { type SelectablePlatform } from "@/lib/country-platforms";
import { useOmnvid } from "@/hooks/use-omnvid-state";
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
  { value: "browse", label: "Browse", icon: LayoutGrid },
  { value: "history", label: "History", icon: LayoutGrid },
  { value: "playlists", label: "Playlists", icon: LayoutGrid },
  { value: "watch-later", label: "Watch later", icon: LayoutGrid },
  { value: "liked", label: "Liked", icon: LayoutGrid },
  { value: "my-videos", label: "My Videos", icon: Upload },
  { value: "platforms", label: "Platforms", icon: Tv },
  { value: "discover", label: "Discover", icon: Satellite },
];

const ADULT_TABS: TabDef[] = [
  { value: "browse", label: "Browse", icon: LayoutGrid },
  { value: "my-videos", label: "My Videos", icon: Upload },
  { value: "platforms", label: "Platforms", icon: Tv },
  { value: "discover", label: "Discover", icon: Satellite },
];

export function AppShell() {
  const {
    activeProfile,
    country,
    setCountry,
    globalPopular,
    setGlobalPopular,
  } = useOmnvid();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeTab, setActiveTab] = useState("browse");
  const [browsePlatform, setBrowsePlatform] = useState<Platform | null>(null);
  const [searchMode, setSearchMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [sectionsOpen, setSectionsOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [adultOpen, setAdultOpen] = useState(false);
  const [profileManagerOpen, setProfileManagerOpen] = useState(false);
  const [apiKeysOpen, setApiKeysOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [channelNameOpen, setChannelNameOpen] = useState(false);

  // Track the separate Adult Mode state for this profile.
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

  const adultActive = adultStatus.enabled;
  const adultUnlocked = adultStatus.unlocked;

  // Selecting a platform opens it inside the Platforms tab.
  const handleSelectPlatform = useCallback((platform: Platform | null) => {
    setBrowsePlatform(platform);
    setSearchMode(false);
    setActiveTab("platforms");
  }, []);

  const handleOpenPlatform = useCallback((platform: SelectablePlatform) => {
    const full = platformById(platform.id);
    if (full) {
      setBrowsePlatform(full);
      setSearchMode(false);
      setActiveTab("platforms");
      return;
    }
    if (typeof window !== "undefined") {
      window.open(platform.url, "_blank", "noopener,noreferrer");
    }
  }, []);

  // ProfileSwitcher triggers this event to open family management.
  useEffect(() => {
    const handler = () => setProfileManagerOpen(true);
    window.addEventListener("omnvid:open-profile-manager", handler);
    return () => window.removeEventListener("omnvid:open-profile-manager", handler);
  }, []);

  // The expanded search bar in the top bar dispatches this event with a query.
  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent).detail as { query?: string } | undefined;
      setSearchQuery(detail?.query ?? "");
      setSearchMode(true);
    };
    window.addEventListener("omnvid:open-search", handler);
    return () => window.removeEventListener("omnvid:open-search", handler);
  }, []);

  // Selecting a tab leaves search mode.
  const handleTabSelect = useCallback((value: string) => {
    setSearchMode(false);
    setActiveTab(value);
  }, []);

  // The separate Adult Mode tab (management/setup) is only available to
  // eligible (non-child) profiles when Adult Mode is NOT active.
  const tabs = useMemo(() => {
    const list = [...TABS];
    if (!activeProfile.isChild) {
      list.push({ value: "adult", label: "Adult", icon: ShieldCheck });
    }
    return list;
  }, [activeProfile.isChild]);

  // In Adult Mode (unlocked), use the adult tab set and reset to browse.
  useEffect(() => {
    if (adultActive && adultUnlocked) {
      if (!ADULT_TABS.some((t) => t.value === activeTab)) {
        setActiveTab("browse");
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
      {/* Left navigation rail — always visible, holds all navigation. */}
      <WorkspaceSidebar
        isOpen={sidebarOpen}
        activeTab={activeTab}
        onSelectTab={handleTabSelect}
        adult={adultActive && adultUnlocked}
        selectedCountry={country}
        onSelectCountry={setCountry}
        onBrowsePlatform={handleSelectPlatform}
        onOpenProfileManager={() => setProfileManagerOpen(true)}
        onOpenLibrary={() => setLibraryOpen(true)}
        onOpenSections={() => setSectionsOpen(true)}
        onOpenAi={() => setAiOpen(true)}
        onOpenApiKeys={() => setApiKeysOpen(true)}
        onOpenAdult={() => setAdultOpen(true)}
        onOpenChannelName={() => setChannelNameOpen(true)}
      />

      <div className="flex flex-1 flex-col overflow-hidden">
        <TopBar
          onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
          onOpenSearch={() => {
            setSearchQuery("");
            setSearchMode(true);
          }}
          sidebarOpen={sidebarOpen}
          onOpenUpload={() => setUploadOpen(true)}
          adult={adultActive && adultUnlocked}
        />

        {/* Adult Mode enabled but locked: show the PIN unlock screen. */}
        {adultActive && !adultUnlocked ? (
          <div className="flex flex-1 flex-col overflow-hidden">
            <AdultUnlockScreen />
          </div>
        ) : (
        <>
        {/* Search view (in-page) OR the section tabs */}
        {searchMode ? (
          <div className="flex flex-1 flex-col overflow-hidden">
            <SearchView
              initialQuery={searchQuery}
              onQueryChange={setSearchQuery}
              adult={adultActive && adultUnlocked}
            />
          </div>
        ) : (
          <Tabs
            value={adultActive && adultUnlocked && !ADULT_TABS.some((t) => t.value === activeTab) ? "browse" : activeTab}
            onValueChange={handleTabSelect}
            className="flex flex-1 flex-col overflow-hidden"
          >
            {adultActive && adultUnlocked ? (
              <>
                {/* Adult Mode: same framework, adult sources + adult categories */}
                <TabsContent value="browse" className="flex-1 overflow-auto">
                  <AdultWorkspaceTab />
                </TabsContent>
                <TabsContent value="my-videos" className="flex-1 overflow-hidden">
                  <MyVideosPanel />
                </TabsContent>
                <TabsContent value="platforms" className="flex-1 overflow-hidden">
                  <AdultPlatformsTab />
                </TabsContent>
                <TabsContent value="discover" className="flex-1 overflow-hidden">
                  <DiscoveryAgentPanel country={country} setCountry={setCountry} />
                </TabsContent>
              </>
            ) : (
              <>
                <TabsContent value="browse" className="flex-1 overflow-auto">
                  <CategoryBrowseView
                    onOpenAi={() => setAiOpen(true)}
                    onOpenPlatform={handleOpenPlatform}
                    globalPopular={globalPopular}
                    setGlobalPopular={setGlobalPopular}
                  />
                </TabsContent>
                <TabsContent value="history" className="flex-1 overflow-hidden">
                  <HistoryView />
                </TabsContent>
                <TabsContent value="playlists" className="flex-1 overflow-hidden">
                  <PlaylistsView />
                </TabsContent>
                <TabsContent value="watch-later" className="flex-1 overflow-hidden">
                  <WatchLaterView />
                </TabsContent>
                <TabsContent value="liked" className="flex-1 overflow-hidden">
                  <LikedView />
                </TabsContent>
                <TabsContent value="my-videos" className="flex-1 overflow-hidden">
                  <MyVideosPanel />
                </TabsContent>
                <TabsContent value="platforms" className="flex-1 overflow-hidden">
                  <PlatformsTab
                    country={country}
                    setCountry={setCountry}
                    platform={browsePlatform}
                    onSelectPlatform={handleSelectPlatform}
                  />
                </TabsContent>
                <TabsContent value="discover" className="flex-1 overflow-hidden">
                  <DiscoveryAgentPanel country={country} setCountry={setCountry} />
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

      <LibraryPanel open={libraryOpen} onOpenChange={setLibraryOpen} />
      <SectionsDialog open={sectionsOpen} onOpenChange={setSectionsOpen} />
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
      <ChannelNameDialog open={channelNameOpen} onOpenChange={setChannelNameOpen} />
    </div>
  );
}
