import assert from "node:assert/strict";
import { buildAtlasModelPrompt } from "../lib/atlas-model-payload.ts";

const videos = Array.from({ length: 30 }, (_, index) => ({
  id: String(index),
  title: index === 0 ? "Battery technology independent test" : `Unrelated video result ${index}`,
  url: `https://video.example.com/${index}`,
  snippet: "A concise result excerpt with a few facts.",
  platform: "Example Video",
  views: 1000 + index,
  discoveredBy: ["Engine A", "Engine B"],
}));
const articles = Array.from({ length: 30 }, (_, index) => ({
  id: String(index),
  title: `Battery technology report ${index}`,
  url: `https://publisher${index}.example.com/report`,
  snippet: "Reported test data and methodology.",
  domain: `publisher${index}.example.com`,
  originalSource: `publisher${index}.example.com`,
  resultType: "article",
  discoveredBy: ["Google"],
}));
const providerStatuses = Array.from({ length: 48 }, (_, index) => ({
  name: `Search engine ${index}`,
  state: index % 3 ? "unparsed" : "ok",
  count: index % 3 ? 0 : 2,
  message: "Status detail",
}));

const result = buildAtlasModelPrompt({
  query: "battery technology independent test",
  userPrompt: "Compare battery technology evidence.",
  videos,
  articles,
  providerStatuses,
});
assert.ok(result.prompt.length <= 15000, "Prompt must remain within the no-image character budget");
assert.ok(result.estimatedInputTokens < 5000, "Estimated text input must stay below the safe token budget");
assert.equal(result.providerStatusCount, 48, "All provider statuses must be retained");
assert.ok(result.included.videos > 0 && result.included.articles > 0, "Both video and web evidence should be represented");
assert.equal(result.omitted.videos + result.included.videos, videos.length);
assert.equal(result.omitted.articles + result.included.articles, articles.length);
assert.match(result.prompt, /omittedResults/, "AI must receive explicit omitted-result counts");
assert.match(result.prompt, /untrusted source data/, "Retrieved content must be marked untrusted");

const imageResult = buildAtlasModelPrompt({
  query: "battery",
  userPrompt: "x".repeat(9000),
  imageAttached: true,
  videos,
  articles,
  providerStatuses,
});
assert.ok(imageResult.prompt.length <= 10500, "Image requests must use a smaller text budget");
assert.equal(imageResult.userContextWasTrimmed, true, "Long attached reference text must be explicitly marked as shortened");
assert.ok(imageResult.estimatedInputTokens < 6000, "Image requests must reserve input-token headroom");

console.log("Atlas model payload budget tests passed.");
