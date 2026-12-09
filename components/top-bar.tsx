"use client";

/**
 * Top bar — holds the brand, an expanded search bar, the upload button, and
 * three quick controls: Appearance (light/dark theme), Display language, and
 * Location (country). The left sidebar carries the rest of the navigation.
 */

import { useState } from "react";
import { useTheme } from "next-themes";
import {
  Check,
  ChevronDown,
  Languages,
  MapPin,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  Search,
  Sun,
  Moon,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { platforms } from "@/lib/platforms";
import { COUNTRIES, GLOBAL_CODE } from "@/lib/countries";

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
  /** When true, Adult Mode is active — adjust the search label. */
  adult?: boolean;
  /** Current browse country + setter (Location control). */
  country: string;
  onCountryChange: (country: string) => void;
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
  language,
  onLanguageChange,
}: TopBarProps) {
  const [query, setQuery] = useState("");
  const { theme, setTheme } = useTheme();

  const submitSearch = () => {
    if (query.trim().length >= 2) {
      // Hand the query to the search view via a custom event the shell listens to.
      window.dispatchEvent(
        new CustomEvent("omnvid:open-search", { detail: { query: query.trim() } }),
      );
    } else {
      onOpenSearch();
    }
  };

  const countryName =
    country === GLOBAL_CODE
      ? "Global"
      : COUNTRIES.find((c) => c.code === country)?.name ?? "Global";

  return (
    <header className="flex h-14 items-center justify-between gap-3 border-b border-border bg-card/60 px-3 backdrop-blur-md md:px-4">
      <div className="flex min-w-0 items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          onClick={onToggleSidebar}
          className="text-muted-foreground hover:text-foreground"
          aria-label={sidebarOpen ? "Close sidebar" : "Open sidebar"}
        >
          {sidebarOpen ? (
            <PanelLeftClose className="size-5" />
          ) : (
            <PanelLeftOpen className="size-5" />
          )}
        </Button>

        <div className="flex items-center gap-2.5">
          <div className="flex size-8 items-center justify-center rounded-lg bg-primary glow-primary">
            <Play className="size-4 fill-primary-foreground text-primary-foreground" />
          </div>
          <div className="flex items-center gap-1.5">
            <h1 className="text-lg font-bold tracking-tight text-foreground">
              OmniVid
            </h1>
            <Badge variant="secondary" className="text-[9px] px-1.5 py-0 font-mono">
              {platforms.length}
            </Badge>
          </div>
        </div>
      </div>

      <div className="flex flex-1 items-center justify-end gap-2">
        {/* Expanded search bar */}
        <div className="relative flex-1 max-w-xl">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => event.key === "Enter" && submitSearch()}
            onFocus={() => {
              if (query.trim().length < 2) onOpenSearch();
            }}
            placeholder={adult ? "Search adult videos…" : "Search all platforms…"}
            aria-label="Search videos"
            className="h-9 w-full rounded-full border border-border/80 bg-background/50 pl-9 pr-16 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <kbd className="absolute top-1/2 right-3 -translate-y-1/2 hidden rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground sm:block">
            /
          </kbd>
        </div>

        <Button
          variant="outline"
          className="gap-2 h-9 bg-background/50 border-border/80 hover:bg-accent"
          onClick={onOpenUpload}
          aria-label="Upload video"
        >
          <Upload className="size-3.5 text-primary" />
          <span className="hidden sm:inline text-sm font-medium">Upload</span>
        </Button>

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
            <DropdownMenuLabel>Appearance</DropdownMenuLabel>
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
              <PanelLeftOpen className="size-4 mr-2" />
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
            <DropdownMenuLabel>Display language</DropdownMenuLabel>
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

        {/* Location */}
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
              <ChevronDown className="size-3.5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52 max-h-72 overflow-y-auto">
            <DropdownMenuLabel>Location</DropdownMenuLabel>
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
