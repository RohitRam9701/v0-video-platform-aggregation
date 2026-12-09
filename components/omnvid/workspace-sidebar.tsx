"use client";

/**
 * Left sidebar.
 *
 * The region selector, country search, continents and platform details that
 * previously lived here have been moved into the Platforms tab, which is now
 * the single hub for regions, platforms and API sources. The sidebar is being
 * redesigned with different content; for now it renders nothing so the space
 * is freed for the main content.
 */

import type { Platform } from "@/lib/platforms";

interface WorkspaceSidebarProps {
  isOpen: boolean;
  selectedCountry: string;
  onSelectCountry: (code: string) => void;
  onBrowsePlatform: (platform: Platform) => void;
}

export function WorkspaceSidebar({
  isOpen,
  selectedCountry,
  onSelectCountry,
  onBrowsePlatform,
}: WorkspaceSidebarProps) {
  // Kept as a no-op for now — content moved to the Platforms tab. The props
  // are retained so the call site stays stable when the sidebar is redesigned.
  void isOpen;
  void selectedCountry;
  void onSelectCountry;
  void onBrowsePlatform;
  return null;
}
