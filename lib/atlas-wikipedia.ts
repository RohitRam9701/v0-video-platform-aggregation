import type { AtlasWebResult } from "./atlas-evidence";

export function wikipediaSearchUrl(query: string): string {
  return "https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&srlimit=20&srsearch=" + encodeURIComponent(query);
}

export function parseWikipediaResults(data: unknown, engineName: string): AtlasWebResult[] {
  const hits = (data as { query?: { search?: Array<{ title: string; snippet?: string }> } }).query?.search;
  if (!hits) throw new Error("Wikipedia returned an unexpected response.");
  return hits.map(hit => {
    const url = "https://en.wikipedia.org/wiki/" + encodeURIComponent(hit.title.replace(/ /g, "_"));
    return { id: url, url, title: hit.title, snippet: (hit.snippet ?? "").replace(/<[^>]+>/g, ""), domain: "en.wikipedia.org", resultType: "website", discoveredBy: [engineName], originalSource: "en.wikipedia.org" };
  });
}
