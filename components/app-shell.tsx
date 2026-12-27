"use client";

import { useCallback, useEffect, useState, type ComponentType } from "react";
import {
  BookOpen,
  Heart,
  LayoutGrid,
  PlaySquare,
  Tv,
  Upload,
  Users,
  type LucideProps,
} from "lucide-react";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { WorkspaceSidebar } from "@/components/omnvid/workspace-sidebar";
import { PlatformsTab } from "@/components/platforms-tab";
import { TopBar } from "@/components/top-bar";
import { CategoryBrowseView } from "@/components/omnvid/category-browse";
import { LibraryPanel } from "@/components/omnvid/library-panel";
import { LikedView } from "@/components/omnvid/library-views";
import { ProfileManagerDialog } from "@/components/omnvid/profile-manager-dialog";
import { MyVideosPanel } from "@/components/omnvid/my-videos-panel";
import { CommunityVideosPanel } from "@/components/omnvid/community-videos-panel";
import { MasterPlayerPanel } from "@/components/omnvid/master-player-panel";
import { UploadVideoDialog } from "@/components/omnvid/upload-video-dialog";
import { DiscoveryAgentPanel } from "@/components/discovery-agent-panel";
import { AdultModePanel } from "@/components/omnvid/adult-mode-panel";
import {
  UnrestrictedPlatformsTab,
  AdultUnlockScreen,
  AdultWorkspaceTab,
} from "@/components/omnvid/adult-shell-views";
import { platformById, type Platform } from "@/lib/platforms";
import { type SelectablePlatform } from "@/lib/country-platforms";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import { UrlWebView } from "@/components/platform-web-view";
import { getAdultStatus, type AdultStatus } from "@/lib/adult-mode";
import type { AtlasVisionModel } from "@/lib/atlas-models";

interface AiVideoSearchState {
  query: string;
  model: AtlasVisionModel;
  imageData?: string;
  imageContext?: string;
  requestKey: number;
}

interface TabDef {
  value: string;
  label: string;
  icon: ComponentType<LucideProps>;
}

const ADULT_TABS: TabDef[] = [
  { value: "browse", label: "Browse", icon: LayoutGrid },
  { value: "liked", label: "Liked videos", icon: Heart },
  { value: "watch-later", label: "Library", icon: BookOpen },
  { value: "my-videos", label: "My Videos", icon: Upload },
  { value: "community-videos", label: "Community Videos", icon: Users },
  { value: "master-player", label: "Master Player", icon: PlaySquare },
  { value: "platforms", label: "Platforms", icon: Tv },
];

/** Manage-item tab values that are valid in every mode (incl. Adult). */
const MANAGE_TAB_VALUES = [
  "manage:profiles",
  "manage:library",
  "manage:adult",
] as const;

/** True if a tab value is valid in Unrestricted Mode (nav + manage). */
function isValidAdultTab(value: string): boolean {
  return ADULT_TABS.some((t) => t.value === value) || (MANAGE_TAB_VALUES as readonly string[]).includes(value);
}

/**
 * Manage-section panels rendered in the main frame (not as popup dialogs).
 * Each sidebar "Manage" item switches the main-frame tab to one of these.
 */
function ManageTabs() {
  return (
    <>
      <TabsContent value="manage:profiles" className="flex-1 overflow-auto">
        <ProfileManagerDialog />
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
  } = useOmnvid();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("browse");
  const [browsePlatform, setBrowsePlatform] = useState<Platform | null>(null);
  const [searchMode, setSearchMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [atlasPrefillQuery, setAtlasPrefillQuery] = useState("");
  const [atlasHandoff, setAtlasHandoff] = useState<{ requestKey: number; query: string; model?: AtlasVisionModel; imageData?: string; imageContext?: string; imageFileName?: string } | null>(null);
  const [atlasResearchOpen, setAtlasResearchOpen] = useState(false);
  const [aiSearch, setAiSearch] = useState<AiVideoSearchState | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);

  // Track the separate Unrestricted Mode state for this profile.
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

  // Atlas remains an independent retrieval pipeline, but its UI and results live inside Browse.
  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<{ requestKey?: number; query?: string; model?: AtlasVisionModel; imageData?: string; imageContext?: string; imageFileName?: string }>).detail;
      const nextQuery = detail?.query?.trim() ?? "";
      const handoff = {
        requestKey: detail?.requestKey ?? Date.now(),
        query: nextQuery,
        model: detail?.model,
        imageData: detail?.imageData,
        imageContext: detail?.imageContext,
        imageFileName: detail?.imageFileName,
      };
      setAtlasHandoff(handoff);
      setAtlasPrefillQuery(nextQuery);
      setSearchQuery(nextQuery);
      setAiSearch(null);
      setSearchMode(true);
      setAtlasResearchOpen(true);
      setActiveTab("browse");
    };
    window.addEventListener("omnvid:open-atlas-research", handler);
    return () => window.removeEventListener("omnvid:open-atlas-research", handler);
  }, []);

  // Browse video search and AI-assisted video research share the visible results,
  // while the selected model's explanation remains a separate in-page column.
  useEffect(() => {
    const browseHandler = (event: Event) => {
      const detail = (event as CustomEvent<{ query?: string }>).detail;
      setAiSearch(null);
      setAtlasResearchOpen(false);
      setSearchQuery(detail?.query ?? "");
      setSearchMode(true);
      setActiveTab("browse");
    };
    const aiHandler = (event: Event) => {
      const detail = (event as CustomEvent<AiVideoSearchState>).detail;
      if (!detail?.model || !detail.query?.trim()) return;
      setAiSearch(detail);
      setAtlasResearchOpen(false);
      setSearchQuery(detail.query);
      setSearchMode(true);
      setActiveTab("browse");
    };
    const clearHandler = () => {
      setSearchQuery("");
      setSearchMode(false);
      setAiSearch(null);
      setAtlasResearchOpen(false);
    };
    window.addEventListener("omnvid:open-search", browseHandler);
    window.addEventListener("omnvid:open-ai-video-search", aiHandler);
    window.addEventListener("omnvid:clear-search", clearHandler);
    return () => {
      window.removeEventListener("omnvid:open-search", browseHandler);
      window.removeEventListener("omnvid:open-ai-video-search", aiHandler);
      window.removeEventListener("omnvid:clear-search", clearHandler);
    };
  }, []);

  // The wordmark is a Home action: restore the default Browse feed and
  // clear search state in both the main view and the top-bar input.
  const handleGoHome = useCallback(() => {
    setActiveTab("browse");
    setBrowsePlatform(null);
    setSearchMode(false);
    setSearchQuery("");
    setAiSearch(null);
    setAtlasResearchOpen(false);
    closeMainframe();
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("omnvid:clear-search"));
    }
  }, [closeMainframe]);

  useEffect(() => {
    const handler = () => handleGoHome();
    window.addEventListener("omnvid:go-home", handler);
    return () => window.removeEventListener("omnvid:go-home", handler);
  }, [handleGoHome]);

  // Selecting a tab leaves search mode.
  const handleTabSelect = useCallback((value: string) => {
    setSearchMode(false);
    setAiSearch(null);
    setAtlasResearchOpen(false);
    setActiveTab(value);
  }, []);

  // Clear the active search: resets the query (mainframe returns to the feed)
  // and tells the top-bar search input to clear too.
  const handleClearSearch = useCallback(() => {
    setSearchQuery("");
    setSearchMode(false);
    setAiSearch(null);
    setAtlasResearchOpen(false);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("omnvid:clear-search"));
    }
  }, []);

  // "Clips" opens the Browse tab's Short-videos > My-clips view.
  const handleOpenClips = useCallback(() => {
    setSearchMode(false);
    setActiveTab("browse");
    window.dispatchEvent(new Event("omnvid:open-clips"));
  }, []);

  // In Unrestricted Mode (unlocked), reset to browse only when the active tab value
  // is not valid in adult mode. Manage-item values are valid in every mode,
  // so they are kept (not forced back to Browse).
  useEffect(() => {
    if (adultActive && adultUnlocked) {
      if (!isValidAdultTab(activeTab)) {
        setActiveTab("browse");
      }
    }
  }, [adultActive, adultUnlocked, activeTab]);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-background">
      <TopBar
          onToggleSidebar={() => setSidebarOpen(open => !open)}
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
        />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Navigation opens beneath the fixed, full-width top bar. */}
        <WorkspaceSidebar
          isOpen={sidebarOpen}
          activeTab={activeTab}
          onSelectTab={handleTabSelect}
          adult={adultActive && adultUnlocked}
          onBrowsePlatform={handleSelectPlatform}
          onOpenClips={handleOpenClips}
        />

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden"> 
        {/* Unrestricted Mode enabled but locked: show the PIN unlock screen. */}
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
        {/* Search results stay inside Browse in both modes, matching the same mainframe layout. */}
        <Tabs
            value={adultActive && adultUnlocked && !isValidAdultTab(activeTab) ? "browse" : activeTab}
            onValueChange={handleTabSelect}
            className="flex min-h-0 flex-1 flex-col overflow-hidden"
          >
            {adultActive && adultUnlocked ? (
              <>
                {/* Unrestricted Mode: same framework, Unrestricted sources + expanded subject categories.
                    The library tabs (History/Playlists/Library/Liked) use the
                    mode-scoped library so adult data stays separate from normal. */}
                <TabsContent value="browse" className="flex-1 overflow-auto">
                  <div hidden={atlasResearchOpen}><AdultWorkspaceTab searchQuery={searchMode ? searchQuery : ""} aiSearch={aiSearch} onClearSearch={handleClearSearch} onOpenAi={() => window.dispatchEvent(new CustomEvent("omnvid:open-atlas-research", { detail: { query: searchQuery } }))} /></div>
                  <DiscoveryAgentPanel embedded active={atlasResearchOpen} unrestricted country={country} setCountry={setCountry} initialQuery={atlasPrefillQuery} initialRequest={atlasHandoff} />
                </TabsContent>
                <TabsContent value="liked" className="flex-1 overflow-hidden">
                  <LikedView />
                </TabsContent>
                <TabsContent value="watch-later" className="flex-1 overflow-hidden">
                  <LibraryPanel />
                </TabsContent>
                <TabsContent value="my-videos" className="h-full min-h-0 flex-1 overflow-hidden">
                  <MyVideosPanel />
                </TabsContent>
                <TabsContent value="community-videos" className="h-full min-h-0 flex-1 overflow-hidden">
                  <CommunityVideosPanel />
                </TabsContent>
                <TabsContent value="master-player" className="h-full min-h-0 flex-1 overflow-hidden">
                  <MasterPlayerPanel />
                </TabsContent>
                <TabsContent value="platforms" className="flex-1 overflow-hidden">
                  <UnrestrictedPlatformsTab country={country} setCountry={setCountry} platform={browsePlatform} onSelectPlatform={handleSelectPlatform} />
                </TabsContent>
                
                <ManageTabs />
              </>
            ) : (
              <>
                <TabsContent value="browse" className="flex-1 overflow-auto">
                  <div hidden={atlasResearchOpen}>
                    <CategoryBrowseView
                      onOpenAi={() => window.dispatchEvent(new CustomEvent("omnvid:open-atlas-research", { detail: { query: searchQuery } }))}
                      onOpenPlatform={handleOpenPlatform}
                      globalPopular={globalPopular}
                      setGlobalPopular={setGlobalPopular}
                      searchQuery={searchQuery}
                      aiSearch={aiSearch}
                      onClearSearch={handleClearSearch}
                    />
                  </div>
                  <DiscoveryAgentPanel embedded active={atlasResearchOpen} country={country} setCountry={setCountry} initialQuery={atlasPrefillQuery} />
                </TabsContent>
                <TabsContent value="liked" className="flex-1 overflow-hidden">
                  <LikedView />
                </TabsContent>
                <TabsContent value="watch-later" className="flex-1 overflow-hidden">
                  <LibraryPanel />
                </TabsContent>
                <TabsContent value="my-videos" className="h-full min-h-0 flex-1 overflow-hidden">
                  <MyVideosPanel />
                </TabsContent>
                <TabsContent value="community-videos" className="h-full min-h-0 flex-1 overflow-hidden">
                  <CommunityVideosPanel />
                </TabsContent>
                <TabsContent value="master-player" className="h-full min-h-0 flex-1 overflow-hidden">
                  <MasterPlayerPanel />
                </TabsContent>
                <TabsContent value="platforms" className="flex-1 overflow-hidden">
                  <PlatformsTab
                    country={country}
                    setCountry={setCountry}
                    platform={browsePlatform}
                    onSelectPlatform={handleSelectPlatform}
                  />
                </TabsContent>
                
                <TabsContent value="adult" className="flex-1 overflow-auto">
                  <AdultModePanel />
                </TabsContent>
                <ManageTabs />
              </>
            )}
          </Tabs>
        </>
        )}
      </div>
      </div>

      <UploadVideoDialog open={uploadOpen} onOpenChange={setUploadOpen} community={false} />
    </div>
  );
}
