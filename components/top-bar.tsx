"use client";

/**
 * Top bar — holds the brand, an expanded search bar, upload and Go Live
 * actions, and three quick controls: Appearance (light/dark theme), Display
 * language, and Location (country). The left sidebar carries the rest of the navigation.
 */

import { useEffect, useRef, useState } from "react";
import { useTheme } from "next-themes";
import {
  Check,
  ChevronDown,
  X,
  Globe,
  Languages,
  MapPin,
  Loader2,
  Mic,
  Monitor,
  Search,
  Sun,
  Moon,
  Upload,
  Sparkles,
  History,
  ListX,
  Trash2,
  KeyRound,
  BookOpen,
  SlidersHorizontal,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { COUNTRIES, GLOBAL_CODE } from "@/lib/countries";
import { useTranslation } from "@/lib/i18n";
import { OmnividMark } from "@/components/omnvid/omnivid-mark";
import { VirtualKeyboard } from "@/components/omnvid/virtual-keyboard";
import { GoLiveButton } from "@/components/omnvid/go-live-dialog";
import { SearchMediaCaptureActions } from "@/components/omnvid/search-media-capture-actions";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import { inferVisualSearchQuery, prepareSearchMediaAttachment, type SearchMediaAttachment } from "@/lib/search-media";
import { isSearchDocument, prepareSearchDocumentAttachment } from "@/lib/search-documents";
import { listAtlasVisionModels, type AtlasVisionModel } from "@/lib/atlas-models";
import { AiModelSettingsDialog } from "@/components/omnvid/ai-model-settings-dialog";
import { clearSearchHistory, listSearchHistory, recordSearchHistory, type SearchHistoryEntry } from "@/lib/search-history";

/** Minimal shape of the Web Speech API's SpeechRecognition (not in TS DOM lib). */
interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

interface SpeechRecognitionEvent {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}

/** Display-language options offered in the top bar. */
const DISPLAY_LANGUAGES = [
  { code: "en", label: "English" },
  { code: "hi", label: "Hindi" },
  { code: "ja", label: "日本語" },
  { code: "ko", label: "한국어" },
  { code: "pt", label: "Português" },
  { code: "fr", label: "Français" },
  { code: "de", label: "Deutsch" },
  { code: "es", label: "Español" },
];

interface TopBarProps {
  onToggleSidebar: () => void;
  onOpenSearch: () => void;
  sidebarOpen: boolean;
  onOpenUpload: () => void;
  /** When true, Unrestricted Mode is active — adjust the search label. */
  adult?: boolean;
  /** Current browse country + setter (Location control). */
  country: string;
  onCountryChange: (country: string) => void;
  /** Whether globally popular platforms are also included in the Browse feed.
   *  Merged into the Location dropdown (moved out of the Browse mainframe). */
  globalPopular: boolean;
  onGlobalPopularChange: (value: boolean) => void;
  /** Current display language + setter (Display language control). */
  language: string;
  onLanguageChange: (language: string) => void;
}

export function TopBar({
  onToggleSidebar,
  onOpenSearch,
  sidebarOpen,
  onOpenUpload,
  adult,
  country,
  onCountryChange,
  globalPopular,
  onGlobalPopularChange,
  language,
  onLanguageChange,
}: TopBarProps) {
  const [query, setQuery] = useState("");
  const [locationSearch, setLocationSearch] = useState("");
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const [mediaError, setMediaError] = useState("");
  const [visualAttachment, setVisualAttachment] = useState<SearchMediaAttachment | null>(null);
  const [textAttachment, setTextAttachment] = useState<{ fileName: string; text: string } | null>(null);
  const [preparingVisualSearch, setPreparingVisualSearch] = useState(false);
  const [preparingAttachment, setPreparingAttachment] = useState(false);
  const [searchMode, setSearchMode] = useState<"browse" | "ai">("browse");
  const [models, setModels] = useState<AtlasVisionModel[]>([]);
  const [selectedModelId, setSelectedModelId] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [history, setHistory] = useState<SearchHistoryEntry[]>([]);
  const { theme, setTheme } = useTheme();
  const { t } = useTranslation(language);
  const recognitionRef = useRef<unknown>(null);
  const aiRequestCounterRef = useRef(0);
  const searchInputRef = useRef<HTMLTextAreaElement>(null);
  const { activeProfile } = useOmnvid();
  const selectedModel = models.find(entry => entry.id === selectedModelId) ?? null;

  useEffect(() => {
    const saved = listAtlasVisionModels(activeProfile.id);
    setModels(saved);
    const savedSelection = localStorage.getItem("omnvid.atlas.selected-model.v1." + activeProfile.id) ?? "";
    setSelectedModelId(saved.some(entry => entry.id === savedSelection) ? savedSelection : "");
    setSearchMode("browse");
    setVisualAttachment(null);
    setTextAttachment(null);
    setHistory(listSearchHistory(activeProfile.id));
  }, [activeProfile.id]);

  useEffect(() => {
    const refresh = () => {
      const saved = listAtlasVisionModels(activeProfile.id);
      setModels(saved);
      if (selectedModelId && !saved.some(entry => entry.id === selectedModelId)) {
        setSelectedModelId("");
        setSearchMode("browse");
        setVisualAttachment(null);
        setTextAttachment(null);
      }
    };
    window.addEventListener("omnvid:ai-models-updated", refresh);
    return () => window.removeEventListener("omnvid:ai-models-updated", refresh);
  }, [activeProfile.id, selectedModelId]);

  useEffect(() => {
    const field = searchInputRef.current;
    if (!field) return;
    field.style.height = "auto";
    field.style.height = `${Math.min(field.scrollHeight, 96)}px`;
    field.style.overflowY = field.scrollHeight > 96 ? "auto" : "hidden";
  }, [query]);

  const dispatchSearch = (trimmedQuery: string) => {
    window.dispatchEvent(new CustomEvent("omnvid:open-search", { detail: { query: trimmedQuery } }));
  };

  const attachVisual = async (file: File) => {
    setMediaError("");
    setPreparingAttachment(true);
    try {
      if (isSearchDocument(file)) {
        const document = await prepareSearchDocumentAttachment(file);
        setTextAttachment({ fileName: document.fileName, text: document.context });
        setVisualAttachment(null);
        return;
      }
      setTextAttachment(null);
      setVisualAttachment(await prepareSearchMediaAttachment(file));
    } catch (cause) {
      setTextAttachment(null);
      setVisualAttachment(null);
      setMediaError(cause instanceof Error ? cause.message : "Could not prepare this attachment.");
    } finally {
      setPreparingAttachment(false);
    }
  };

  const submitSearch = async (searchTerm = query) => {
    const trimmedQuery = searchTerm.trim();
    if (searchMode === "ai") {
      if (!selectedModel) { setMediaError("Choose an AI model or add one through Manage API Keys."); return; }
      if (trimmedQuery.length < 2 && !visualAttachment && !textAttachment) return;
      const requestKey = ++aiRequestCounterRef.current;
      window.dispatchEvent(new CustomEvent("omnvid:open-atlas-research", {
        detail: {
          query: trimmedQuery,
          model: selectedModel,
          imageData: visualAttachment?.imageData,
          imageContext: [visualAttachment?.context, textAttachment?.text].filter(Boolean).join("\n\n"),
          imageFileName: textAttachment?.fileName ?? visualAttachment?.fileName,
          requestKey,
        },
      }));
      if (trimmedQuery.length >= 2) setHistory(recordSearchHistory(activeProfile.id, trimmedQuery, "ai", selectedModel.id));
      setVisualAttachment(null);
      setTextAttachment(null);
      setMediaError("");
      return;
    }
    if (visualAttachment) {
      const model = listAtlasVisionModels(activeProfile.id)[0];
      if (!model) {
        setMediaError("To search with an image or video, first add a vision-capable model in Atlas → Manage API Keys.");
        return;
      }
      setPreparingVisualSearch(true);
      setMediaError("");
      try {
        const visualQuery = await inferVisualSearchQuery(
          visualAttachment.imageData,
          trimmedQuery,
          visualAttachment.context,
          model,
        );
        setQuery(visualQuery);
        setVisualAttachment(null);
        dispatchSearch(visualQuery);
      } catch (cause) {
        setMediaError(cause instanceof Error ? cause.message : "Could not turn this visual attachment into a search query.");
      } finally {
        setPreparingVisualSearch(false);
      }
      return;
    }
    if (trimmedQuery.length >= 2) {
      dispatchSearch(trimmedQuery);
      setHistory(recordSearchHistory(activeProfile.id, trimmedQuery, "browse"));
    } else onOpenSearch();
  };

  const clearHistory = () => {
    clearSearchHistory(activeProfile.id);
    setHistory([]);
  };

  const clearSearch = () => {
    setQuery("");
    setVisualAttachment(null);
    setTextAttachment(null);
    setMediaError("");
    window.dispatchEvent(new CustomEvent("omnvid:clear-search"));
    searchInputRef.current?.focus();
  };

  // Clear the search input when the mainframe's "Clear search" is triggered,
  // so the top bar stays in sync with the inline search results.
  useEffect(() => {
    const handler = () => { setQuery(""); setVisualAttachment(null); setTextAttachment(null); setMediaError(""); };
    window.addEventListener("omnvid:clear-search", handler);
    return () => window.removeEventListener("omnvid:clear-search", handler);
  }, []);

  /**
   * Voice-to-text search. Uses the browser's built-in Web Speech API
   * (SpeechRecognition) — free, no external service or key required. Speak,
   * and the transcript is written into the search bar; the user then searches
   * normally (like YouTube's mic search).
   */
  const stopListening = () => {
    const recognition = recognitionRef.current as SpeechRecognitionInstance | null;
    setListening(false);
    if (recognition) recognition.stop();
  };

  const startListening = () => {
    setVoiceError("");
    // SpeechRecognition isn't in the TS DOM lib but exists in browsers.
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRecognition = win.SpeechRecognition ?? win.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoiceError("Voice search isn't supported in this browser.");
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.continuous = false;

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      const transcript =
        event.results[event.results.length - 1]?.[0]?.transcript ?? "";
      if (transcript.trim()) {
        setQuery(transcript.trim());
        // Submit the final transcript directly, without relying on a stale state value.
        submitSearch(transcript.trim());
      }
    };
    recognition.onerror = () => setVoiceError("Couldn't hear you — try again.");
    recognition.onend = () => setListening(false);

    recognitionRef.current = recognition;
    try {
      recognition.start();
      setListening(true);
    } catch {
      setListening(false);
    }
  };

  useEffect(() => {
    return () => {
      const recognition = recognitionRef.current as SpeechRecognitionInstance | null;
      if (recognition) recognition.stop();
    };
  }, []);

  const countryName =
    country === GLOBAL_CODE
      ? "Global"
      : COUNTRIES.find((c) => c.code === country)?.name ?? "Global";

  return (
    <header className="sticky top-0 z-50 flex h-14 min-h-14 max-h-14 w-full shrink-0 items-center justify-between gap-3 overflow-visible border-b border-border bg-card/85 px-3 py-2 backdrop-blur-xl md:px-5">
      <div className="flex shrink-0 items-center gap-1 -ml-1.5 md:-ml-3.5">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-expanded={sidebarOpen}
          aria-controls="omnivid-navigation-sidebar"
          aria-label={sidebarOpen ? "Collapse navigation rail" : "Expand navigation"}
          title={sidebarOpen ? "Collapse navigation" : "Expand navigation"}
          className="group flex size-11 shrink-0 items-center justify-center rounded-xl transition-colors hover:bg-accent/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <OmnividMark expanded={sidebarOpen} />
        </button>
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event("omnvid:go-home"))}
          aria-label="OmniVid home, return to Browse feed"
          title="OmniVid home"
          className="rounded-lg px-1.5 py-2 text-left transition-colors hover:bg-accent/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="whitespace-nowrap text-[19px] font-extrabold tracking-[-0.055em] text-foreground">
            Omni<span className="text-primary">Vid</span>
          </span>
        </button>
      </div>

      <div className="flex flex-1 items-center justify-end gap-2">
        {/* Expanded search bar with multiline input and direct visual capture. */}
        <div className="relative h-11 min-h-11 min-w-0 max-w-4xl flex-1">
          <div className="absolute inset-x-0 top-0 z-[60] flex flex-col">
          <div className="flex min-w-0 items-end gap-1.5 rounded-2xl border border-border/80 bg-background/70 p-1.5 shadow-sm focus-within:ring-2 focus-within:ring-ring">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" size="icon" variant="ghost" className="mb-0.5 size-8 shrink-0" aria-label="Choose search mode" title={searchMode === "ai" ? (selectedModel ? selectedModel.provider + " · " + selectedModel.model : "AI Models") : "Default Search"}>
                  {searchMode === "ai" ? <Sparkles className="size-4 text-primary" /> : <Search className="size-4" />}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" sideOffset={8} className="w-72">
                <DropdownMenuLabel>Search mode</DropdownMenuLabel>
                <DropdownMenuItem onSelect={() => { setSearchMode("browse"); setVisualAttachment(null); setTextAttachment(null); setMediaError(""); window.dispatchEvent(new Event("omnvid:clear-search")); }}>
                  <Search className="mr-2 size-4" />Search only {searchMode === "browse" && <Check className="ml-auto size-4" />}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuLabel>AI Models</DropdownMenuLabel>
                {models.length ? models.map(entry => <DropdownMenuItem key={entry.id} onSelect={() => { setSearchMode("ai"); setSelectedModelId(entry.id); localStorage.setItem("omnvid.atlas.selected-model.v1." + activeProfile.id, entry.id); window.dispatchEvent(new CustomEvent("omnvid:ai-model-selected", { detail: { modelId: entry.id, model: entry } })); setMediaError(""); }}>
                  <Sparkles className="mr-2 size-4" /><span className="min-w-0 flex-1 truncate">{entry.provider} · {entry.model}</span>{searchMode === "ai" && selectedModelId === entry.id && <Check className="ml-2 size-4" />}
                </DropdownMenuItem>) : <div className="px-2 py-2 text-xs text-muted-foreground">No AI models configured yet.</div>}
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => window.dispatchEvent(new Event("omnvid:open-atlas-instructions"))}><BookOpen className="mr-2 size-4" />Research instructions and constraints</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setSettingsOpen(true)}><KeyRound className="mr-2 size-4" />Manage API Keys</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => window.dispatchEvent(new Event("omnvid:open-atlas-provider-settings"))}><SlidersHorizontal className="mr-2 size-4" />Search provider settings</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <textarea
              ref={searchInputRef}
              rows={1}
              value={query}
              onChange={event => setQuery(event.target.value)}
              onKeyDown={event => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void submitSearch();
                }
              }}
              onFocus={() => {
                if (searchMode === "browse" && query.trim().length < 2 && !visualAttachment) onOpenSearch();
              }}
              placeholder={preparingVisualSearch ? "Preparing visual search…" : searchMode === "ai" ? (query.trim() || visualAttachment || textAttachment ? "Ask AI anything..." : "Attach an image, video or document to give Atlas more context.") : listening ? t("search.listening") : adult ? t("search.placeholderAdult") : t("search.placeholder")}
              aria-label="Search videos"
              className="max-h-24 min-h-8 min-w-0 flex-1 resize-none overflow-y-hidden bg-transparent px-1 py-1.5 text-sm leading-5 text-foreground outline-none placeholder:text-muted-foreground"
            />
            {query && (
              <Button type="button" variant="ghost" size="icon" className="mb-0.5 size-7 shrink-0 text-muted-foreground hover:text-foreground" onClick={() => { setQuery(""); searchInputRef.current?.focus(); }} aria-label="Clear search text" title="Clear search text">
                <X className="size-4" />
              </Button>
            )}
            {searchMode === "ai" && <SearchMediaCaptureActions onCapture={attachVisual} disabled={preparingVisualSearch || preparingAttachment} showFilePicker accept="image/*,video/*,.mp4,.webm,.mov,.m4v,.ogv,.ogg,.pdf,.docx,.xlsx,.xls,.pptx,.txt,.md,.csv,.json,.html,.xml,.yaml,.yml,.log,.ts,.tsx,.js,.jsx,.py,.rs,.java,.c,.cpp,.h,.sql,text/*" />}
            <VirtualKeyboard value={query} onChange={setQuery} inputRef={searchInputRef} onSubmit={() => void submitSearch()} triggerClassName="mb-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground" />
            <Button type="button" variant="ghost" size="icon" className={`size-8 shrink-0 ${listening ? "text-destructive animate-pulse" : "text-muted-foreground hover:text-foreground"}`} onClick={() => (listening ? stopListening() : startListening())} aria-label={listening ? "Stop voice search" : "Search with your voice"} title={listening ? "Listening…" : "Search with your voice"} aria-pressed={listening}>
              <Mic className="size-4" />
            </Button>
            <Button type="button" size="icon" className="size-8 shrink-0" disabled={preparingVisualSearch || preparingAttachment || (searchMode === "ai" && !selectedModel)} onClick={() => void submitSearch()} aria-label={preparingVisualSearch ? "Preparing visual search" : "Search"} title={preparingVisualSearch ? "Preparing visual search" : "Search"}>
              {preparingVisualSearch ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}
            </Button>
          </div>
          {searchMode === "ai" && textAttachment && <div className="mt-1.5 flex items-center gap-2 rounded-lg bg-muted/70 px-2.5 py-1.5 text-[10px]"><span className="font-medium text-foreground">Document attached</span><span className="min-w-0 flex-1 truncate text-muted-foreground">{textAttachment.fileName}</span><Button type="button" size="icon" variant="ghost" className="size-6 shrink-0" onClick={() => setTextAttachment(null)} aria-label="Remove document attachment"><X className="size-3.5" /></Button></div>}
          {searchMode === "ai" && visualAttachment && <div className="mt-1.5 flex items-center gap-2 rounded-lg bg-muted/70 px-2.5 py-1.5 text-[10px]">
            <span className="font-medium text-foreground">{visualAttachment.kind === "video" ? "Video" : "Image"} attached</span>
            <span className="min-w-0 flex-1 truncate text-muted-foreground">{visualAttachment.fileName}</span>
            <Button type="button" size="icon" variant="ghost" className="size-6 shrink-0" onClick={() => setVisualAttachment(null)} aria-label="Remove visual attachment"><X className="size-3.5" /></Button>
          </div>}
          {searchMode === "ai" && visualAttachment && <p className="px-2 pt-1 text-[10px] text-muted-foreground">Visual input is sent to the selected vision-capable model. Video is sampled across its timeline; audio is not analysed.</p>}
{searchMode === "ai" && !visualAttachment && !textAttachment && <p className="px-2 pt-1 text-[10px] text-muted-foreground">Attach an image, video or document to give Atlas more context.</p>}
          
          {preparingAttachment && <span className="mt-1 max-w-[min(90vw,420px)] self-end rounded-md border border-border bg-background px-2 py-1 text-[10px] text-muted-foreground shadow">Preparing attachment…</span>}
          {(mediaError || voiceError) && <span role="alert" className="mt-1 max-w-[min(90vw,420px)] self-end rounded-md border border-border bg-background px-2 py-1 text-[10px] text-destructive shadow">{mediaError || voiceError}</span>}
          </div>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild><Button type="button" variant="outline" size="icon" className="h-9 w-9 shrink-0 border-border/80 bg-background/50" aria-label="Search history" title="Search history"><History className="size-4" /></Button></DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80 max-h-[min(70vh,520px)] overflow-y-auto">
            <div className="flex items-center justify-between gap-2 px-2 py-1.5">
              <DropdownMenuLabel className="p-0">Recent searches</DropdownMenuLabel>
              <Button type="button" size="sm" variant="ghost" className="h-7 gap-1.5 px-2 text-xs text-destructive hover:text-destructive" disabled={!history.length} onClick={clearHistory}>
                <Trash2 className="size-3.5" /> Clear searches
              </Button>
            </div>
            <DropdownMenuSeparator />
            {history.length ? history.map(entry => <DropdownMenuItem key={entry.id} onSelect={() => {
              setQuery(entry.query);
              if (entry.mode === "ai") {
                const match = models.find(item => item.id === entry.modelId);
                if (!match) { setSearchMode("browse"); setMediaError("The AI model used for this search is no longer configured. Choose another model to repeat it."); return; }
                setSearchMode("ai"); setSelectedModelId(match.id); localStorage.setItem("omnvid.atlas.selected-model.v1." + activeProfile.id, match.id); window.dispatchEvent(new CustomEvent("omnvid:ai-model-selected", { detail: { modelId: match.id } })); window.dispatchEvent(new CustomEvent("omnvid:open-atlas-research", { detail: { query: entry.query, model: match, requestKey: ++aiRequestCounterRef.current } }));
              } else { setSearchMode("browse"); dispatchSearch(entry.query); }
            }}>
              <History className="mr-2 size-3.5 shrink-0 text-muted-foreground" /><span className="min-w-0 flex-1 truncate">{entry.query}</span><span className="ml-2 text-[10px] text-muted-foreground">{entry.mode === "ai" ? "AI" : "Browse"}</span>
            </DropdownMenuItem>) : <div className="px-2 py-4 text-center text-xs text-muted-foreground">No recent searches.</div>}
          </DropdownMenuContent>
        </DropdownMenu>
        <Button type="button" variant="outline" size="icon" className="h-9 w-9 shrink-0 border-border/80 bg-background/50" aria-label="Clear results" title="Clear results" onClick={clearSearch}><ListX className="size-4" /></Button>

        <Button
          variant="outline"
          className="gap-2 h-9 bg-background/50 border-border/80 hover:bg-accent"
          onClick={onOpenUpload}
          aria-label="Upload video"
        >
          <Upload className="size-3.5 text-primary" />
          <span className="hidden sm:inline text-sm font-medium">{t("upload")}</span>
        </Button>
        <GoLiveButton mode={adult ? "adult" : "normal"} />

        {/* Appearance — light/dark theme toggle */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              className="h-9 w-9 border-border/80 bg-background/50 hover:bg-accent"
              aria-label="Appearance"
            >
              <Sun className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40">
            <DropdownMenuLabel>{t("appearance")}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => setTheme("light")}>
              <Sun className="size-4 mr-2" />
              Light
              {theme === "light" && <Check className="ml-auto size-4" />}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setTheme("dark")}>
              <Moon className="size-4 mr-2" />
              Dark
              {theme === "dark" && <Check className="ml-auto size-4" />}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setTheme("system")}>
              <Monitor className="size-4 mr-2" />
              System
              {theme === "system" && <Check className="ml-auto size-4" />}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Display language */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              className="h-9 w-9 border-border/80 bg-background/50 hover:bg-accent"
              aria-label="Display language"
            >
              <Languages className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44 max-h-72 overflow-y-auto">
            <DropdownMenuLabel>{t("displayLanguage")}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {DISPLAY_LANGUAGES.map((lang) => (
              <DropdownMenuItem
                key={lang.code}
                onClick={() => onLanguageChange(lang.code)}
              >
                {lang.label}
                {language === lang.code && <Check className="ml-auto size-4" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Location — country selector + "Globally popular" toggle merged
            into one dropdown (the toggle moved here from the Browse mainframe
            to reduce duplication; the country list is unchanged). */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              className="h-9 gap-1.5 px-2.5 border-border/80 bg-background/50 hover:bg-accent"
              aria-label="Location"
            >
              <MapPin className="size-3.5" />
              <span className="hidden md:inline text-xs font-medium max-w-[80px] truncate">
                {countryName}
              </span>
              {globalPopular && country !== GLOBAL_CODE && (
                <Globe className="size-3.5 text-primary" aria-hidden="true" />
              )}
              <ChevronDown className="size-3.5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64 p-0">
            <div className="sticky top-0 z-10 border-b border-border bg-popover p-2">
              <DropdownMenuLabel className="px-1 pb-2">{t("location")}</DropdownMenuLabel>
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <input
                  type="search"
                  value={locationSearch}
                  onChange={(event) => setLocationSearch(event.target.value)}
                  onKeyDown={(event) => event.stopPropagation()}
                  placeholder="Search country or region..."
                  aria-label="Search country or region"
                  className="h-9 w-full rounded-md border border-input bg-background pl-8 pr-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
                  autoComplete="off"
                />
              </div>
            </div>
            <div className="max-h-64 overflow-y-auto p-1">
            <DropdownMenuItem
              onClick={() => onGlobalPopularChange(!globalPopular)}
            >
              <span className="flex items-center gap-2 flex-1">
                <input
                  type="checkbox"
                  className="size-3.5 accent-primary"
                  checked={globalPopular}
                  onChange={(event) => onGlobalPopularChange(event.target.checked)}
                  onClick={(event) => event.stopPropagation()}
                  aria-label="Globally popular"
                />
                Globally popular
              </span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {(!locationSearch.trim() || "global worldwide".includes(locationSearch.trim().toLowerCase())) && (
              <DropdownMenuItem onClick={() => { onCountryChange(GLOBAL_CODE); setLocationSearch(""); }}>
                <span className="flex-1">Global</span>
                {country === GLOBAL_CODE && <Check className="size-4" />}
              </DropdownMenuItem>
            )}
            {COUNTRIES.filter((c) => c.name.toLowerCase().includes(locationSearch.trim().toLowerCase()) || c.code.toLowerCase().includes(locationSearch.trim().toLowerCase())).map((c) => (
              <DropdownMenuItem key={c.code} onClick={() => { onCountryChange(c.code); setLocationSearch(""); }}>
                <span className="flex-1 truncate">{c.name}</span>
                <span className="text-[10px] text-muted-foreground">{c.code}</span>
                {country === c.code && <Check className="size-4" />}
              </DropdownMenuItem>
            ))}
            {COUNTRIES.filter((c) => c.name.toLowerCase().includes(locationSearch.trim().toLowerCase()) || c.code.toLowerCase().includes(locationSearch.trim().toLowerCase())).length === 0 && locationSearch.trim() && !("global worldwide".includes(locationSearch.trim().toLowerCase())) && (
              <p className="px-3 py-5 text-center text-xs text-muted-foreground">No matching countries or regions.</p>
            )}
            </div>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <AiModelSettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />
    </header>
  );
}
