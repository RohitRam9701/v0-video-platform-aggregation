"use client";

import { useCallback, useEffect, useState, type ComponentType } from "react";
import {
  Clock,
  Heart,
  ListVideo,
  LayoutGrid,
  Satellite,
  Save,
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
import { ProfileManagerDialog } from "@/components/omnvid/profile-manager-dialog";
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
import { platformById, type Platform } from "@/lib/platforms";
import { type SelectablePlatform } from "@/lib/country-platforms";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import { UrlWebView } from "@/components/platform-web-view";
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

const ADULT_TABS: TabDef[] = [
  { value: "browse", label: "Browse", icon: LayoutGrid },
  { value: "history", label: "History", icon: Clock },
  { value: "playlists", label: "Playlists", icon: ListVideo },
  { value: "watch-later", label: "Watch later", icon: Save },
  { value: "liked", label: "Liked videos", icon: Heart },
  { value: "my-videos", label: "My Videos", icon: Upload },
  { value: "platforms", label: "Platforms", icon: Tv },
  { value: "discover", label: "Discover", icon: Satellite },
];

/** Manage-item tab values that are valid in every mode (incl. Adult). */
const MANAGE_TAB_VALUES = [
  "manage:profiles",
  "manage:library",
  "manage:sections",
  "manage:ai",
  "manage:adult",
] as const;

/** True if a tab value is valid in Adult Mode (nav + manage). */
function isValidAdultTab(value: string): boolean {
  return ADULT_TABS.some((t) => t.value === value) || (MANAGE_TAB_VALUES as readonly string[]).includes(value);
}

/**
 * Manage-section panels rendered in the main frame (not as popup dialogs).
 * Each sidebar "Manage" item switches the main-frame tab to one of these.
 */
function ManageTabs({ profile }: { profile: ReturnType<typeof useOmnvid>["activeProfile"] }) {
  return (
    <>
      <TabsContent value="manage:profiles" className="flex-1 overflow-auto">
        <ProfileManagerDialog />
      </TabsContent>
      <TabsContent value="manage:library" className="flex-1 overflow-auto">
        <LibraryPanel />
      </TabsContent>
      <TabsContent value="manage:sections" className="flex-1 overflow-auto">
        <SectionsDialog />
      </TabsContent>
      <TabsContent value="manage:ai" className="flex-1 overflow-auto">
        <AiCustomizeDialog />
      </TabsContent>
      <TabsContent value="manage:adult" className="flex-1 overflow-auto">
        <AdultModePanel />
      </TabsContent>
    </>
  );
}

export function AppShell() {
  const {
    activeProfile,
    country,
    setCountry,
    language,
    setLanguage,
    globalPopular,
    setGlobalPopular,
    mainframeUrl,
    mainframeTitle,
    closeMainframe,
    setActiveCategory,
  } = useOmnvid();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeTab, setActiveTab] = useState("browse");
  const [browsePlatform, setBrowsePlatform] = useState<Platform | null>(null);
  const [searchMode, setSearchMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [channelsOpen, setChannelsOpen] = useState(false);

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

  // ProfileSwitcher triggers this event to open family management in the main frame.
  useEffect(() => {
    const handler = () => {
      setSearchMode(false);
      setActiveTab("manage:profiles");
    };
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

  // Clear the active search: resets the query (mainframe returns to the feed)
  // and tells the top-bar search input to clear too.
  const handleClearSearch = useCallback(() => {
    setSearchQuery("");
    setSearchMode(false);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("omnvid:clear-search"));
    }
  }, []);

  // Reset the entire app to default: clears search, category, mainframe,
  // and switches back to the Browse tab — same as opening the site fresh.
  const handleResetApp = useCallback(() => {
    setSearchQuery("");
    setSearchMode(false);
    setBrowsePlatform(null);
    setActiveTab("browse");
    setActiveCategory("all");
    closeMainframe();
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("omnvid:clear-search"));
      window.dispatchEvent(new Event("omnvid:reset-category"));
    }
  }, [closeMainframe, setActiveCategory]);

  // "Clips" opens the Browse tab's Short-videos > My-clips view.
  const handleOpenClips = useCallback(() => {
    setSearchMode(false);
    setActiveTab("browse");
    window.dispatchEvent(new Event("omnvid:open-clips"));
  }, []);

  // In Adult Mode (unlocked), reset to browse only when the active tab value
  // is not valid in adult mode. Manage-item values are valid in every mode,
  // so they are kept (not forced back to Browse).
  useEffect(() => {
    if (adultActive && adultUnlocked) {
      if (!isValidAdultTab(activeTab)) {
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
      {/* Left navigation rail — holds all navigation. Collapses to zero width
       * when hidden, letting the mainframe expand to fill the full width. */}
      <WorkspaceSidebar
        isOpen={sidebarOpen}
        activeTab={activeTab}
        onSelectTab={handleTabSelect}
        adult={adultActive && adultUnlocked}
        onBrowsePlatform={handleSelectPlatform}
        onOpenClips={handleOpenClips}
        onOpenChannelName={() => setChannelsOpen(true)}
      />

      <div className={`flex min-w-0 flex-1 flex-col overflow-hidden transition-[max-width] duration-200 ${sidebarOpen ? "max-w-none" : "max-w-[100vw]"}`}>
        <TopBar
          onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
          onOpenSearch={() => {
            setSearchQuery("");
            setSearchMode(true);
          }}
          sidebarOpen={sidebarOpen}
          onOpenUpload={() => setUploadOpen(true)}
          adult={adultActive && adultUnlocked}
          country={country}
          onCountryChange={setCountry}
          globalPopular={globalPopular}
          onGlobalPopularChange={setGlobalPopular}
          language={language}
          onLanguageChange={setLanguage}
          onResetApp={handleResetApp}
        />

        {/* Adult Mode enabled but locked: show the PIN unlock screen. */}
        {adultActive && !adultUnlocked ? (
          <div className="flex flex-1 flex-col overflow-hidden">
            <AdultUnlockScreen />
          </div>
        ) : mainframeUrl ? (
          <div className="flex flex-1 flex-col overflow-hidden">
            <UrlWebView
              url={mainframeUrl}
              title={mainframeTitle ?? "Video"}
              onBack={closeMainframe}
            />
          </div>
        ) : (
        <>
        {/* Search: in Adult Mode this opens a dedicated search page; in normal
            mode search results render inline in the Browse mainframe (no new
            page) via the searchQuery passed to CategoryBrowseView. */}
        {adultActive && adultUnlocked && searchMode ? (
          <div className="flex flex-1 flex-col overflow-hidden">
            <SearchView
              initialQuery={searchQuery}
              onQueryChange={setSearchQuery}
              adult={true}
            />
          </div>
        ) : (
          <Tabs
            value={adultActive && adultUnlocked && !isValidAdultTab(activeTab) ? "browse" : activeTab}
            onValueChange={handleTabSelect}
            className="flex flex-1 flex-col overflow-hidden"
          >
            {adultActive && adultUnlocked ? (
              <>
                {/* Adult Mode: same framework, adult sources + adult categories.
                    The library tabs (History/Playlists/Watch later/Liked) use the
                    mode-scoped library so adult data stays separate from normal. */}
                <TabsContent value="browse" className="flex-1 overflow-auto">
                  <AdultWorkspaceTab />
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
                  <AdultPlatformsTab />
                </TabsContent>
                <TabsContent value="discover" className="flex-1 overflow-hidden">
                  <DiscoveryAgentPanel country={country} setCountry={setCountry} />
                </TabsContent>
                <ManageTabs profile={activeProfile} />
              </>
            ) : (
              <>
                <TabsContent value="browse" className="flex-1 overflow-auto">
                  <CategoryBrowseView
                    onOpenAi={() => {
                      setSearchMode(false);
                      setActiveTab("manage:ai");
                    }}
                    onOpenPlatform={handleOpenPlatform}
                    globalPopular={globalPopular}
                    setGlobalPopular={setGlobalPopular}
                    searchQuery={searchQuery}
                    onClearSearch={handleClearSearch}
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
                <ManageTabs profile={activeProfile} />
              </>
            )}
          </Tabs>
        )}
        </>
        )}
      </div>

      <UploadVideoDialog open={uploadOpen} onOpenChange={setUploadOpen} />
      <ChannelNameDialog open={channelsOpen} onOpenChange={setChannelsOpen} />
    </div>
  );
}
