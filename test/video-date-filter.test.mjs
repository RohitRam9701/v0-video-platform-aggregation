import assert from "node:assert/strict";
import { matchesUploadDate } from "../lib/video-date-filter.ts";

const now = new Date(2027, 0, 6, 12, 0, 0); // Wednesday
const localIso = (year, month, day, hour = 12, minute = 0, second = 0) =>
  new Date(year, month, day, hour, minute, second).toISOString();

assert.equal(matchesUploadDate(undefined, "all", "", "", now), true);
assert.equal(matchesUploadDate(undefined, "today", "", "", now), false);

assert.equal(matchesUploadDate(localIso(2027, 0, 6, 9), "today", "", "", now), true);
assert.equal(matchesUploadDate(localIso(2027, 0, 5, 23), "today", "", "", now), false);
assert.equal(matchesUploadDate(localIso(2027, 0, 6, 13), "today", "", "", now), false);

assert.equal(matchesUploadDate(localIso(2027, 0, 4), "week", "", "", now), true);
assert.equal(matchesUploadDate(localIso(2027, 0, 3, 23), "week", "", "", now), false);

assert.equal(matchesUploadDate(localIso(2027, 0, 1), "month", "", "", now), true);
assert.equal(matchesUploadDate(localIso(2026, 11, 31, 23), "month", "", "", now), false);

assert.equal(matchesUploadDate(localIso(2027, 0, 1), "year", "", "", now), true);
assert.equal(matchesUploadDate(localIso(2026, 11, 31, 23), "year", "", "", now), false);

const customStart = "2027-01-06T10:15";
const customEnd = "2027-01-06T10:16";
assert.equal(matchesUploadDate(localIso(2027, 0, 6, 10, 15), "custom", customStart, customEnd, now), true);
assert.equal(matchesUploadDate(localIso(2027, 0, 6, 10, 16, 59), "custom", customStart, customEnd, now), true);
assert.equal(matchesUploadDate(localIso(2027, 0, 6, 10, 17), "custom", customStart, customEnd, now), false);
assert.equal(matchesUploadDate(localIso(2027, 0, 6, 10), "custom", customStart, "", now), false);
assert.equal(matchesUploadDate(localIso(2027, 0, 6, 10), "custom", "", customEnd, now), true);
assert.equal(matchesUploadDate(localIso(2027, 0, 6, 10), "custom", "", "", now), true);

console.log("Video upload date filter tests passed.");
