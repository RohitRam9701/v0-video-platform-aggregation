import type { AtlasVideoResult, AtlasWebResult } from "./atlas-evidence";

export type AtlasRow = (AtlasVideoResult & { kind: "video" }) | (AtlasWebResult & { kind: "web" });
export type AtlasSort = "best" | "agreement" | "newest" | "views";

export function toRows(videos: AtlasVideoResult[], _articles: AtlasWebResult[]): AtlasRow[] {
  // Atlas is video-first: written web results are evidence sources, never
  // standalone cards in the main discovery list.
  return videos.map(item => ({ ...item, kind: "video" as const }));
}

function discoveredThroughWebSearch(row: AtlasRow): boolean {
  return row.kind === "video" && row.discoveredBy.some(source => !source.startsWith("OmniVid "));
}

function discoveredThroughVideoProvider(row: AtlasRow): boolean {
  return row.kind === "video" && row.discoveredBy.some(source => source.startsWith("OmniVid "));
}

export function rowSite(row: AtlasRow): string {
  return row.kind === "video" ? row.platform : row.domain;
}

function queryMatch(row: AtlasRow, words: string[]): number {
  if (!words.length) return 0;
  const title = row.title.toLowerCase();
  const snippet = row.snippet.toLowerCase();
  return words.reduce((total, word) => total + (title.includes(word) ? 2 : snippet.includes(word) ? 1 : 0), 0) / (words.length * 2);
}

function time(row: AtlasRow): number {
  return Date.parse(row.publishedAt ?? "") || 0;
}

export function selectRows(rows: AtlasRow[], options: { kind: "all" | "video" | "web"; site: string; text: string; sort: AtlasSort; query: string }): AtlasRow[] {
  const text = options.text.trim().toLowerCase();
  const words = [...new Set(options.query.toLowerCase().split(/\s+/).filter(word => word.length > 1))];
  // Nothing is dropped for low relevance: ranking only changes the order.
  const best = (row: AtlasRow) => queryMatch(row, words) * 0.05 + (row.score ?? 0);
  const compare: Record<AtlasSort, (a: AtlasRow, b: AtlasRow) => number> = {
    best: (a, b) => best(b) - best(a),
    agreement: (a, b) => b.discoveredBy.length - a.discoveredBy.length || best(b) - best(a),
    newest: (a, b) => time(b) - time(a),
    views: (a, b) => (b.kind === "video" ? b.views ?? -1 : -1) - (a.kind === "video" ? a.views ?? -1 : -1),
  };
  return rows
    .filter(row => options.kind === "all" || (options.kind === "web" ? discoveredThroughWebSearch(row) : discoveredThroughVideoProvider(row)))
    .filter(row => !options.site || rowSite(row) === options.site)
    .filter(row => !text || (row.title + " " + row.snippet + " " + row.url).toLowerCase().includes(text))
    .sort(compare[options.sort]);
}

function csvCell(value: unknown): string {
  let text = String(value ?? "");
  // Titles come from third-party pages; stop spreadsheets running them as formulas.
  if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
}

export function toCsv(rows: AtlasRow[]): string {
  return [["type", "title", "url", "site", "published", "found_by"], ...rows.map(row => [row.kind, row.title, row.url, rowSite(row), row.publishedAt, row.discoveredBy.join("; ")])]
    .map(line => line.map(csvCell).join(",")).join("\r\n");
}
