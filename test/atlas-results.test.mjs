import assert from "node:assert/strict";
import { canonicalizeUrl, mergeWebResults } from "../lib/atlas-evidence.ts";
import { selectRows, toCsv, toRows } from "../lib/atlas-results.ts";
import { runAtlasAnalysis } from "../lib/atlas-ai-orchestrator.ts";

assert.equal(canonicalizeUrl("https://youtu.be/abc123?utm_source=x"), canonicalizeUrl("https://m.youtube.com/watch?v=abc123&t=5"));

const item = (url, engine, title = "Battery test") => ({ id: url, url, title, snippet: "", domain: "a.com", resultType: "website", discoveredBy: [engine], originalSource: "a.com" });
const merged = mergeWebResults([item("https://a.com/1", "Bing"), item("https://a.com/2", "Bing"), item("https://a.com/2", "MetaGer")]);
assert.equal(merged.length, 2);
const video = (url, engine, title = "Battery test") => ({ id: url, url, title, snippet: "", platform: "youtube.com", discoveredBy: [engine], discoveredVia: [engine.startsWith("OmniVid ") ? "video-provider" : "search-engine"] });
const webOnlyVideo = video("https://youtube.com/watch?v=web1", "Brave Video Search");
const platformVideo = video("https://youtube.com/watch?v=platform1", "OmniVid YouTube");
const crossFoundVideo = video("https://youtube.com/watch?v=both1", "Brave Video Search");
crossFoundVideo.discoveredBy.push("OmniVid YouTube");
crossFoundVideo.discoveredVia.push("video-provider");
const videoRows = toRows([webOnlyVideo, platformVideo, crossFoundVideo], merged);
assert.equal(videoRows.length, 3, "articles must never become main result cards");
assert.equal(selectRows(videoRows, { kind: "web", site: "", text: "", sort: "best", query: "battery" }).length, 2, "Web tab contains videos discovered through search engines");
assert.equal(selectRows(videoRows, { kind: "video", site: "", text: "", sort: "best", query: "battery" }).length, 2, "Videos tab contains videos discovered through video providers");
assert.equal(selectRows(videoRows, { kind: "all", site: "", text: "", sort: "best", query: "battery" }).length, 3, "All tab deduplicates video results from both routes");
assert.match(toCsv(toRows([video("https://youtube.com/watch?v=csv", "OmniVid YouTube", "=HYPERLINK(1)")], [])), /"'=HYPERLINK/);

const requested = [];
const fetchImpl = async (_url, init) => {
  const { max_tokens } = JSON.parse(init.body);
  requested.push(max_tokens);
  return max_tokens > 1000
    ? Response.json({ error: { message: "Request too large on output tokens per minute (OTPM): Limit 1000, Requested 1200." } }, { status: 429 })
    : Response.json({ choices: [{ message: { content: "ok" } }] });
};
const result = await runAtlasAnalysis({ endpoint: "https://api.example.com/v1/chat/completions", apiKey: "k", model: "m", prompt: "question", fetchImpl });
assert.equal(result.text, "ok");
assert.deepEqual(requested, [1200, 900, 900]);
console.log("Atlas result ranking, export and output-limit tests passed.");

const { isBlockedSearch } = await import("../lib/atlas-safety.ts");
for (const query of ["son mom sex videos", "teen porn", "incest", "son_mom_sex"]) assert.equal(isBlockedSearch(query), true, query);
for (const query of ["egg", "egg recipe for kids", "mom and son dance", "sex education", "Essex travel"]) assert.equal(isBlockedSearch(query), false, query);
console.log("Atlas search safety tests passed.");

const { isHidden } = await import("../lib/atlas-safety.ts");
for (const query of ["porn", "sex videos", "xvideos clip"]) { assert.equal(isHidden(query, false), true, query); assert.equal(isHidden(query, true), false, query); }
for (const query of ["egg", "sex education"]) assert.equal(isHidden(query, false), false, query);
assert.equal(isHidden("teen porn", true), false);
console.log("Atlas mode filter tests passed.");

const { parseWikipediaResults } = await import("../lib/atlas-wikipedia.ts");
const wiki = parseWikipediaResults({ query: { search: [{ title: "Egg as food", snippet: "An <span>egg</span>" }] } }, "Wikipedia");
assert.equal(wiki[0].url, "https://en.wikipedia.org/wiki/Egg_as_food");
assert.equal(wiki[0].snippet, "An egg");
assert.throws(() => parseWikipediaResults({}, "Wikipedia"));
console.log("Atlas Wikipedia parser tests passed.");
