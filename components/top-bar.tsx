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
  Mic,
  Monitor,
  Search,
  Sun,
  Moon,
  Upload,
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
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const { theme, setTheme } = useTheme();
  const { t } = useTranslation(language);
  const recognitionRef = useRef<unknown>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const submitSearch = (searchTerm = query) => {
    const trimmedQuery = searchTerm.trim();
    if (trimmedQuery.length >= 2) {
      // Hand the query to the search view via a custom event the shell listens to.
      window.dispatchEvent(
        new CustomEvent("omnvid:open-search", { detail: { query: trimmedQuery } }),
      );
    } else {
      onOpenSearch();
    }
  };

  const clearSearch = () => {
    setQuery("");
    window.dispatchEvent(new CustomEvent("omnvid:clear-search"));
    searchInputRef.current?.focus();
  };

  // Clear the search input when the mainframe's "Clear search" is triggered,
  // so the top bar stays in sync with the inline search results.
  useEffect(() => {
    const handler = () => setQuery("");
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
    <header className="sticky top-0 z-50 flex h-14 w-full shrink-0 items-center justify-between gap-3 border-b border-border bg-card/85 px-3 backdrop-blur-xl md:px-5">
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
        {/* Expanded search bar */}
        <div className="relative flex-1 max-w-xl">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            type="text"
            ref={searchInputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => event.key === "Enter" && submitSearch()}
            onFocus={() => {
              if (query.trim().length < 2) onOpenSearch();
            }}
            placeholder={listening ? t("search.listening") : adult ? t("search.placeholderAdult") : t("search.placeholder")}
            aria-label="Search videos"
            className="h-9 w-full rounded-full border border-border/80 bg-background/50 pl-9 pr-36 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          {query && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="absolute right-[6.25rem] top-1/2 size-7 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              onClick={clearSearch}
              aria-label="Clear search"
              title="Clear search"
            >
              <X className="size-4" />
            </Button>
          )}
          <VirtualKeyboard value={query} onChange={setQuery} inputRef={searchInputRef} onSubmit={submitSearch} />
          {/* Voice search sits before the dedicated submit button. */}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={`absolute top-1/2 -translate-y-1/2 right-9 size-7 ${listening ? "text-destructive animate-pulse" : "text-muted-foreground hover:text-foreground"}`}
            onClick={() => (listening ? stopListening() : startListening())}
            aria-label={listening ? "Stop voice search" : "Search with your voice"}
            title={listening ? "Stop voice search" : "Search with your voice"}
            aria-pressed={listening}
          >
            <Mic className="size-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="absolute right-1 top-1/2 size-7 -translate-y-1/2 text-muted-foreground hover:bg-primary/10 hover:text-primary"
            onClick={() => submitSearch()}
            aria-label="Search"
            title="Search"
          >
            <Search className="size-4" />
          </Button>
          {voiceError && (
            <span className="absolute top-full right-0 mt-1 whitespace-nowrap rounded bg-background px-2 py-0.5 text-[10px] text-destructive shadow">
              {voiceError}
            </span>
          )}
        </div>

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
          <DropdownMenuContent align="end" className="w-52 max-h-72 overflow-y-auto">
            <DropdownMenuLabel>{t("location")}</DropdownMenuLabel>
            <DropdownMenuSeparator />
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
            <DropdownMenuItem
              onClick={() => onCountryChange(GLOBAL_CODE)}
            >
              <span className="flex-1">Global</span>
              {country === GLOBAL_CODE && <Check className="size-4" />}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {COUNTRIES.map((c) => (
              <DropdownMenuItem
                key={c.code}
                onClick={() => onCountryChange(c.code)}
              >
                <span className="flex-1 truncate">{c.name}</span>
                {country === c.code && <Check className="size-4" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
