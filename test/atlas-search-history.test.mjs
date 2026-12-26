import { strict as assert } from "node:assert";
import { register } from "node:module";

register(new URL("./alias-loader.mjs", import.meta.url));

const values = new Map();
const localStorageMock = {
  getItem: (key) => values.has(key) ? values.get(key) : null,
  setItem: (key, value) => values.set(key, String(value)),
  removeItem: (key) => values.delete(key),
};
globalThis.window = { localStorage: localStorageMock };

const {
  listAtlasSearchHistory,
  recordAtlasSearch,
  removeAtlasSearchHistoryEntry,
  clearAtlasSearchHistory,
} = await import("@/lib/atlas-search-history");

const profileA = "profile-a";
const profileB = "profile-b";

assert.deepEqual(listAtlasSearchHistory(profileA, "normal"), []);
recordAtlasSearch(profileA, "normal", "  React tutorials  ", 1000);
recordAtlasSearch(profileA, "unrestricted", "React tutorials", 2000);
recordAtlasSearch(profileB, "normal", "React tutorials", 3000);

assert.equal(listAtlasSearchHistory(profileA, "normal")[0].query, "React tutorials");
assert.equal(listAtlasSearchHistory(profileA, "normal")[0].searchedAt, 1000);
assert.equal(listAtlasSearchHistory(profileA, "unrestricted")[0].searchedAt, 2000);
assert.equal(listAtlasSearchHistory(profileB, "normal")[0].searchedAt, 3000);

// Repeating a query moves it to the top instead of creating a duplicate.
recordAtlasSearch(profileA, "normal", "react TUTORIALS", 4000);
recordAtlasSearch(profileA, "normal", "TypeScript", 5000);
const normalHistory = listAtlasSearchHistory(profileA, "normal");
assert.deepEqual(normalHistory.map((entry) => entry.query), ["TypeScript", "react TUTORIALS"]);
assert.equal(normalHistory[1].searchedAt, 4000);

// Deleting and clearing one mode must not affect the other mode or profile.
removeAtlasSearchHistoryEntry(profileA, "normal", normalHistory[0].id);
assert.deepEqual(listAtlasSearchHistory(profileA, "normal").map((entry) => entry.query), ["react TUTORIALS"]);
clearAtlasSearchHistory(profileA, "normal");
assert.deepEqual(listAtlasSearchHistory(profileA, "normal"), []);
assert.equal(listAtlasSearchHistory(profileA, "unrestricted").length, 1);
assert.equal(listAtlasSearchHistory(profileB, "normal").length, 1);

// Invalid input is ignored and history is capped at 50 entries.
assert.deepEqual(recordAtlasSearch(profileA, "normal", " ", 6000), []);
for (let i = 0; i < 55; i++) recordAtlasSearch(profileA, "normal", `query ${i}`, 7000 + i);
assert.equal(listAtlasSearchHistory(profileA, "normal").length, 50);
assert.equal(listAtlasSearchHistory(profileA, "normal")[0].query, "query 54");

// Corrupt storage is handled safely.
values.set("omnvid.atlas.search-history.v1.corrupt.normal", "{not-json");
assert.deepEqual(listAtlasSearchHistory("corrupt", "normal"), []);

console.log("Atlas search history: all tests passed");
