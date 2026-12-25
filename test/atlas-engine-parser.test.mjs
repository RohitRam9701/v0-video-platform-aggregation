import assert from "node:assert/strict";
import { extractSearchResultAnchors, isVideoSearchResult, plainText } from "../lib/atlas-engine-parser.ts";

const googleHtml = `
  <div class="MjjYud">
    <a href="https://news.example.com/report"><h3>Example report headline from Google</h3></a>
    <div>Source excerpt with the important details.</div>
  </div>
  <nav><a href="https://example.com/about">About this search service</a></nav>
`;
const google = extractSearchResultAnchors(googleHtml, new URL("https://www.google.com/search?q=test"), "google");
assert.equal(google.length, 1, "Google parser should keep result-card links and ignore navigation");
assert.equal(google[0].url, "https://news.example.com/report");
assert.match(google[0].title, /Example report headline/);

const destination = "https://news.example.com/bing-result";
const bingEncoded = "a1" + Buffer.from(destination).toString("base64");
const bingHtml = `<ol><li class="b_algo"><h2><a href="/ck/a?u=${bingEncoded}">Bing result headline with enough characters</a></h2></li></ol>`;
const bing = extractSearchResultAnchors(bingHtml, new URL("https://www.bing.com/search?q=test"), "bing");
assert.equal(bing[0]?.url, destination, "Bing redirect should resolve to the original destination");

const ddgHtml = '<div class="result"><a class="result__a" href="https://docs.example.com/guide">DuckDuckGo result headline</a></div>';
const ddg = extractSearchResultAnchors(ddgHtml, new URL("https://duckduckgo.com/html/?q=test"), "duckduckgo");
assert.equal(ddg[0]?.url, "https://docs.example.com/guide");

const navOnly = '<nav><a href="https://example.com/about">About our search engine and company</a></nav>';
assert.equal(extractSearchResultAnchors(navOnly, new URL("https://search.example.com"), "generic").length, 0,
  "Navigation links must not be misreported as search results");

assert.equal(isVideoSearchResult("https://www.youtube.com/watch?v=abc", "web"), true);
assert.equal(isVideoSearchResult("https://news.example.com/story", "video"), true);
assert.equal(plainText("<b>Evidence &amp; facts</b>"), "Evidence & facts");
console.log("Atlas engine HTML parser tests passed.");
