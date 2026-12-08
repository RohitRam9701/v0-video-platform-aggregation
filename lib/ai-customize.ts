/**
 * OmniVid AI-assisted customization.
 *
 * A local natural-language suggestion engine. It proposes category
 * selections, custom sections, platform priorities and related actions
 * for a profile. Suggestions are NEVER applied automatically:
 * the user reviews and confirms each one.
 *
 * There is a single global AI assistant persona (one per profile), not
 * per-workspace. It is a rule-based/heuristic engine, not a cloud model —
 * clearly labeled as such in the UI and the final report.
 */

import type { Profile } from "@/lib/profile-store";

export type SuggestionKind =
  | "category"
  | "section"
  | "platform"
  | "reset";

export interface CustomizeSuggestion {
  id: string;
  kind: SuggestionKind;
  summary: string;
  detail: string;
  /** Human-readable prompt of what would be applied. */
  prompt: string;
}

interface Analysis {
  sectionCount: number;
  videoUrlCount: number;
}

function analyze(profile: Profile): Analysis {
  const sections = profile.sections ?? [];
  const videoUrlCount = sections.reduce((sum, section) => sum + section.videoUrls.length, 0);
  return {
    sectionCount: sections.length,
    videoUrlCount,
  };
}

/**
 * Generate suggestions for a profile based on its current state. The output
 * is a natural-language list the user reviews.
 */
export function suggestCustomizations(
  profile: Profile,
  currentSearchTerms: string[] = [],
): CustomizeSuggestion[] {
  const analysis = analyze(profile);
  const suggestions: CustomizeSuggestion[] = [];

  /* 1. Section suggestion when there are none. */
  if (analysis.sectionCount === 0) {
    suggestions.push({
      id: "section_default",
      kind: "section",
      summary: `Create a default "My Watchlist" custom section`,
      detail: "Custom sections organize saved videos and custom URLs into focused collections.",
      prompt: `Create a custom section named "My Watchlist".`,
    });
  }

  /* 2. Custom URL suggestion if no URLs are attached. */
  if (analysis.videoUrlCount === 0) {
    suggestions.push({
      id: "url_default",
      kind: "section",
      summary: "Add custom video URLs",
      detail:
        "You can import any video URL and metadata is fetched on add. Custom URLs complement aggregated platform videos.",
      prompt: "Open the Add Video flow to import a custom video URL.",
    });
  }

  /* 3. Search term suggestions. */
  if (currentSearchTerms.length === 0) {
    suggestions.push({
      id: "search_terms",
      kind: "category",
      summary: "Use search terms in the app",
      detail: "Search with terms like: video, tutorial, trending, music, gameplay.",
      prompt: "Try searching with these terms in the universal search.",
    });
  }

  return suggestions;
}

/**
 * Parse a natural-language customization request into suggested
 * actions. This is a local heuristic parser — clearly labeled.
 */
export function generateFromPrompt(
  profile: Profile,
  prompt: string,
): CustomizeSuggestion[] {
  const text = prompt.toLowerCase();
  const suggestions: CustomizeSuggestion[] = [];

  // Detect a request for a custom section.
  if (text.includes("section") || text.includes("create") || text.includes("add")) {
    if ((profile.sections ?? []).length === 0) {
      const nameMatch = prompt.match(/(?:section|called|named)\s+["']?([\w\s&-]{2,40})/i);
      const name = nameMatch?.[1]?.trim() || "New Section";
      suggestions.push({
        id: "prompt_section",
        kind: "section",
        summary: `Create custom section "${name}"`,
        detail: `Based on your request: "${prompt}".`,
        prompt: `Create a custom section named "${name}".`,
      });
    }
  }

  // Detect reset request.
  if (text.includes("reset") || text.includes("default") || text.includes("start over")) {
    suggestions.push({
      id: "prompt_reset",
      kind: "reset",
      summary: "Reset customization",
      detail: "This would remove custom sections and their saved URLs.",
      prompt: "Reset this profile to its default configuration.",
    });
  }

  if (suggestions.length === 0) {
    suggestions.push({
      id: "prompt_fallback",
      kind: "category",
      summary: "No matching action found",
      detail:
        "Try mentioning a section name, asking to create a section, or requesting a reset.",
      prompt: `I couldn't map "${prompt}" to an action. Try a section name.`,
    });
  }

  return suggestions;
}

/** Apply a confirmed suggestion. Called only after user review. */
export async function applySuggestion(
  profileId: string,
  suggestion: CustomizeSuggestion,
  onCreateSection: (name: string) => Promise<void>,
  onReset: () => Promise<void>,
): Promise<void> {
  if (suggestion.kind === "section") {
    const match = /Create a custom section named "([^"]+)"/.exec(suggestion.prompt);
    if (match) await onCreateSection(match[1]);
    return;
  }
  if (suggestion.kind === "reset") {
    await onReset();
  }
}

/** The single global AI assistant persona. */
export const GLOBAL_AI_PERSONA =
  "You are OmniVid's general video discovery assistant. Provide broad, flexible recommendations, help organize viewing across all subjects, and suggest custom sections and search terms.";
