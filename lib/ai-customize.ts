/**
 * OmniVid AI-assisted customization.
 *
 * A local natural-language suggestion engine. It proposes category
 * selections, custom sections, platform priorities and related actions
 * for a profile/workspace. Suggestions are NEVER applied automatically:
 * the user reviews and confirms each one.
 *
 * This is a rule-based/heuristic engine, not a cloud model. It is
 * clearly labeled as such in the UI and the final report.
 */

import type { Profile } from "@/lib/profile-store";
import { WORKSPACES, type WorkspaceId } from "@/lib/workspaces";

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
  selectedCategories: string[];
  sectionCount: number;
  videoUrlCount: number;
  followCount: number;
}

function analyze(profile: Profile, workspaceId: WorkspaceId): Analysis {
  const config = profile.workspaces;
  const sections = config.sections[workspaceId] ?? [];
  const videoUrlCount = sections.reduce((sum, section) => sum + section.videoUrls.length, 0);
  return {
    selectedCategories: config.categories[workspaceId] ?? [],
    sectionCount: sections.length,
    videoUrlCount,
    followCount: 0,
  };
}

/**
 * Generate suggestions for a profile + workspace based on its current
 * state. The output is a natural-language list the user reviews.
 */
export function suggestCustomizations(
  profile: Profile,
  workspaceId: WorkspaceId,
  currentSearchTerms: string[] = [],
): CustomizeSuggestion[] {
  const def = WORKSPACES[workspaceId];
  const analysis = analyze(profile, workspaceId);
  const suggestions: CustomizeSuggestion[] = [];
  const pick = (index: number) => suggestions[index];

  /* 1. Category suggestions — fill missing high-value categories. */
  const wanted: { id: string; why: string }[] = [];
  switch (workspaceId) {
    case "education":
      wanted.push(
        { id: "science", why: "The foundation of most learning paths" },
        { id: "courses", why: "Structured tutorials are highly searchable" },
        { id: "languages", why: "Universally useful across learners" },
      );
      break;
    case "professional":
      wanted.push(
        { id: "management", why: "Core to professional development" },
        { id: "finance", why: "High-demand professional skill" },
        { id: "career", why: "Supports long-term growth" },
      );
      break;
    case "entertainment":
      wanted.push(
        { id: "movies", why: "The primary entertainment category" },
        { id: "music", why: "The most-watched entertainment content" },
        { id: "comedy", why: "High engagement and discovery" },
      );
      break;
    case "gaming-sports":
      wanted.push(
        { id: "gameplay", why: "Core gaming viewing" },
        { id: "esports", why: "Competitive gaming is growing" },
        { id: "football", why: "Major global sport" },
      );
      break;
    case "general":
      wanted.push(
        { id: "trending", why: "Keeps the general feed fresh" },
        { id: "saved", why: "Surfaces personal saved content" },
      );
      break;
  }

  for (const candidate of wanted) {
    if (!analysis.selectedCategories.includes(candidate.id)) {
      suggestions.push({
        id: `cat_${candidate.id}`,
        kind: "category",
        summary: `Enable "${def.categories.find((c) => c.id === candidate.id)?.label}" category`,
        detail: candidate.why,
        prompt: `Add the "${candidate.id}" category to the ${def.shortName} workspace.`,
      });
    }
  }

  /* 2. Section suggestion when there are none. */
  if (analysis.sectionCount === 0) {
    const label = workspaceId === "education"
      ? "My Learning"
      : workspaceId === "professional"
        ? "My Work Watchlist"
        : workspaceId === "entertainment"
          ? "My Watchlist"
          : workspaceId === "gaming-sports"
            ? "My Gaming & Sports"
            : "My Discovery";
    suggestions.push({
      id: "section_default",
      kind: "section",
      summary: `Create a default "${label}" custom section`,
      detail: "Custom sections organize saved videos and custom URLs into focused collections.",
      prompt: `Create a custom section named "${label}" in ${def.shortName}.`,
    });
  }

  /* 3. Custom URL suggestion if no URLs are attached. */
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

  /* 4. Search term suggestions. */
  if (currentSearchTerms.length === 0) {
    suggestions.push({
      id: "search_terms",
      kind: "category",
      summary: "Use search terms in the workspace",
      detail: `Search with terms like: ${def.behavior.searchHints.slice(0, 5).join(", ")}.`,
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
  workspaceId: WorkspaceId,
  prompt: string,
): CustomizeSuggestion[] {
  const text = prompt.toLowerCase();
  const def = WORKSPACES[workspaceId];
  const suggestions: CustomizeSuggestion[] = [];

  // Detect category mentions by label keywords.
  for (const category of def.categories) {
    const labelLower = category.label.toLowerCase();
    if (text.includes(category.id) || text.includes(labelLower)) {
      if (!(profile.workspaces.categories[workspaceId] ?? []).includes(category.id)) {
        suggestions.push({
          id: `prompt_cat_${category.id}`,
          kind: "category",
          summary: `Enable "${category.label}" category`,
          detail: `Based on your request: "${prompt}".`,
          prompt: `Add the "${category.id}" category to ${def.shortName}.`,
        });
      }
    }
  }

  // Detect a request for a custom section.
  if (text.includes("section") || text.includes("create") || text.includes("add")) {
    if (profile.workspaces.sections[workspaceId].length === 0) {
      const nameMatch = prompt.match(/(?:section|called|named)\s+["']?([\w\s&-]{2,40})/i);
      const name = nameMatch?.[1]?.trim() || "New Section";
      suggestions.push({
        id: "prompt_section",
        kind: "section",
        summary: `Create custom section "${name}"`,
        detail: `Based on your request: "${prompt}".`,
        prompt: `Create a custom section named "${name}" in ${def.shortName}.`,
      });
    }
  }

  // Detect reset request.
  if (text.includes("reset") || text.includes("default") || text.includes("start over")) {
    suggestions.push({
      id: "prompt_reset",
      kind: "reset",
      summary: "Reset workspace customization",
      detail: "This would deactivate categories and remove custom sections.",
      prompt: "Reset this workspace to its default configuration.",
    });
  }

  if (suggestions.length === 0) {
    suggestions.push({
      id: "prompt_fallback",
      kind: "category",
      summary: "No matching action found",
      detail:
        "Try mentioning a category name, asking to create a section, or requesting a reset.",
      prompt: `I couldn't map "${prompt}" to an action. Try a category name or section name.`,
    });
  }

  return suggestions;
}

/** Apply a confirmed suggestion. Called only after user review. */
export async function applySuggestion(
  profileId: string,
  suggestion: CustomizeSuggestion,
  onCreateSection: (name: string) => Promise<void>,
  onEnableCategories: (ids: string[]) => Promise<void>,
  onReset: () => Promise<void>,
): Promise<void> {
  if (suggestion.kind === "category") {
    const match = /Add the "([^"]+)" category/.exec(suggestion.prompt);
    if (match) await onEnableCategories([match[1]]);
    return;
  }
  if (suggestion.kind === "section") {
    const match = /Create a custom section named "([^"]+)"/.exec(suggestion.prompt);
    if (match) await onCreateSection(match[1]);
    return;
  }
  if (suggestion.kind === "reset") {
    await onReset();
  }
}
