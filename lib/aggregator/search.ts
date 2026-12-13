/**
 * Advanced search: turns a raw query into ranked, query-matched results.
 *
 * Providers return whatever their own search returns. This module unifies those
 * results across sources and ranks them by how well each video's metadata
 * (title, creator, tags, description) matches the user's words — the way
 * YouTube does. Matching is token-based with word-boundary + substring checks,
 * so "tech" surfaces "technical" videos and "son" matches "sons", i.e. it
 * matches the words *and* similar things.
 */
import type { MediaItem } from "./types";

/** Common stopwords that carry no search meaning; dropped from the query. */
const STOPWORDS = new Set([
  "a", "an", "and", "the", "of", "to", "in", "on", "for", "with", "is",
  "are", "at", "by", "be", "this", "that", "it", "or", "as", "from", "you",
  "how", "what", "about", "vs",
]);

/** Splits a query into normalized search terms. */
export function tokenize(query: string): string[] {
  return (query.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((term) => {
    if (term.length < 2) return false;
    return !STOPWORDS.has(term);
  });
}

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** True when `term` appears as a whole word inside `text`. */
function wordMatch(term: string, text: string): boolean {
  return new RegExp(`\\b${escapeRegex(term)}\\b`).test(text);
}

function textOf(value?: string): string {
  return (value ?? "").toLowerCase();
}

/**
 * Scores how relevant a video is to the query terms. Higher is more relevant.
 * Weights: title (highest), then tags, creator, description — mirroring the
 * signal strength YouTube-style search uses.
 */
export function scoreRelevance(item: MediaItem, terms: string[]): number {
  if (terms.length === 0) return 0;
  const title = textOf(item.title);
  const creator = textOf(item.creator);
  const description = textOf(item.description);
  const tags = (item.tags ?? []).map(textOf).join(" ");

  let score = 0;
  let matchedTitleTerms = 0;

  // Full query phrase in the title is a strong signal.
  const phrase = terms.join(" ");
  if (title.includes(phrase)) score += 25;

  for (const term of terms) {
    let inTitle = false;
    if (wordMatch(term, title)) {
      score += 12;
      inTitle = true;
    } else if (title.includes(term)) {
      // Substring match: "tech" matches "technical", "son" matches "sons".
      score += 6;
      inTitle = true;
    }
    if (inTitle) matchedTitleTerms++;

    if (wordMatch(term, creator)) score += 7;
    else if (creator.includes(term)) score += 3;

    if (tags.includes(term)) score += 5;
    if (description.includes(term)) score += 3;
  }

  // Every term matched in the title -> boost above partial matches.
  if (matchedTitleTerms === terms.length && terms.length > 1) score += 10;

  return score;
}

/**
 * Ranks search results by relevance. Items that match the query come first
 * (highest score first); items the provider returned but that match nothing are
 * kept but moved to the end, so the provider's own ranking is never lost.
 *
 * Tie-breaking is deterministic (platform then id) so ordering is stable.
 */
export function rankSearchResults(items: MediaItem[], query: string): MediaItem[] {
  const terms = tokenize(query);
  if (terms.length === 0) return [...items];

  const scored = items.map((item) => ({ item, score: scoreRelevance(item, terms) }));
  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.item.platformId !== b.item.platformId) {
      return a.item.platformId < b.item.platformId ? -1 : 1;
    }
    return a.item.id < b.item.id ? -1 : 1;
  });
  return scored.map((entry) => entry.item);
}
