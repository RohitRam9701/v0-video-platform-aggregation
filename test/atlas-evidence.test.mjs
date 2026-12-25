import assert from "node:assert/strict";
import { canonicalizeUrl, mergeVideoResults, mergeWebResults, sourceDomain } from "../lib/atlas-evidence.ts";

assert.equal(canonicalizeUrl("https://WWW.Example.com/watch?v=1&utm_source=test#comments"), "https://example.com/watch?v=1");
assert.equal(canonicalizeUrl("javascript:alert(1)"), null);
assert.equal(sourceDomain("https://www.example.com/story"), "example.com");

const web = mergeWebResults([
  { id: "a", title: "Story", url: "https://www.example.com/story?utm_source=a", snippet: "Evidence", domain: "www.example.com", resultType: "website", discoveredBy: ["Brave Search"], originalSource: "example.com" },
  { id: "b", title: "Story duplicate", url: "https://example.com/story", snippet: "Second result", domain: "example.com", resultType: "article", discoveredBy: ["SearXNG"], originalSource: "example.com" },
]);
assert.equal(web.length, 1, "Canonical duplicate pages must be merged");
assert.deepEqual(web[0].discoveredBy, ["Brave Search", "SearXNG"], "All discovery providers must be preserved");
assert.equal(web[0].resultType, "article", "More specific article classification must be retained");

const videos = mergeVideoResults([
  { id: "one", title: "Video", url: "https://www.video.example/watch?id=7", snippet: "", platform: "video.example", discoveredBy: ["Platform API"] },
  { id: "two", title: "Video", url: "https://video.example/watch?id=7", snippet: "Description", platform: "video.example", discoveredBy: ["Brave Video Search"] },
]);
assert.equal(videos.length, 1, "Canonical duplicate videos must be merged");
assert.deepEqual(videos[0].discoveredBy, ["Platform API", "Brave Video Search"]);
assert.equal(videos[0].snippet, "Description");
console.log("Atlas evidence normalization and provenance tests passed.");
