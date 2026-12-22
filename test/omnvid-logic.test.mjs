// Functional tests for the OmniVid data layer (profiles, category navigation,
// custom sections, library, adult mode, AI customization). Runs under Node
// with strip-types and an in-memory localStorage mock.
import { strict as assert } from "node:assert";
import { register } from "node:module";

// Register the "@/..." alias resolver before importing app modules.
register(new URL("./alias-loader.mjs", import.meta.url));

// --- Mock browser globals ---
const store = new Map();
const localStorageMock = {
  getItem: (key) => (store.has(key) ? store.get(key) : null),
  setItem: (key, value) => store.set(key, String(value)),
  removeItem: (key) => store.delete(key),
};
// App modules use both window.localStorage and the browser's global localStorage.
globalThis.localStorage = localStorageMock;
globalThis.window = { localStorage: localStorageMock, dispatchEvent: () => true };
// Node's test runner does not provide every browser event constructor on all
// supported versions. The store only needs the event type for dispatch.
globalThis.CustomEvent ??= class CustomEvent extends Event {
  constructor(type, options = {}) {
    super(type);
    this.detail = options.detail;
  }
};

// Store reads are gated until the app hydrates (to avoid hydration
// mismatches in the browser). The tests exercise the post-hydration data
// layer, so mark hydrated so store functions read the mocked localStorage.
const { setHydrated } = await import("@/lib/hydration");
setHydrated(true);

const {
  getAccount,
  listProfiles,
  createProfile,
  verifyProfilePin,
  setProfilePin,
  deleteProfile,
  createSection,
  updateSection,
  deleteSection,
  reorderSections,
  listSections,
  addVideoUrl,
  deleteVideoUrl,
  canManageApiKeys,
  getProfileApiConfig,
  setProfileApiKey,
  deleteProfileApiKey,
  setProfileProviderEnabled,
  setProfileProviderDisabled,
  listProfileApiKeys,
  listCustomPlatforms,
  addCustomPlatform,
  deleteCustomPlatform,
  createChannel,
  listChannels,
  getActiveChannel,
  updateChannel,
  setActiveChannel,
} = await import("@/lib/profile-store");
const { createCommunityChannel, listCommunityChannels, setActiveCommunityChannel, getActiveCommunityChannelId } = await import("@/lib/community-channel");
const {
  CATEGORIES,
  getCategories,
  getCustomCategories,
  addCustomCategory,
  addCustomSubcategory,
  addCustomTopic,
  removeCustomCategory,
  resolveCategory,
  categoryById,
  CAREER_FIELDS,
} = await import("@/lib/categories");

const { runWithEnv, getEnv, hasEnv } = await import("@/lib/aggregator/env-override");
const { kindFor } = await import("@/lib/aggregator/utils");
const { requireEnv } = await import("@/lib/aggregator/providers/base");

const {
  saveVideo,
  isSaved,
  toggleSave,
  createCollection,
  addToCollection,
  createPlaylist,
  addToPlaylist,
  createNote,
  listNotes,
  toggleFollowPlatform,
  listFollowed,
  toggleFollowChannel,
  listFollowedChannels,
  recordWatch,
  listHistory,
  recordSearch,
  listSearchHistory,
  recommendations,
} = await import("@/lib/library");

const { blockChannel, isChannelBlocked } = await import("@/lib/channel-moderation");
const { addVideoComment, listVideoComments } = await import("@/lib/video-comments");
const { suggestCustomizations, generateFromPrompt } = await import("@/lib/ai-customize");

const { canEmbed, resolveEmbedSrc, isDirectVideo, directVideoMime } = await import("@/lib/media");

const {
  ageOn,
  enableAdultMode,
  verifyAdultPin,
  disableAdultMode,
  lockAdultMode,
  isAdultEligible,
  isAdultUnlocked,
  getAdultStatus,
} = await import("@/lib/adult-mode");
const { validAdultSites, ADULT_SITES, adultSiteType, ADULT_SITE_TYPES } = await import("@/lib/adult-sites");
const { ADULT_CATEGORIES, ADULT_CATEGORY_ALL, adultCategoryById, isAdultCategory, adultSubcategoryById, adultSubcategoriesOf, isAdultSubcategory } = await import("@/lib/adult-categories");
const { filterSitesByCategory, videoAdultSites, adultSiteById } = await import("@/lib/adult-sites");
const { buildIdRegex } = await import("@/lib/adult-sites");
const { scrapeHtml } = await import("@/lib/aggregator/providers/adult-tube");
const { resolveVideoFromUrl } = await import("@/lib/adult-sites");
const { ADULT_PROVIDERS } = await import("@/lib/aggregator/adult-providers");
const { listProviderStatus } = await import("@/lib/aggregator/aggregate");
const { rankSearchResults, scoreRelevance, tokenize, normalizeSearchMetadata } = await import("@/lib/aggregator/search");
const { platformById } = await import("@/lib/platforms");
const { redditProvider, redditEmbedUrl, REDDIT_EMBED_NOTE } = await import("@/lib/aggregator/providers/reddit");
const { thumbUrl } = await import("@/lib/aggregator/providers/peertube");
const { normalizePic, bilibiliProvider } = await import("@/lib/aggregator/providers/bilibili");
const { odyseeEmbedUrl } = await import("@/lib/aggregator/providers/odysee");
const { dailymotionEmbedUrl, dailymotionProvider } = await import("@/lib/aggregator/providers/dailymotion");
const { tiktokEmbedUrl, tiktokProvider } = await import("@/lib/aggregator/providers/tiktok");
const { instagramEmbedUrl, instagramProvider } = await import("@/lib/aggregator/providers/instagram");
const { niconicoProvider } = await import("@/lib/aggregator/providers/niconico");
const {
  normalizeTags,
  parseSrt,
  formatTimecode,
  listNativeVideos,
  getNativeVideo,
  incrementViews,
  toggleLike,
  addComment,
  deleteComment,
  nativeVideosToMediaItems,
  MODE_PLATFORM_ID,
} = await import("@/lib/native-videos");
const {
  listStorageProviders,
  getProvider,
  getActiveProviderId,
  setActiveProvider,
  getProviderValues,
  setProviderValues,
  getActiveProvider,
} = await import("@/lib/native-storage/registry");
const { PROVIDERS: NORMAL_PROVIDERS } = await import("@/lib/aggregator/providers");

let passed = 0;
let failed = 0;
function test(name, fn) {
  try {
    fn();
    console.log(`  ✓ ${name}`);
    passed++;
  } catch (error) {
    console.error(`  ✗ ${name}`);
    console.error("    " + (error?.message ?? error));
    failed++;
  }
}
async function testAsync(name, fn) {
  try {
    await fn();
    console.log(`  ✓ ${name}`);
    passed++;
  } catch (error) {
    console.error(`  ✗ ${name}`);
    console.error("    " + (error?.message ?? error));
    failed++;
  }
}

console.log("Category navigation");
test("There are 26 built-in subject categories", () => {
  // Animation's 5 dimensions are merged into ONE Animation category (was 30
  // before the merge; 30 - 4 standalone animation categories = 26).
  assert.equal(CATEGORIES.length, 26);
});
test("The new industry categories are present", () => {
  const ids = CATEGORIES.map((c) => c.id);
  for (const id of [
    "agriculture-farming",
    "construction-infrastructure",
    "manufacturing-industry",
    "transportation-logistics",
    "healthcare-medicine",
    "retail-commerce",
    "government-public-services",
    "careers-jobs-occupations",
  ]) {
    assert.ok(ids.includes(id), `${id} category exists`);
  }
});
test("Careers, Jobs & Occupations has industries as subcategories with occupation topics", () => {
  const careers = categoryById("careers-jobs-occupations");
  assert.ok(careers, "careers category exists");
  assert.ok(careers.subcategories.length >= 30, "careers has 30+ industry subcategories");
  const agri = careers.subcategories.find((s) => s.name === "Agriculture & Farming");
  assert.ok(agri, "Agriculture & Farming subcategory exists");
  assert.ok(agri.topics.some((t) => t.name === "Farmer"), "Farmer occupation is a topic");
  assert.ok(agri.topics.some((t) => t.name === "Agricultural Engineer"), "Agricultural Engineer is a topic");
});
test("Specialised career fields include collar classification and filters", () => {
  assert.ok(CAREER_FIELDS.length >= 4, "at least 4 field groups");
  const collar = CAREER_FIELDS.find((g) => g.id === "collar");
  assert.ok(collar, "collar group exists");
  const ids = collar.options.map((o) => o.id);
  for (const id of ["blue-collar", "white-collar", "pink-collar", "green-collar"]) {
    assert.ok(ids.includes(id), `${id} collar option exists`);
  }
});
test("Each category has a unique id, name, icon, color and subcategories", () => {
  for (const category of CATEGORIES) {
    assert.ok(category.name, `${category.id} has a name`);
    assert.ok(category.icon, `${category.id} has an icon`);
    assert.ok(category.color, `${category.id} has a color`);
    assert.ok(Array.isArray(category.subcategories), `${category.id} has subcategories`);
  }
});
test("Category ids are unique", () => {
  const ids = CATEGORIES.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length, "no duplicate category ids");
});
test("Every subcategory has a unique id within its category and lists topics", () => {
  for (const category of CATEGORIES) {
    const subIds = category.subcategories.map((s) => s.id);
    assert.equal(new Set(subIds).size, subIds.length, `no duplicate subcategory ids in ${category.id}`);
    for (const sub of category.subcategories) {
      assert.ok(Array.isArray(sub.topics), `${sub.name} has topics`);
    }
  }
});
test("categoryById resolves a built-in category", () => {
  assert.equal(categoryById("education-learning")?.name, "Education & Learning");
});

test("Animation is ONE category with five subcategory dimensions", () => {
  const cat = categoryById("animation");
  assert.ok(cat, "animation category exists");
  assert.equal(cat.subcategories.length, 5, "animation has exactly 5 subcategory dimensions");
  const names = cat.subcategories.map((s) => s.name);
  for (const dim of ["Animation by Origin", "Animation Technique", "Animation Content", "Animation Genre", "Animation Format"]) {
    assert.ok(names.includes(dim), `${dim} subcategory exists`);
  }
  for (const sub of cat.subcategories) {
    assert.ok(Array.isArray(sub.topics) && sub.topics.length > 0, `${sub.name} has related terms`);
    for (const topic of sub.topics) {
      assert.ok(Array.isArray(topic.subRelatedTerms), `${sub.name}/${topic.name} has subRelatedTerms`);
    }
  }
  // The 5 old separate category ids no longer exist.
  for (const oldId of ["animation-technique", "animation-content", "animation-genre", "animation-format"]) {
    assert.equal(categoryById(oldId), undefined, `${oldId} is merged into Animation`);
  }
});

test("Animation by Origin includes Japanese Animation (Anime) and other regions", () => {
  const cat = categoryById("animation");
  const origin = cat.subcategories.find((s) => s.name === "Animation by Origin");
  assert.ok(origin, "Animation by Origin subcategory exists");
  const names = origin.topics.map((t) => t.name);
  assert.ok(names.includes("Japanese Animation (Anime)"));
  assert.ok(names.includes("Chinese Animation (Donghua)"));
  assert.ok(names.includes("Korean Animation (Aeni)"));
  assert.ok(names.includes("Western Animation (Cartoons)"));
});

test("Animation Technique topics include 2D, 3D CGI and Stop Motion", () => {
  const cat = categoryById("animation");
  const tech = cat.subcategories.find((s) => s.name === "Animation Technique");
  assert.ok(tech, "Animation Technique subcategory exists");
  const names = tech.topics.map((t) => t.name);
  for (const t of ["Traditional 2D", "3D CGI", "Stop Motion", "Rotoscoping"]) {
    assert.ok(names.includes(t), `${t} technique present`);
  }
});

test("Animation Genre topics include action, fantasy, mecha and isekai", () => {
  const cat = categoryById("animation");
  const genre = cat.subcategories.find((s) => s.name === "Animation Genre");
  assert.ok(genre, "Animation Genre subcategory exists");
  const names = genre.topics.map((t) => t.name);
  for (const g of ["Action", "Fantasy", "Mecha", "Isekai", "Slice of Life"]) {
    assert.ok(names.includes(g), `${g} genre present`);
  }
});

test("Animation Format topics include OVA, ONA and Feature Film", () => {
  const cat = categoryById("animation");
  const fmt = cat.subcategories.find((s) => s.name === "Animation Format");
  assert.ok(fmt, "Animation Format subcategory exists");
  const names = fmt.topics.map((t) => t.name);
  for (const f of ["Animated Feature Film", "OVA", "ONA", "Animated Music Video"]) {
    assert.ok(names.includes(f), `${f} format present`);
  }
});

test("Every topic carries sub-related terms (4-level hierarchy)", () => {
  for (const category of CATEGORIES) {
    for (const sub of category.subcategories) {
      for (const topic of sub.topics) {
        assert.ok(Array.isArray(topic.subRelatedTerms), `${category.id}/${sub.name}/${topic.name} has subRelatedTerms array`);
      }
    }
  }
});

console.log("\nAccount & profiles");
test("Seeded account has one owner profile", () => {
  const account = getAccount();
  assert.equal(account.profiles.length, 1);
  assert.equal(account.ownerProfileId, account.profiles[0].id);
});
await testAsync("Create profile with PIN, verify PIN", async () => {
  const owner = getAccount().ownerProfileId;
  const profile = await createProfile(owner, { name: "Alex", avatar: "🐱", pin: "1234" });
  assert.ok(profile.id);
  assert.equal(profile.isChild, false);
  assert.equal(await verifyProfilePin(profile.id, "1234"), true);
  assert.equal(await verifyProfilePin(profile.id, "9999"), false);
});
await testAsync("Create child profile", async () => {
  const owner = getAccount().ownerProfileId;
  const child = await createProfile(owner, { name: "Kid", avatar: "🐸", isChild: true });
  assert.equal(child.isChild, true);
});
await testAsync("Owner can set/change/clear PIN", async () => {
  const profiles = listProfiles();
  const target = profiles.find((p) => p.name === "Alex");
  await setProfilePin(target.id, "5678");
  assert.equal(await verifyProfilePin(target.id, "5678"), true);
  assert.equal(await verifyProfilePin(target.id, "1234"), false);
  await setProfilePin(target.id, null);
  // No PIN -> any input verifies (owner path).
  assert.equal(await verifyProfilePin(target.id, "anything"), true);
});
await testAsync("Non-owner cannot create profiles", async () => {
  const profiles = listProfiles();
  const nonOwner = profiles.find((p) => p.name === "Alex");
  await assert.rejects(
    () => createProfile(nonOwner.id, { name: "X", avatar: "👤" }),
    /account owner/i,
  );
});
test("Owner profile cannot be deleted", () => {
  const owner = getAccount().ownerProfileId;
  assert.throws(() => deleteProfile(owner), /cannot be deleted/i);
});
await testAsync("Child profile can be deleted", async () => {
  const before = listProfiles().length;
  const child = listProfiles().find((p) => p.name === "Kid");
  deleteProfile(child.id);
  assert.equal(listProfiles().length, before - 1);
});

console.log("\nChannels (mode-separated, no crossover)");
test("Normal and adult channels are separate — no name overlap", () => {
  const owner = getAccount().ownerProfileId;
  // A user sets a real channel name in normal mode.
  const normal = createChannel(owner, "My Real Channel", "normal");
  assert.equal(normal.name, "My Real Channel");
  assert.equal(getActiveChannel(owner, "normal")?.name, "My Real Channel");

  // That channel must NOT appear in adult mode — the name is never exposed.
  const adult = listChannels(owner, "adult");
  assert.ok(
    !adult.some((c) => c.name === "My Real Channel"),
    "normal-mode channel name must not leak into adult mode",
  );
  assert.ok(
    !adult.some((c) => c.id === normal.id),
    "normal-mode channel id must not exist in adult mode",
  );

  // Renaming the normal channel does not touch adult.
  updateChannel(owner, normal.id, "Brand New Name", "normal");
  assert.equal(getActiveChannel(owner, "normal")?.name, "Brand New Name");
  const adultAfter = listChannels(owner, "adult");
  assert.ok(
    !adultAfter.some((c) => c.name === "Brand New Name"),
    "renamed normal channel must still not appear in adult",
  );
});
test("Channel switching remains independent between Normal and Adult modes", () => {
  const owner = getAccount().ownerProfileId;
  const normalChannels = listChannels(owner, "normal");
  const adultChannels = listChannels(owner, "adult");
  assert.ok(normalChannels.length > 0 && adultChannels.length > 0);
  const normalId = normalChannels[0].id;
  const adultId = adultChannels[0].id;
  setActiveChannel(owner, normalId, "normal");
  setActiveChannel(owner, adultId, "adult");
  setActiveChannel(owner, normalChannels[normalChannels.length - 1].id, "normal");
  assert.equal(getActiveChannel(owner, "adult")?.id, adultId, "adult active unchanged");
});

await testAsync("Personal channel free limit is three per profile across modes", async () => {
  const owner = getAccount().ownerProfileId;
  const profile = await createProfile(owner, { name: "Personal Limit Test", avatar: "🦊", isChild: false });
  const initial = listChannels(profile.id, "normal").length + listChannels(profile.id, "adult").length;
  assert.equal(initial, 2, "new profile starts with two mode-specific Personal channels");
  createChannel(profile.id, "Third Personal", "normal");
  assert.equal(listChannels(profile.id, "normal").length + listChannels(profile.id, "adult").length, 3);
  assert.throws(() => createChannel(profile.id, "Fourth Personal", "adult"), /3 free Personal channel limit/i);
  assert.equal(listChannels(owner, "normal").length + listChannels(owner, "adult").length, 3, "another profile's allowance is unchanged");
  deleteProfile(profile.id);
});

await testAsync("Community channels have a separate two-channel allowance per profile", async () => {
  const owner = getAccount().ownerProfileId;
  const profile = await createProfile(owner, { name: "Community Limit Test", avatar: "🐼", isChild: false });
  assert.equal(listCommunityChannels(profile.id, "normal").length + listCommunityChannels(profile.id, "adult").length, 0);
  const first = createCommunityChannel(profile.id, "Community One", "normal");
  const second = createCommunityChannel(profile.id, "Community Two", "adult");
  assert.equal(listCommunityChannels(profile.id, "normal").length + listCommunityChannels(profile.id, "adult").length, 2);
  assert.throws(() => createCommunityChannel(profile.id, "Community Three", "normal"), /2 free Community channel limit/i);
  setActiveCommunityChannel(profile.id, first.channelId, "normal");
  setActiveCommunityChannel(profile.id, second.channelId, "adult");
  assert.equal(getActiveCommunityChannelId(profile.id, "normal"), first.channelId);
  assert.equal(getActiveCommunityChannelId(profile.id, "adult"), second.channelId);
  assert.equal(listChannels(profile.id, "normal").length + listChannels(profile.id, "adult").length, 2, "Community creation does not create Personal channels");
  deleteProfile(profile.id);
});

console.log("\nCustom sections & video URLs (profile-level)");
test("Create / update / reorder / delete sections", () => {
  const owner = getAccount().ownerProfileId;
  const a = createSection(owner, { name: "Math", icon: "Star" });
  const b = createSection(owner, { name: "Science", icon: "BookOpen" });
  assert.ok(a.id && b.id);
  updateSection(owner, a.id, { description: "Math videos" });
  reorderSections(owner, [b.id, a.id]);
  deleteSection(owner, b.id);
  const remaining = listProfiles().find((p) => p.id === owner).sections;
  assert.equal(remaining.length, 1);
  assert.equal(remaining[0].id, a.id);
});
test("Add video URL with dedup and delete", () => {
  const owner = getAccount().ownerProfileId;
  const section = listSections(owner)[0];
  addVideoUrl(owner, section.id, { url: "https://youtu.be/abc", title: "Intro", tags: [] });
  assert.throws(
    () => addVideoUrl(owner, section.id, { url: "https://youtu.be/abc", title: "Dup", tags: [] }),
    /already in the section/i,
  );
  const video = listSections(owner)[0].videoUrls[0];
  deleteVideoUrl(owner, section.id, video.id);
  assert.equal(listSections(owner)[0].videoUrls.length, 0);
});

console.log("\nCustom categories");
test("Add custom category, subcategory and topic", () => {
  const owner = getAccount().ownerProfileId;
  const category = addCustomCategory(owner, "My Hobbies");
  assert.ok(category.id);
  assert.ok(getCustomCategories(owner).some((c) => c.id === category.id));
  const sub = addCustomSubcategory(owner, category.id, "Woodworking");
  assert.ok(sub.id);
  addCustomTopic(owner, category.id, sub.id, "Joinery");
  const found = getCategories(owner).find((c) => c.id === category.id);
  assert.ok(found?.subcategories[0].topics.some((t) => t.name === "Joinery"));
});
test("Duplicate custom category name is rejected", () => {
  const owner = getAccount().ownerProfileId;
  assert.throws(() => addCustomCategory(owner, "Education & Learning"), /already exists/i);
});
test("resolveCategory finds built-in and custom categories", () => {
  const owner = getAccount().ownerProfileId;
  assert.ok(resolveCategory(owner, "education-learning"));
  const custom = addCustomCategory(owner, "My Custom Subject");
  assert.ok(resolveCategory(owner, custom.id));
  removeCustomCategory(owner, custom.id);
  assert.ok(!getCustomCategories(owner).some((c) => c.id === custom.id));
});

console.log("\nAdult Mode (global, profile-scoped)");
test("Adult eligibility is non-child only (not workspace-bound)", () => {
  const owner = listProfiles().find((p) => p.name === "Alex") ?? listProfiles()[0];
  assert.equal(isAdultEligible(owner.id), true);
});
await testAsync("Enable Adult Mode requires 18+ DOB and a PIN", async () => {
  const owner = listProfiles().find((p) => p.name === "Alex") ?? listProfiles()[0];
  // Under 18 is rejected.
  await assert.rejects(() => enableAdultMode(owner.id, "2015-01-01", "1234"), /18/i);
  // Bad PIN is rejected.
  await assert.rejects(() => enableAdultMode(owner.id, "1990-01-01", "ab"), /4-8 digits/i);
  // Valid enables.
  await enableAdultMode(owner.id, "1990-01-01", "1234");
  assert.equal(getAdultStatus(owner.id).enabled, true);
  // Wrong unlock PIN is rejected.
  await assert.rejects(() => verifyAdultPin(owner.id, "9999"), /Wrong PIN/i);
  // Correct unlock PIN works.
  await verifyAdultPin(owner.id, "1234");
  assert.equal(isAdultUnlocked(owner.id), true);
  // Disable keeps credentials.
  disableAdultMode(owner.id);
  assert.equal(getAdultStatus(owner.id).enabled, false);
});

console.log("\nWorkspace → profile-level migration");
await testAsync("Legacy workspace profiles migrate to profile-level sections", async () => {
  const owner = getAccount().ownerProfileId;
  // Create a fresh profile, then rewrite only its record with legacy
  // per-workspace data (simulating a pre-migration profile).
  const fresh = await createProfile(owner, { name: "Legacy", avatar: "🦉" });
  const account = getAccount();
  const target = account.profiles.find((p) => p.id === fresh.id);
  target.workspaces = {
    activated: ["education", "entertainment"],
    categories: { education: [], entertainment: [] },
    sections: {
      education: [{ id: "sec_1", name: "Math", icon: "Star", tags: [], categoryIds: [], videoUrls: [{ id: "v1", url: "https://youtu.be/a", title: "A", tags: [] }], order: 0 }],
      entertainment: [{ id: "sec_2", name: "Movies", icon: "Clapperboard", tags: [], categoryIds: [], videoUrls: [], order: 0 }],
    },
    adultModeEnabled: false,
  };
  delete target.sections;
  window.localStorage.setItem("omnvid.account.v1", JSON.stringify(account));

  const migrated = listProfiles().find((p) => p.id === fresh.id);
  // Workspaces field is gone.
  assert.ok(!("workspaces" in migrated));
  // Sections are flattened to profile-level, preserving video URLs.
  assert.equal(migrated.sections.length, 2);
  const math = migrated.sections.find((s) => s.name === "Math");
  assert.ok(math);
  assert.equal(math.videoUrls.length, 1);
  assert.equal(math.videoUrls[0].url, "https://youtu.be/a");
});

console.log("\nLibrary");
test("Save / unsave / toggle save", () => {
  const owner = getAccount().ownerProfileId;
  const item = { id: "yt:1", platformId: "youtube", title: "T", creator: "C", url: "u", isLive: false, kind: "long" };
  saveVideo(owner, item);
  assert.equal(isSaved(owner, "yt:1"), true);
  toggleSave(owner, item);
  assert.equal(isSaved(owner, "yt:1"), false);
});
test("Collections and playlists", () => {
  const owner = getAccount().ownerProfileId;
  const col = createCollection(owner, "React", "courses");
  addToCollection(owner, col.id, "yt:1");
  assert.equal(listProfiles().length >= 1, true);
  const pl = createPlaylist(owner, col.id, "Watch later");
  addToPlaylist(owner, pl.id, "yt:1");
});
test("Notes, history, search history, followed platforms", () => {
  const owner = getAccount().ownerProfileId;
  createNote(owner, "yt:1", "Title", "note body");
  assert.equal(listNotes(owner).length >= 1, true);
  recordWatch(owner, { id: "yt:1", platformId: "youtube", title: "Title", creator: "C", url: "u", isLive: false, kind: "long" }, 30);
  assert.equal(listHistory(owner).length >= 1, true);
  recordSearch(owner, "react tutorial");
  assert.equal(listSearchHistory(owner).some((s) => s.query === "react tutorial"), true);
  assert.equal(toggleFollowPlatform(owner, "youtube"), true);
  assert.equal(toggleFollowPlatform(owner, "youtube"), false);
});
test("Channel moderation and comments are isolated by content mode", () => {
  const owner = getAccount().ownerProfileId;
  blockChannel("Normal Only Creator", "normal");
  assert.equal(isChannelBlocked("Normal Only Creator", "normal"), true);
  assert.equal(isChannelBlocked("Normal Only Creator", "adult"), false);
  addVideoComment(owner, "shared-video-id", "Normal comment", "normal");
  addVideoComment(owner, "shared-video-id", "Unrestricted comment", "adult");
  assert.deepEqual(listVideoComments(owner, "shared-video-id", "normal").map((comment) => comment.content), ["Normal comment"]);
  assert.deepEqual(listVideoComments(owner, "shared-video-id", "adult").map((comment) => comment.content), ["Unrestricted comment"]);
});
test("Normal and Unrestricted follow data stays isolated", () => {
  const owner = getAccount().ownerProfileId;
  toggleFollowPlatform(owner, "youtube", "normal");
  toggleFollowPlatform(owner, "dailymotion", "adult");
  assert.deepEqual(listFollowed(owner, "normal"), ["youtube"]);
  assert.deepEqual(listFollowed(owner, "adult"), ["dailymotion"]);
  toggleFollowChannel(owner, "Normal Creator", "normal");
  toggleFollowChannel(owner, "Unrestricted Creator", "adult");
  assert.deepEqual(listFollowedChannels(owner, "normal"), ["Normal Creator"]);
  assert.deepEqual(listFollowedChannels(owner, "adult"), ["Unrestricted Creator"]);
});
test("Recommendation history and saved signals are isolated by mode", () => {
  const owner = getAccount().ownerProfileId;
  const item = { id: "mode-private-item", platformId: "youtube", title: "Private", creator: "", url: "u", isLive: false, kind: "long" };
  saveVideo(owner, item, "normal");
  assert.equal(recommendations(owner, [item], [], "normal").length, 0);
  assert.equal(recommendations(owner, [item], [], "adult").length, 1);
});
test("Recommendations are scored and exclude saved", () => {
  const owner = getAccount().ownerProfileId;
  const pool = [
    { id: "a", platformId: "youtube", title: "A", creator: "", url: "u", isLive: false, kind: "long", views: 100 },
    { id: "b", platformId: "dailymotion", title: "B", creator: "", url: "u", isLive: false, kind: "long", views: 5 },
  ];
  const recs = recommendations(owner, pool, ["youtube"]);
  assert.ok(recs.length <= 2);
  assert.equal(recs[0].id, "a", "followed platform ranks first");
});

console.log("\nAI customization (global persona)");
test("Suggestions are produced and include sections/actions", () => {
  const owner = listProfiles().find((p) => p.name === "Alex") ?? listProfiles()[0];
  const profile = listProfiles().find((p) => p.id === owner.id);
  const suggestions = suggestCustomizations(profile);
  assert.ok(suggestions.length > 0);
  assert.ok(suggestions.some((s) => s.kind === "category" || s.kind === "section"));
});
test("Natural-language prompt maps to actions", () => {
  const owner = listProfiles().find((p) => p.name === "Alex") ?? listProfiles()[0];
  const profile = listProfiles().find((p) => p.id === owner.id);
  const fromSection = generateFromPrompt(profile, "create a section called Math");
  assert.ok(fromSection.some((s) => s.kind === "section"));
  const fromReset = generateFromPrompt(profile, "reset this profile");
  assert.ok(fromReset.some((s) => s.kind === "reset"));
});

console.log("\nProvider API keys (per-profile)");
test("canManageApiKeys: false for child, true for non-child", () => {
  const owner = listProfiles().find((p) => p.name === "Alex") ?? listProfiles()[0];
  const nonChild = listProfiles().find((p) => p.id === owner.id);
  assert.equal(canManageApiKeys(nonChild), true);
  assert.equal(canManageApiKeys({ isChild: true }), false);
});
// --- Data-loss regression: pre-hydration reads must NOT overwrite real data ---
// Before the fix, the seed builder saved internally, so the pre-hydration
// first render (isHydrated() === false) overwrote the user's persisted
// account with a blank seed, losing channels / API keys / enabled providers.
test("Pre-hydration getAccount() does not overwrite persisted data", () => {
  // Seed a real account with a custom channel name into localStorage.
  const owner = getAccount().ownerProfileId;
  updateChannel(owner, getActiveChannel(owner, "normal").id, "My Real Channel");
  const beforeRaw = store.get("omnvid.account.v1");
  assert.ok(beforeRaw, "account persisted before hydration toggle");

  // Simulate the pre-hydration first render: not hydrated.
  setHydrated(false);
  const seeded = getAccount(); // must return a seed WITHOUT saving
  setHydrated(true);

  // The persisted data must be untouched.
  const afterRaw = store.get("omnvid.account.v1");
  assert.equal(afterRaw, beforeRaw, "pre-hydration read did not overwrite localStorage");

  // And the real channel name survived.
  const restored = getAccount().profiles.find((p) => p.id === owner);
  const channel = restored.normalChannels.find((c) => c.id === restored.normalActiveChannelId);
  assert.equal(channel?.name, "My Real Channel");
});

await testAsync("Child profiles cannot set API keys (enforced)", async () => {
  const owner = getAccount().ownerProfileId;
  const child = await createProfile(owner, { name: "Little", avatar: "🐰", isChild: true });
  assert.throws(() => setProfileApiKey(child.id, "youtube", "KEY"), /Child profiles cannot/i);
  assert.throws(() => setProfileProviderEnabled(child.id, "youtube", true), /Child profiles cannot/i);
});
test("Set API key stores it by env-var name; provider access defaults ON", () => {
  const owner = listProfiles().find((p) => p.name === "Alex") ?? listProfiles()[0];
  setProfileApiKey(owner.id, "youtube", "YOUTUBE_API_KEY", "YT_KEY_123");
  const config = getProfileApiConfig(owner.id);
  assert.equal(config.keys.YOUTUBE_API_KEY, "YT_KEY_123");
  // Deny-list: empty disabled list means the provider is ON by default.
  assert.equal(config.disabledProviders.includes("youtube"), false);
});
test("Delete API key removes it by env-var name", () => {
  const owner = listProfiles().find((p) => p.name === "Alex") ?? listProfiles()[0];
  deleteProfileApiKey(owner.id, "YOUTUBE_API_KEY");
  const config = getProfileApiConfig(owner.id);
  assert.equal(config.keys.YOUTUBE_API_KEY, undefined);
});
test("Provider accessibility can be toggled independently (deny-list)", () => {
  const owner = listProfiles().find((p) => p.name === "Alex") ?? listProfiles()[0];
  setProfileApiKey(owner.id, "vimeo", "VIMEO_ACCESS_TOKEN", "V_KEY");
  // Turn access OFF -> provider lands in the disabled (deny-list) set.
  setProfileProviderDisabled(owner.id, "vimeo", true);
  let config = getProfileApiConfig(owner.id);
  assert.equal(config.disabledProviders.includes("vimeo"), true);
  assert.equal(config.keys.VIMEO_ACCESS_TOKEN, "V_KEY"); // key retained but provider disabled
  // Turn access back ON -> removed from the disabled set.
  setProfileProviderDisabled(owner.id, "vimeo", false);
  config = getProfileApiConfig(owner.id);
  assert.equal(config.disabledProviders.includes("vimeo"), false);
});
test("Multi-env provider stores each required value", () => {
  const owner = listProfiles().find((p) => p.name === "Alex") ?? listProfiles()[0];
  setProfileApiKey(owner.id, "reddit", "REDDIT_CLIENT_ID", "RID");
  setProfileApiKey(owner.id, "reddit", "REDDIT_CLIENT_SECRET", "RSEC");
  const config = getProfileApiConfig(owner.id);
  assert.equal(config.keys.REDDIT_CLIENT_ID, "RID");
  assert.equal(config.keys.REDDIT_CLIENT_SECRET, "RSEC");
  assert.equal(config.disabledProviders.includes("reddit"), false);
});
test("listProfileApiKeys returns env-var entries", () => {
  const owner = listProfiles().find((p) => p.name === "Alex") ?? listProfiles()[0];
  setProfileApiKey(owner.id, "twitch", "TWITCH_CLIENT_ID", "T_KEY");
  const summary = listProfileApiKeys(owner.id);
  const twitchEntry = summary.find((entry) => entry.envVar === "TWITCH_CLIENT_ID");
  assert.ok(twitchEntry, "twitch value appears in summary");
  assert.equal(twitchEntry.value, "T_KEY");
});
test("Each profile has an independent key set", () => {
  const owner = getAccount().ownerProfileId;
  const alex = listProfiles().find((p) => p.name === "Alex");
  setProfileApiKey(alex.id, "youtube", "YOUTUBE_API_KEY", "ALEX_KEY");
  setProfileApiKey(owner, "youtube", "YOUTUBE_API_KEY", "OWNER_KEY");
  assert.equal(getProfileApiConfig(alex.id).keys.YOUTUBE_API_KEY, "ALEX_KEY");
  assert.equal(getProfileApiConfig(owner).keys.YOUTUBE_API_KEY, "OWNER_KEY");
});

console.log("\nEnv override (per-profile keys injection)");
test("runWithEnv overrides getEnv/hasEnv for the scope", () => {
  assert.equal(getEnv("YOUTUBE_API_KEY"), undefined);
  assert.equal(hasEnv("YOUTUBE_API_KEY"), false);
  const result = runWithEnv({ YOUTUBE_API_KEY: "OVERRIDE" }, () => {
    assert.equal(getEnv("YOUTUBE_API_KEY"), "OVERRIDE");
    assert.equal(hasEnv("YOUTUBE_API_KEY"), true);
    return "done";
  });
  assert.equal(result, "done");
  // Override does not leak outside the scope.
  assert.equal(getEnv("YOUTUBE_API_KEY"), undefined);
});
test("requireEnv throws when unset, returns override when set", () => {
  assert.throws(() => requireEnv("YOUTUBE_API_KEY"), /not set/i);
  const value = runWithEnv({ YOUTUBE_API_KEY: "REQ_OVERRIDE" }, () =>
    requireEnv("YOUTUBE_API_KEY"),
  );
  assert.equal(value, "REQ_OVERRIDE");
});

console.log("\nInbuilt video player (playback-mode logic)");
test("isDirectVideo detects direct/uploaded video files", () => {
  assert.equal(isDirectVideo("https://cdn.example.com/clip.mp4"), true);
  assert.equal(isDirectVideo("https://cdn.example.com/clip.webm?token=abc"), true);
  assert.equal(isDirectVideo("https://cdn.example.com/clip.mkv#t=10"), true);
  assert.equal(isDirectVideo("https://www.youtube.com/watch?v=ID"), false);
  assert.equal(isDirectVideo("https://vimeo.com/12345"), false);
  assert.equal(isDirectVideo("https://example.com/page.html"), false);
});
test("directVideoMime maps known extensions", () => {
  assert.equal(directVideoMime("https://cdn.example.com/a.mp4"), "video/mp4");
  assert.equal(directVideoMime("https://cdn.example.com/a.webm"), "video/webm");
  assert.equal(directVideoMime("https://cdn.example.com/a.ogg"), "video/ogg");
  assert.equal(directVideoMime("https://www.youtube.com/watch?v=ID"), undefined);
});
test("canEmbed reflects embedUrl and twitchChannel", () => {
  assert.equal(canEmbed({ embedUrl: "https://www.youtube.com/embed/ID" }), true);
  assert.equal(canEmbed({ twitchChannel: "somechannel" }), true);
  assert.equal(canEmbed({ url: "https://example.com/v" }), false);
});
test("resolveEmbedSrc builds Twitch player with channel and parent host", () => {
  const src = resolveEmbedSrc(
    { id: "t1", platformId: "twitch", twitchChannel: "streamer" },
    "omnivid.example.app",
  );
  assert.match(src, /^https:\/\/player\.twitch\.tv\/\?/);
  assert.match(src, /channel=streamer/);
  assert.match(src, /parent=omnivid\.example\.app/);
});
test("resolveEmbedSrc passes through provider embed URL", () => {
  const src = resolveEmbedSrc(
    { id: "v1", platformId: "youtube", embedUrl: "https://www.youtube.com/embed/VIDEO" },
    "omnivid.example.app",
  );
  assert.equal(src, "https://www.youtube.com/embed/VIDEO");
});
test("resolveEmbedSrc returns undefined when provider disallows embedding", () => {
  const src = resolveEmbedSrc(
    { id: "r1", platformId: "reddit", url: "https://reddit.com/r/x/comments/1" },
    "omnivid.example.app",
  );
  assert.equal(src, undefined);
});

console.log("\nSeparate Adult Mode (DOB + PIN, gated)");
test("ageOn computes age and rejects invalid/over-range", () => {
  const now = new Date();
  const age = ageOn("2000-01-01");
  assert.ok(age >= 18, "an adult DOB yields an age >= 18");
  assert.ok(age === now.getFullYear() - 2000 || age === now.getFullYear() - 2001, "age matches calendar");
  assert.ok(ageOn("2010-01-01") < 18);
  assert.equal(ageOn("not-a-date"), null);
  assert.equal(ageOn("2000-13-40"), null);
});
await testAsync("isAdultEligible: true for adults, false for children", async () => {
  const owner = getAccount().ownerProfileId;
  const child = await createProfile(owner, { name: "AdultTestKid", avatar: "🐸", isChild: true });
  try {
    assert.equal(isAdultEligible(owner), true);
    assert.equal(isAdultEligible(child.id), false);
  } finally {
    deleteProfile(child.id);
  }
});
await testAsync("enableAdultMode enforces eligibility, age, and PIN format", async () => {
  const owner = getAccount().ownerProfileId;
  const child = await createProfile(owner, { name: "AdultTestKid2", avatar: "🐸", isChild: true });
  try {
    await assert.rejects(enableAdultMode(child.id, "1990-01-01", "1234"), /non-child/);
    await assert.rejects(enableAdultMode(owner, "2015-01-01", "1234"), /18 or older/);
    await assert.rejects(enableAdultMode(owner, "1990-01-01", "12"), /4-8 digits/);
    await enableAdultMode(owner, "1990-01-01", "1234");
    const st = getAdultStatus(owner);
    assert.equal(st.enabled, true);
    assert.equal(st.unlocked, false);
  } finally {
    deleteProfile(child.id);
  }
});
await testAsync("verifyAdultPin unlocks on correct PIN and locks after 5 wrong", async () => {
  const owner = getAccount().ownerProfileId;
  await enableAdultMode(owner, "1990-01-01", "4321");
  await verifyAdultPin(owner, "4321");
  assert.equal(isAdultUnlocked(owner), true);
  lockAdultMode(owner);
  assert.equal(isAdultUnlocked(owner), false);
  for (let i = 0; i < 5; i++) {
    await assert.rejects(verifyAdultPin(owner, "0000"), /Wrong PIN|Too many/);
  }
  const st = getAdultStatus(owner);
  assert.ok(st.lockedUntil, "locked after 5 failed attempts");
});
test("disableAdultMode clears the config", () => {
  const owner = getAccount().ownerProfileId;
  disableAdultMode(owner);
  assert.equal(getAdultStatus(owner).enabled, false);
  assert.equal(isAdultUnlocked(owner), false);
});
test("Unrestricted sources use seven relevant video-provider classifications", () => {
  assert.deepEqual(ADULT_SITE_TYPES.map((type) => type.id), ["video-sharing", "tube", "studio", "ott", "tv", "education", "animation"]);
  const byId = (id) => ADULT_SITES.find((site) => site.id === id);
  for (const id of ["spectrum", "youtube", "reddit-video", "dailymotion", "vimeo", "peertube", "pornhub", "xvideos", "xnxx", "xhamster", "spankbang", "erome", "onlyfans", "fansly", "manyvids", "clips4sale", "chaturbate", "livejasmin"]) {
    assert.equal(adultSiteType(byId(id)), "video-sharing", id + " supports individual creator publishing or user uploads");
  }
  for (const id of ["youtube", "reddit-video", "dailymotion", "vimeo", "peertube"]) {
    assert.deepEqual(byId(id).categories ?? [], [], id + " is not inaccurately tagged as a sex-education subject");
  }
  for (const id of ["ullu", "kooku", "primeshots", "rabbit-original", "dorcel-vision", "dorcel-club", "xillimite", "dorcel-tv", "dorcel-xxx", "playboy-tv"]) {
    assert.deepEqual(byId(id).categories ?? [], [], id + " is classified by provider type, not an assumed subject");
  }
  for (const id of ["redtube", "youporn", "eporner", "tnaflix", "porn300", "beeg", "tube8", "pornone", "hqporner"]) {
    assert.equal(adultSiteType(byId(id)), "tube", id + " is a tube/library source without a general individual upload path");
  }
  for (const id of ["brazzers", "evil-angel", "vixen", "bellesa", "adult-time", "bangbros", "reality-kings", "pure-taboo", "tushy", "deeper", "blacked", "girlsway", "team-skeet", "naughty-america", "digital-playground", "private"]) {
    assert.equal(adultSiteType(byId(id)), "studio", id + " is a studio catalogue");
  }
  for (const id of ["ullu", "kooku", "primeshots", "rabbit-original", "dorcel-vision", "dorcel-club", "xillimite"]) {
    assert.equal(adultSiteType(byId(id)), "ott", id + " is an adult-oriented OTT service");
  }
  for (const id of ["dorcel-tv", "dorcel-xxx", "playboy-tv"]) {
    assert.equal(adultSiteType(byId(id)), "tv", id + " is a dedicated adult TV channel");
  }
  for (const id of ["amaze", "planned-parenthood"]) {
    assert.equal(adultSiteType(byId(id)), "education", id + " has an actual sex-education video library");
  }
  for (const id of ["crunchyroll", "bilibili-tv", "super-cartoons"]) {
    assert.equal(adultSiteType(byId(id)), "animation", id + " has an actual anime/cartoon video catalogue");
  }
  assert.equal(adultSiteType(byId("literotica")), undefined, "article/story resources are not forced into video source tabs");
  assert.equal(adultSiteType(byId("scarleteen")), undefined, "article-first education resources are not classified as video platforms");
  assert.equal(byId("jiohotstar"), undefined, "general OTT services from Normal Mode are not copied into Unrestricted Mode");
  assert.equal(byId("altt"), undefined, "ALTT is not listed as an active adult OTT provider");
});

test("validAdultSites returns all https entries and drops malformed ones", () => {
  const sites = validAdultSites();
  assert.ok(sites.length > 0, "the curated site list is populated");
  for (const site of sites) {
    assert.match(site.url, /^https:\/\//i, `${site.name} has an https url`);
    if (site.searchUrl) {
      assert.match(site.searchUrl, /^https:\/\//i);
      assert.ok(site.searchUrl.includes("{q}"), "searchUrl uses {q}");
    }
    for (const cat of site.categories ?? []) {
      assert.equal(isAdultSubcategory(cat), true, `${site.name} uses a known subcategory: ${cat}`);
    }
  }
  // Every ADULT_SITES entry is well-formed, so the valid count equals the total.
  assert.equal(sites.length, ADULT_SITES.length);
});

console.log("\nAdult Mode categories");
test("Unrestricted categories are a broad hierarchical taxonomy (not flat)", () => {
  const ids = ADULT_CATEGORIES.map((c) => c.id).sort();
  assert.deepEqual(ids, [
    "animals-wildlife-human-encounters",
    "animation",
    "business-markets-corporate-power",
    "censorship-taboos-controversies",
    "content-themes",
    "creator-platforms",
    "crime-criminal-justice",
    "disasters-accidents",
    "drugs-substance-use",
    "education-knowledge-information-access",
    "entertainment-art-cultural-expression",
    "environment-industry-ecological-impact",
    "erotic-media",
    "extreme-dangerous-activities",
    "fetish-bdsm",
    "food-eating-unusual-practices",
    "history-suppressed-records",
    "human-rights-social-issues",
    "live-cams",
    "medical-forensic-documentation",
    "politics-power-social-conflict",
    "pornography-explicit-media",
    "religion-belief-ideology",
    "science-research-technology",
    "sex-education-health",
    "sex-work-adult-industry",
    "sexuality-relationships-identity",
    "sports-stunts-physical-risk",
    "travel-tourism-places",
    "video-platforms",
    "violence-graphic-documentation",
    "war-conflict-atrocities",
  ]);
  // Every top-level category has nested subcategories with topics.
  for (const c of ADULT_CATEGORIES) {
    assert.ok(c.subcategories.length >= 2, `${c.id} should have subcategories`);
    for (const sub of c.subcategories) {
      assert.ok(typeof sub.id === "string" && sub.id.length > 0, "subcategory has an id");
      assert.ok(sub.topics.length > 0, `${sub.id} should list topics`);
    }
  }
});
test("Unrestricted taxonomy expands mainstream terms into new contextual subjects", () => {
  const food = adultCategoryById("food-eating-unusual-practices");
  assert.ok(food, "Food is reused as a cross-domain subject");
  const foodTopics = food.subcategories.flatMap((sub) => sub.topics.map((topic) => topic.name));
  assert.ok(foodTopics.includes("Food Fetish"));
  assert.ok(foodTopics.includes("Food Contamination"));
  assert.ok(adultCategoryById("violence-graphic-documentation"));
  assert.ok(adultCategoryById("war-conflict-atrocities"));
  assert.ok(adultCategoryById("crime-criminal-justice"));
  assert.ok(adultCategoryById("medical-forensic-documentation"));
  assert.ok(adultCategoryById("censorship-taboos-controversies"));
  assert.ok(adultCategoryById("animals-wildlife-human-encounters"));
  assert.ok(adultCategoryById("politics-power-social-conflict"));
  assert.ok(adultCategoryById("science-research-technology"));
  assert.ok(adultCategoryById("sports-stunts-physical-risk"));
  assert.ok(adultCategoryById("business-markets-corporate-power"));
  assert.ok(adultCategoryById("religion-belief-ideology"));
  assert.ok(adultCategoryById("human-rights-social-issues"));
  assert.ok(adultCategoryById("entertainment-art-cultural-expression"));
  assert.ok(adultCategoryById("environment-industry-ecological-impact"));
  assert.ok(adultCategoryById("education-knowledge-information-access"));
  assert.ok(adultCategoryById("pornography-explicit-media"));
  assert.ok(adultCategoryById("sex-work-adult-industry"));
  assert.ok(adultCategoryById("sexuality-relationships-identity"));
  assert.ok(adultCategoryById("travel-tourism-places"));
  const science = adultCategoryById("science-research-technology");
  assert.ok(science?.subcategories.some((sub) => sub.name === "Core Sciences"));
  const foodCategory = adultCategoryById("food-eating-unusual-practices");
  assert.ok(foodCategory?.subcategories.some((sub) => sub.name === "Food & Cooking"));
  const business = adultCategoryById("business-markets-corporate-power");
  assert.ok(business?.subcategories.some((sub) => sub.name === "Finance & Economics"));
  const disasters = adultCategoryById("disasters-accidents");
  assert.ok(disasters?.subcategories.some((sub) => sub.name === "Automotive & Vehicles"));
  const travel = adultCategoryById("travel-tourism-places");
  assert.ok(travel?.subcategories.some((sub) => sub.name === "Travel & Tourism"));
  const diy = adultCategoryById("extreme-dangerous-activities");
  assert.ok(diy?.subcategories.some((sub) => sub.name === "DIY, Practical Skills & Hobbies"));
  const creators = adultCategoryById("entertainment-art-cultural-expression");
  assert.ok(creators?.subcategories.some((sub) => sub.name === "Creators, Vlogs & Online Communities"));
  const industry = adultCategoryById("environment-industry-ecological-impact");
  assert.ok(industry?.subcategories.some((sub) => sub.name === "Manufacturing & Industry"));
});

test("adultCategoryById / isAdultCategory resolve top-level ids", () => {
  assert.equal(adultCategoryById("video-platforms")?.name, "Video Platforms");
  assert.equal(adultCategoryById("creator-platforms")?.name, "Creator Platforms");
  assert.equal(adultCategoryById("nope"), undefined);
  assert.equal(isAdultCategory("video-platforms"), true);
  assert.equal(isAdultCategory("creator-platforms"), true);
  assert.equal(isAdultCategory(ADULT_CATEGORY_ALL), false, "'all' is not a real category");
  assert.equal(isAdultCategory("nope"), false);
});
test("adultSubcategoryById / isAdultSubcategory resolve leaf ids", () => {
  const freeTubes = adultSubcategoryById("video-platforms-free-tube-sites");
  assert.equal(freeTubes?.name, "Free Tube Sites");
  assert.equal(adultSubcategoryById("video-platforms-free-tube-sites")?.topics.length > 0, true);
  assert.equal(isAdultSubcategory("video-platforms-free-tube-sites"), true);
  assert.equal(isAdultSubcategory("creator-platforms-clip-markets"), true);
  assert.equal(isAdultSubcategory("video-platforms"), false, "top-level id is not a subcategory");
  assert.equal(isAdultSubcategory("nope"), false);
  // subcategories resolve under their parent
  assert.equal(adultSubcategoriesOf("video-platforms").some((s) => s.id === "video-platforms-free-tube-sites"), true);
  assert.equal(adultSubcategoriesOf("nope").length, 0);
});
test("filterSitesByCategory filters by subcategory & top-level, 'all' returns everything", () => {
  const sites = [
    { id: "a", name: "A", url: "https://a.com", categories: ["video-platforms-premium-studios", "content-themes-narrative-roleplay"] },
    { id: "b", name: "B", url: "https://b.com", categories: ["live-cams-live-video-cams"] },
    { id: "c", name: "C", url: "https://c.com" },
  ];
  assert.equal(filterSitesByCategory(sites, "all").length, 3);
  assert.equal(filterSitesByCategory(sites, undefined).length, 3);
  // Subcategory filter
  assert.deepEqual(filterSitesByCategory(sites, "video-platforms-premium-studios").map((s) => s.id), ["a"]);
  assert.deepEqual(filterSitesByCategory(sites, "live-cams-live-video-cams").map((s) => s.id), ["b"]);
  // Top-level filter expands to all its subcategories
  assert.deepEqual(filterSitesByCategory(sites, "video-platforms").map((s) => s.id), ["a"]);
  assert.deepEqual(filterSitesByCategory(sites, "live-cams").map((s) => s.id), ["b"]);
  assert.deepEqual(filterSitesByCategory(sites, "content-themes").map((s) => s.id), ["a"]);
  assert.deepEqual(filterSitesByCategory(sites, "nope"), []);
});

console.log("\nUnrestricted video loading (embed + scraper)");
test("buildIdRegex extracts video ids from absolute and relative hrefs", () => {
  const idsFrom = (re, html) => {
    const out = [];
    let m;
    re.lastIndex = 0;
    while ((m = re.exec(html)) !== null) out.push(m[1]);
    return out;
  };
  // xvideos: /video<id>/
  const xv = buildIdRegex("https://www.xvideos.com/video{id}/");
  const html =
    "https://www.xvideos.com/video12345/ /video999/ www.xvideos.com/video77/ https://www.xvideos.com/video12345/";
  assert.deepEqual([...new Set(idsFrom(xv, html))].sort(), ["12345", "77", "999"]);
  // Pornhub viewkey
  const ph = buildIdRegex("https://www.pornhub.com/view_video.php?viewkey={id}");
  assert.deepEqual(idsFrom(ph, "https://www.pornhub.com/view_video.php?viewkey=abc123XYZ"), ["abc123XYZ"]);
});
test("scrapeHtml builds MediaItems with embed + watch URLs", () => {
  const site = {
    id: "pornhub",
    name: "Pornhub",
    url: "https://www.pornhub.com",
    kind: "video",
    searchUrl: "https://www.pornhub.com/search?q={q}",
    watchUrl: "https://www.pornhub.com/view_video.php?viewkey={id}",
    embedUrl: "https://www.pornhub.com/embed/{id}",
  };
  const html =
    '<a href="https://www.pornhub.com/view_video.php?viewkey=vid1" title="Cool Clip">' +
    '<img src="https://ci.phncdn.com/thumb/vid1.jpg"></a>' +
    '<a href="https://www.pornhub.com/view_video.php?viewkey=vid2" title="Another">x</a>' +
    '<a href="https://www.pornhub.com/view_video.php?viewkey=vid1" title="dupe">x</a>';
  const items = scrapeHtml(html, site, 20);
  assert.equal(items.length, 2, "dedupes repeated ids");
  const first = items[0];
  assert.equal(first.id, "pornhub:vid1");
  assert.equal(first.platformId, "pornhub");
  assert.equal(first.title, "Cool Clip");
  assert.equal(first.url, "https://www.pornhub.com/view_video.php?viewkey=vid1");
  assert.equal(first.embedUrl, "https://www.pornhub.com/embed/vid1");
  assert.equal(first.thumbnail, "https://ci.phncdn.com/thumb/vid1.jpg");
  assert.equal(first.isLive, false);
  assert.equal(first.kind, "long");
  assert.equal(items[1].id, "pornhub:vid2");
});
test("scrapeHtml respects the per-page limit", () => {
  const site = {
    id: "site",
    name: "Site",
    url: "https://s.com",
    kind: "video",
    watchUrl: "https://s.com/v/{id}",
  };
  const html = Array.from({ length: 10 }, (_, i) => `<a href="https://s.com/v/${i}">x</a>`).join("");
  assert.equal(scrapeHtml(html, site, 3).length, 3);
});
test("videoAdultSites returns only configured video sources", () => {
  const videoSites = videoAdultSites();
  assert.ok(videoSites.length > 0, "at least one video source is configured");
  for (const site of videoSites) {
    assert.equal(site.kind, "video");
    assert.ok(site.watchUrl, "video source has a watchUrl");
  }
  // A link-only site (stories) is not a video source.
  assert.equal(videoAdultSites().some((s) => s.id === "literotica"), false);
});
test("ADULT_PROVIDERS are built from video sites and kept separate", () => {
  assert.ok(ADULT_PROVIDERS.length > 0);
  for (const provider of ADULT_PROVIDERS) {
    assert.equal(provider.requiredEnv.length, 0, "adult providers need no API keys");
    assert.equal(provider.countries, "all");
    assert.equal(provider.countryAware, true);
    assert.ok(provider.fetchSearch, "adult provider supports search");
    assert.ok(provider.fetchFeed, "adult provider supports feed");
  }
  // Adult providers never overlap the normal provider set.
  const normalIds = new Set(NORMAL_PROVIDERS.map((p) => p.id));
  for (const p of ADULT_PROVIDERS) {
    assert.equal(normalIds.has(p.id), false, `${p.id} stays out of normal feeds`);
  }
});
test("listProviderStatus separates Normal Mode and combines all Unrestricted sources", () => {
  const normal = listProviderStatus(false);
  const unrestricted = listProviderStatus(true);

  assert.ok(normal.length > 0);
  assert.ok(normal.some((p) => p.id === "youtube"), "Normal Mode includes YouTube");
  assert.ok(normal.some((p) => p.requiredEnv.length > 0), "Normal Mode includes key-requiring providers");

  const unrestrictedIds = new Set(unrestricted.map((p) => p.id));
  for (const provider of normal) {
    assert.ok(unrestrictedIds.has(provider.id), `${provider.id} remains available in Unrestricted`);
  }
  assert.ok(unrestrictedIds.has(ADULT_PROVIDERS[0].id), "Unrestricted includes additional sources");
  assert.ok(unrestricted.length > normal.length, "Unrestricted adds providers without removing Normal sources");

  const dm = unrestricted.find((p) => p.id === "dailymotion");
  assert.ok(dm, "Dailymotion is available in Unrestricted");
  assert.deepEqual(dm.requiredEnv, [], "Dailymotion needs no required keys");
  assert.deepEqual(dm.optionalEnv, ["DAILYMOTION_PLAYER_ID"]);
});


console.log("\nAdult Mode persistence + URL playback");
test("disable keeps DOB + PIN; re-enable works with PIN only", async () => {
  const { getAdultConfig, disableAdultMode, reEnableAdultMode, hasSavedAdultCredentials } =
    await import("@/lib/adult-mode");
  const { createProfile, deleteProfile, getAccount } = await import("@/lib/profile-store");
  const p = await createProfile(getAccount().ownerProfileId, {
    name: "PersistTest",
    avatar: "🎬",
    isChild: false,
  });
  // First-time enable needs DOB + PIN.
  await enableAdultMode(p.id, "1990-01-01", "1234");
  assert.equal(getAdultConfig(p.id)?.enabled, true);
  // Disable keeps the saved data.
  disableAdultMode(p.id);
  assert.equal(getAdultConfig(p.id)?.enabled, false);
  assert.equal(hasSavedAdultCredentials(p.id), true, "DOB + PIN are retained");
  assert.equal(getAdultConfig(p.id)?.birthDate, "1990-01-01");
  assert.ok(getAdultConfig(p.id)?.pinHash, "PIN hash retained");
  // Re-enable with PIN only (no DOB).
  await reEnableAdultMode(p.id, "1234");
  assert.equal(getAdultConfig(p.id)?.enabled, true);
  assert.equal(hasSavedAdultCredentials(p.id), true);
  // Wrong PIN does not re-enable.
  disableAdultMode(p.id);
  await assert.rejects(() => reEnableAdultMode(p.id, "9999"), /Wrong PIN/);
  assert.equal(getAdultConfig(p.id)?.enabled, false);
  deleteProfile(p.id);
});
test("resolveVideoFromUrl turns a pasted watch URL into a playable item", () => {
  const item = resolveVideoFromUrl(
    "https://www.pornhub.com/view_video.php?viewkey=abc123XYZ",
  );
  assert.ok(item, "recognises a Pornhub watch URL");
  assert.equal(item.id, "pornhub:abc123XYZ");
  assert.equal(item.platformId, "pornhub");
  assert.equal(item.url, "https://www.pornhub.com/view_video.php?viewkey=abc123XYZ");
  assert.equal(item.embedUrl, "https://www.pornhub.com/embed/abc123XYZ");
  // Unknown URL -> null.
  assert.equal(resolveVideoFromUrl("https://not-a-site.example/x"), null);
  assert.equal(resolveVideoFromUrl("not a url"), null);
});

console.log("\nAdvanced search + metadata");

test("tokenize splits, lowercases and drops stopwords/short terms", () => {
  assert.deepEqual(tokenize("How to learn the Tech"), ["learn", "tech"]);
  assert.deepEqual(tokenize("son, mom"), ["son", "mom"]);
});

test("scoreRelevance rewards title matches over description matches", () => {
  const terms = tokenize("technical tutorial");
  const titleHit = { id: "a", platformId: "p", title: "A technical tutorial", creator: "x", isLive: false, kind: "long" };
  const descHit = { id: "b", platformId: "p", title: "Unrelated", creator: "x", description: "technical tutorial", isLive: false, kind: "long" };
  assert.ok(scoreRelevance(titleHit, terms) > scoreRelevance(descHit, terms), "title match outranks description match");
});

test("rankSearchResults matches words and similar terms, no-match items last", () => {
  const items = [
    { id: "1", platformId: "a", title: "technical deep dive", creator: "c", isLive: false, kind: "long" },
    { id: "2", platformId: "b", title: "sons of the desert", creator: "c", isLive: false, kind: "long" },
    { id: "3", platformId: "c", title: "completely unrelated cooking", creator: "c", isLive: false, kind: "long" },
    { id: "4", platformId: "d", title: "Tech overview", creator: "c", isLive: false, kind: "long" },
  ];
  // "tech": exact word "Tech" beats the similar/substring "technical", and both
  // beat the unrelated item. "son": substring matches "sons".
  const rankedTech = rankSearchResults(items, "tech");
  assert.equal(rankedTech[0].id, "4", "exact word 'Tech' ranks first");
  assert.equal(rankedTech[1].id, "1", "similar term 'technical' matches via substring");
  assert.equal(rankedTech[rankedTech.length - 1].id, "3", "no-match item goes last");

  const rankedSon = rankSearchResults(items, "son");
  assert.equal(rankedSon[0].id, "2", "'son' matches 'sons' via substring");
  // Every non-matching item comes after the matching one.
  assert.ok(rankedSon.slice(1).every((item) => item.id !== "2"), "match ranks first");
  assert.ok(rankedSon.slice(1).every((item) => item.id !== "2" && ["1", "3", "4"].includes(item.id)), "no-match items follow");
});

test("rankSearchResults matches via tags and description", () => {
  const items = [
    { id: "t", platformId: "a", title: "A clip", creator: "x", tags: ["technical", "guide"], isLive: false, kind: "long" },
    { id: "d", platformId: "b", title: "A clip", creator: "x", description: "a technical guide", isLive: false, kind: "long" },
    { id: "n", platformId: "c", title: "A clip", creator: "x", isLive: false, kind: "long" },
  ];
  const ranked = rankSearchResults(items, "technical");
  assert.equal(ranked[0].id, "t", "tag match ranks above description match");
  assert.equal(ranked[1].id, "d", "description match ranks above no match");
  assert.equal(ranked[2].id, "n", "no match last");
});

test("search ranking safely normalizes malformed provider metadata", () => {
  const malformed = {
    id: "malformed",
    platformId: "provider",
    title: 42,
    creator: { name: "unexpected object" },
    description: ["not", "text"],
    tags: ["technology", 7, null, { label: "video" }],
    isLive: false,
    kind: "long",
  };
  assert.doesNotThrow(() => scoreRelevance(malformed, tokenize("technology")));
  const normalized = normalizeSearchMetadata(malformed);
  assert.equal(normalized.title, "");
  assert.equal(normalized.creator, "");
  assert.equal(normalized.description, undefined);
  assert.deepEqual(normalized.tags, ["technology"]);
  assert.doesNotThrow(() => rankSearchResults([malformed], "technology"));
});

test("search ranking preserves valid metadata while filtering malformed tag entries", () => {
  const item = {
    id: "valid",
    platformId: "provider",
    title: "Technology explained",
    creator: "A creator",
    description: "A useful guide",
    tags: ["technology", 123, "education"],
    isLive: false,
    kind: "long",
  };
  const ranked = rankSearchResults([item], "technology");
  assert.equal(ranked[0].title, "Technology explained");
  assert.deepEqual(ranked[0].tags, ["technology", "education"]);
});

test("scrapeHtml extracts duration, views, tags and description", () => {
  const site = {
    id: "pornhub",
    name: "Pornhub",
    url: "https://www.pornhub.com",
    kind: "video",
    categories: ["video-platforms-free-tube-sites"],
    searchUrl: "https://www.pornhub.com/search?q={q}",
    watchUrl: "https://www.pornhub.com/view_video.php?viewkey={id}",
    embedUrl: "https://www.pornhub.com/embed/{id}",
  };
  const html =
    '<a href="https://www.pornhub.com/view_video.php?viewkey=vid1" title="Cool Clip">' +
    '<img src="https://ci.phncdn.com/thumb/vid1.jpg">' +
    '<span class="duration">12:34</span><span class="views">1.2M views</span></a>';
  const [item] = scrapeHtml(html, site, 20);
  assert.equal(item.durationSeconds, 754, "12:34 -> 754 seconds");
  assert.equal(item.views, 1200000, "1.2M views parsed");
  assert.deepEqual(item.tags, ["video-platforms-free-tube-sites"], "site categories become tags");
  assert.ok(item.description && item.description.includes("Cool Clip"), "description derived from title");
});

console.log("\nFeed sources, metadata completeness & category search");

test("Reddit is a no-key provider and is registered as a platform", () => {
  // Reddit now works without OAuth keys (public JSON fallback), so it shows in
  // the main feed without configuration, and has a proper platform entry.
  assert.deepEqual(redditProvider.requiredEnv, [], "reddit needs no env keys");
  assert.ok(redditProvider.feeds.includes("trending"), "reddit serves the trending feed");
  assert.ok(redditProvider.fetchSearch, "reddit supports search");
  const platform = platformById("reddit-video");
  assert.ok(platform, "reddit-video is registered in the platform directory");
  assert.equal(platform.access, "api");
  assert.ok(platform.color, "reddit platform has a color for its badge");
});

test("scrapeHtml extracts the upload date (absolute + relative)", () => {
  const site = {
    id: "pornhub", name: "Pornhub", url: "https://www.pornhub.com", kind: "video",
    categories: ["video-platforms-free-tube-sites"],
    searchUrl: "https://www.pornhub.com/search?q={q}",
    watchUrl: "https://www.pornhub.com/view_video.php?viewkey={id}",
    embedUrl: "https://www.pornhub.com/embed/{id}",
  };
  // ISO date in the card window.
  const isoHtml =
    '<a href="https://www.pornhub.com/view_video.php?viewkey=v1" title="Clip">' +
    '<img src="https://x/v1.jpg"><span>2024-03-15</span></a>';
  const [isoItem] = scrapeHtml(isoHtml, site, 20);
  assert.equal(isoItem.publishedAt, "2024-03-15T00:00:00.000Z", "absolute date parsed");

  // Relative date in the card window.
  const relHtml =
    '<a href="https://www.pornhub.com/view_video.php?viewkey=v2" title="Clip2">' +
    '<img src="https://x/v2.jpg"><span>2 days ago</span></a>';
  const [relItem] = scrapeHtml(relHtml, site, 20);
  assert.ok(relItem.publishedAt, "relative date parsed");
  const ageDays = (Date.now() - Date.parse(relItem.publishedAt)) / 86_400_000;
  assert.ok(ageDays > 1.9 && ageDays < 2.1, "relative date is ~2 days ago");
});

console.log("\nEmbed support audit");

test("Odysee embed URL is well-formed", () => {
  const url = odyseeEmbedUrl("my video", "abc123");
  assert.equal(url, "https://odysee.com/$/embed/my%20video/abc123");
});

test("Reddit media-embed URL is well-formed", () => {
  const url = redditEmbedUrl("/r/videos/comments/123/x/");
  assert.equal(
    url,
    "https://www.reddit.com/media/embed/?url=https%3A%2F%2Fwww.reddit.com%2Fr%2Fvideos%2Fcomments%2F123%2Fx%2F",
  );
});

test("Embed-capable providers resolve a platform badge for in-app playback", () => {
  // Odysee exposes embedUrl, so its cards play in-app. Reddit does NOT:
  // Reddit blocks third-party embedding, so redditEmbedUrl is retained only
  // for reference and is not attached to media items.
  assert.equal(odyseeEmbedUrl("n", "id").startsWith("https://odysee.com/$/embed/"), true);
  assert.equal(redditEmbedUrl("/r/x/comments/1/y/").startsWith("https://www.reddit.com/media/embed/"), true);
});

test("Reddit videos are not embeddable and carry an in-app-browser note", () => {
  // Reddit does not allow its hosted videos to be embedded on third-party
  // sites, so items must NOT set embedUrl (they open in the in-app browser)
  // and must carry a specific note explaining this on the video card.
  assert.equal(REDDIT_EMBED_NOTE.includes("Reddit"), true);
  assert.equal(REDDIT_EMBED_NOTE.includes("in-app browser"), true);
});

test("TikTok embed URL uses the official Embed Player iframe", () => {
  // TikTok's official Embed Player plays a public video in-app from any
  // third-party site: https://www.tiktok.com/player/v1/{videoId}
  assert.equal(tiktokEmbedUrl("6718335390845095173"), "https://www.tiktok.com/player/v1/6718335390845095173");
  assert.equal(tiktokEmbedUrl("123").startsWith("https://www.tiktok.com/player/v1/"), true);
});

test("Instagram reel embed URL uses the official embed iframe", () => {
  // Instagram's official embed iframe for a reel plays in-app:
  // https://www.instagram.com/reel/{id}/embed
  assert.equal(instagramEmbedUrl("BsOGulcndj-"), "https://www.instagram.com/reel/BsOGulcndj-/embed");
  assert.equal(instagramEmbedUrl("abc").startsWith("https://www.instagram.com/reel/abc/embed"), true);
});

test("TikTok and Instagram providers expose embed-capable feeds", () => {
  // Both feed trending/shorts and produce embedUrl so cards play in-app.
  assert.ok(tiktokProvider.feeds.includes("trending"));
  assert.ok(tiktokProvider.feeds.includes("shorts"));
  assert.ok(instagramProvider.feeds.includes("trending"));
  assert.ok(instagramProvider.feeds.includes("shorts"));
  assert.deepEqual(tiktokProvider.requiredEnv, []);
  assert.deepEqual(instagramProvider.requiredEnv, ["INSTAGRAM_USER_ID", "INSTAGRAM_ACCESS_TOKEN"]);
});

test("Niconico provider has a feed (not search-only)", () => {
  // Niconico must appear in the global feed. The snapshot API supports a
  // keyword-less search sorted by view count, so trending/latest/popular are
  // backed by the popular endpoint.
  assert.ok(niconicoProvider.fetchFeed, "niconico has a fetchFeed");
  assert.ok(niconicoProvider.feeds.includes("trending"));
  assert.ok(niconicoProvider.feeds.includes("popular"));
  assert.ok(niconicoProvider.feeds.includes("latest"));
  assert.deepEqual(niconicoProvider.requiredEnv, []);
});

test("Niconico uses the current snapshot.search host (old host is dead)", async () => {
  // Niconico changed the snapshot search API URL on 2024-04-01: the old
  // api.search.nicovideo.jp host stopped serving. The provider must use the
  // current snapshot.search.nicovideo.jp host.
  const src = await import("node:fs/promises").then((fs) =>
    fs.readFile("lib/aggregator/providers/niconico.ts", "utf8"),
  );
  assert.match(src, /snapshot\.search\.nicovideo\.jp/);
  assert.doesNotMatch(src, /api\.search\.nicovideo\.jp/);
});

test("TikTok provider uses the Creative Center endpoint (not the signed discover API)", async () => {
  // TikTok's web discover/item-list endpoint requires request signing and
  // cannot be called keyless from a server. The provider must use the
  // unsigned Creative Center Top Contents endpoint instead.
  const src = await import("node:fs/promises").then((fs) =>
    fs.readFile("lib/aggregator/providers/tiktok.ts", "utf8"),
  );
  assert.match(src, /CreativeOne\/Report\/CreativeCenterGetTopContentsList/);
  assert.doesNotMatch(src, /api\/discover\/item-list/);
  assert.match(src, /agw-js-conv/);
});

test("Instagram provider uses the official Instagram API with Instagram Login", async () => {
  const src = await import("node:fs/promises").then((fs) =>
    fs.readFile("lib/aggregator/providers/instagram.ts", "utf8"),
  );
  assert.match(src, /graph\.instagram\.com\/v27\.0/);
  assert.match(src, /INSTAGRAM_USER_ID/);
  assert.match(src, /INSTAGRAM_ACCESS_TOKEN/);
  assert.match(src, /Authorization: "Bearer "/);
  assert.doesNotMatch(src, /web_profile_info/);
  assert.doesNotMatch(src, /instagram\.com\/explore\/grid/);
});

test("Dailymotion embed URL always embeds (no 403 Forbidden)", () => {
  // Legacy embeds (dailymotion.com/embed/video/{id}) 301-redirect to a
  // geo.dailymotion.com/player.html?video={id} URL that returns 403 unless a
  // Player ID is present. We always build a geo.dailymotion.com/player/{id}.html
  // embed URL: using the caller's Player ID when set, otherwise Dailymotion's
  // own publicly-documented default, so every video embeds and plays in the
  // normal player (like PeerTube) instead of a 403 or an in-app browser.
  const withPlayer = dailymotionEmbedUrl("v123", "my-player");
  assert.equal(withPlayer, "https://geo.dailymotion.com/player/my-player.html?video=v123");
  // Without a Player ID, fall back to the documented public default so the
  // embed still works (no 403, no in-app-browser fallback).
  const fallback = dailymotionEmbedUrl("v123");
  assert.equal(fallback, "https://geo.dailymotion.com/player/x8lr5.html?video=v123");
  assert.equal(dailymotionEmbedUrl("v123", null), fallback);
  assert.equal(dailymotionEmbedUrl("v123", ""), fallback);
  assert.equal(dailymotionEmbedUrl("v123", "   "), fallback);
});

test("Dailymotion provider exposes DAILYMOTION_PLAYER_ID as an optional setting", () => {
  assert.deepEqual(dailymotionProvider.requiredEnv, []);
  assert.deepEqual(dailymotionProvider.optionalEnv, ["DAILYMOTION_PLAYER_ID"]);
});

console.log("\nNative video uploads");

test("normalizeTags strips leading #, trims, and dedupes case-insensitively", () => {
  assert.deepEqual(normalizeTags(["#tutorial", "cooking", "Tutorial", "  ", "#4k"]), [
    "tutorial",
    "cooking",
    "4k",
  ]);
});

test("parseSrt parses standard SRT cues", () => {
  const srt = `1
00:00:01,000 --> 00:00:03,500
Hello world

2
00:00:04,000 --> 00:00:06,000
Second line
`;
  const cues = parseSrt(srt);
  assert.equal(cues.length, 2);
  assert.equal(cues[0].start, 1);
  assert.equal(cues[0].end, 3.5);
  assert.equal(cues[0].text, "Hello world");
  assert.equal(cues[1].text, "Second line");
});

test("parseSrt handles CRLF and HTML tags", () => {
  const srt = "1\r\n00:00:00,500 --> 00:00:02,000\r\n<b>Hi</b> there";
  const cues = parseSrt(srt);
  assert.equal(cues.length, 1);
  assert.equal(cues[0].start, 0.5);
  assert.equal(cues[0].text, "Hi there");
});

test("formatTimecode formats seconds correctly", () => {
  assert.equal(formatTimecode(0), "0:00");
  assert.equal(formatTimecode(65), "1:05");
  assert.equal(formatTimecode(3725), "1:02:05");
});

test("native video CRUD: store metadata, increment views, like, comment", () => {
  const profileId = "owner";
  // saveNativeVideo needs IndexedDB; emulate the meta-only path by pushing
  // directly through the public helpers via a manually-seeded record using
  // toggleLike/incrementViews/addComment which operate on loadMeta().
  // Seed via a tiny helper through localStorage to mirror saveNativeVideo.
  const seeded = {
    id: "up_test",
    ownerProfileId: profileId,
    title: "Test clip",
    description: "A test",
    tags: ["a"],
    channel: "Owner",
    fileName: "clip.mp4",
    fileSize: 1024,
    mimeType: "video/mp4",
    durationSeconds: 10,
    uploadedAt: new Date().toISOString(),
    views: 0,
    likes: 0,
    liked: false,
    comments: [],
  };
  window.localStorage.setItem("omnvid.native-videos.v1", JSON.stringify([seeded]));

  assert.equal(listNativeVideos(profileId).length, 1);
  assert.equal(getNativeVideo("up_test").title, "Test clip");

  incrementViews("up_test");
  incrementViews("up_test");
  assert.equal(getNativeVideo("up_test").views, 2);

  assert.equal(toggleLike("up_test"), true);
  assert.equal(getNativeVideo("up_test").likes, 1);
  assert.equal(toggleLike("up_test"), false);
  assert.equal(getNativeVideo("up_test").likes, 0);

  const comment = addComment("up_test", "Owner", "Nice");
  assert.ok(comment);
  assert.equal(getNativeVideo("up_test").comments.length, 1);
  deleteComment("up_test", comment.id);
  assert.equal(getNativeVideo("up_test").comments.length, 0);
});

test("malformed native video (missing uploadedAt) does not crash list/sort", () => {
  // Regression: a stored upload missing `uploadedAt` made listNativeVideos'
  // `.sort(b.uploadedAt.localeCompare(...))` throw "Cannot read properties of
  // undefined", crashing the whole app render. migrateMeta must heal it.
  window.localStorage.setItem(
    "omnvid.native-videos.v1",
    JSON.stringify([
      {
        id: "up_malformed",
        ownerProfileId: "owner",
        title: "Malformed clip",
        // uploadedAt, tags, pricing, etc. intentionally missing.
      },
    ]),
  );
  // Must not throw.
  const listed = listNativeVideos("owner");
  assert.equal(listed.length, 1);
  assert.equal(listed[0].id, "up_malformed");
  assert.ok(typeof listed[0].uploadedAt === "string" && listed[0].uploadedAt.length > 0);
  assert.deepEqual(listed[0].tags, []);

  // nativeVideosToMediaItems (used by Browse / My Videos render) must not throw.
  const items = nativeVideosToMediaItems("owner", "normal");
  assert.equal(items.length, 1);
  assert.equal(items[0].id, "up_malformed");
  assert.ok(typeof items[0].publishedAt === "string");
});

test("native videos are scoped per-profile", () => {
  window.localStorage.setItem(
    "omnvid.native-videos.v1",
    JSON.stringify([
      { id: "up_a", ownerProfileId: "p1", title: "A", channel: "A", tags: [], uploadedAt: "2024-01-01T00:00:00.000Z", views: 0, likes: 0, liked: false, comments: [] },
      { id: "up_b", ownerProfileId: "p2", title: "B", channel: "B", tags: [], uploadedAt: "2024-01-01T00:00:00.000Z", views: 0, likes: 0, liked: false, comments: [] },
    ]),
  );
  assert.equal(listNativeVideos("p1").map((v) => v.id).join(","), "up_a");
  assert.equal(listNativeVideos("p2").map((v) => v.id).join(","), "up_b");
  // Cleanup so this doesn't leak into other tests.
  window.localStorage.removeItem("omnvid.native-videos.v1");
});
test("native videos carry free/paid pricing into MediaItems", () => {
  window.localStorage.setItem(
    "omnvid.native-videos.v1",
    JSON.stringify([
      { id: "up_free", ownerProfileId: "p1", mode: "normal", platformId: "prism", title: "Free movie", channel: "C", tags: [], pricing: "free", uploadedAt: "2024-01-01T00:00:00.000Z", views: 0, likes: 0, liked: false, comments: [], storageProviderId: "local", assetId: "up_free", fileName: "f.mp4", fileSize: 1, mimeType: "video/mp4" },
      { id: "up_paid", ownerProfileId: "p1", mode: "normal", platformId: "prism", title: "Paid movie", channel: "C", tags: [], pricing: "paid", uploadedAt: "2024-01-01T00:00:00.000Z", views: 0, likes: 0, liked: false, comments: [], storageProviderId: "local", assetId: "up_paid", fileName: "p.mp4", fileSize: 1, mimeType: "video/mp4" },
      { id: "up_legacy", ownerProfileId: "p1", mode: "normal", platformId: "prism", title: "Old clip", channel: "C", tags: [], uploadedAt: "2024-01-01T00:00:00.000Z", views: 0, likes: 0, liked: false, comments: [], storageProviderId: "local", assetId: "up_legacy", fileName: "l.mp4", fileSize: 1, mimeType: "video/mp4" },
    ]),
  );
  const items = nativeVideosToMediaItems("p1", "normal");
  const byId = new Map(items.map((i) => [i.id, i]));
  assert.equal(byId.get("up_free").pricing, "free");
  assert.equal(byId.get("up_paid").pricing, "paid");
  // Legacy upload without pricing is backfilled to free by the migration.
  assert.equal(byId.get("up_legacy").pricing, "free");
  window.localStorage.removeItem("omnvid.native-videos.v1");
});

test("legacy uploads (no assetId/provider) are migrated to local with assetId=id", () => {
  // Videos uploaded before the storage-provider refactor have no
  // storageProviderId/assetId in their metadata, and their binary was stored
  // in IndexedDB under key = video id. The migration must backfill those so
  // getNativeVideoUrl looks up the right key instead of throwing
  // "No key or key range specified".
  window.localStorage.setItem(
    "omnvid.native-videos.v1",
    JSON.stringify([
      // Legacy record (no storage fields).
      { id: "up_legacy", ownerProfileId: "p1", title: "Old", channel: "C", tags: [], uploadedAt: "2024-01-01T00:00:00.000Z", views: 0, likes: 0, liked: false, comments: [] },
      // Already-migrated record (fields present, must be left untouched).
      { id: "up_new", ownerProfileId: "p1", title: "New", channel: "C", tags: [], uploadedAt: "2024-01-01T00:00:00.000Z", views: 0, likes: 0, liked: false, comments: [], storageProviderId: "telegram-mtproto", assetId: "123:45", assetUrl: "https://x" },
    ]),
  );

  const migrated = listNativeVideos("p1");
  const legacy = migrated.find((v) => v.id === "up_legacy");
  const fresh = migrated.find((v) => v.id === "up_new");

  assert.equal(legacy.storageProviderId, "local");
  assert.equal(legacy.assetId, "up_legacy");
  // The already-migrated record is preserved as-is.
  assert.equal(fresh.storageProviderId, "telegram-mtproto");
  assert.equal(fresh.assetId, "123:45");

  // Migration is persisted (not just in-memory).
  const stored = JSON.parse(window.localStorage.getItem("omnvid.native-videos.v1"));
  assert.equal(stored.find((v) => v.id === "up_legacy").assetId, "up_legacy");

  window.localStorage.removeItem("omnvid.native-videos.v1");
});

test("Uploaded videos are separated by mode (normal vs adult)", () => {
  window.localStorage.setItem(
    "omnvid.native-videos.v1",
    JSON.stringify([
      { id: "up_normal", ownerProfileId: "p1", mode: "normal", platformId: "prism", title: "N", channel: "C", tags: [], uploadedAt: "2024-01-01T00:00:00.000Z", views: 0, likes: 0, liked: false, comments: [] },
      { id: "up_adult", ownerProfileId: "p1", mode: "adult", platformId: "spectrum", title: "A", channel: "C", tags: [], uploadedAt: "2024-01-01T00:00:00.000Z", views: 0, likes: 0, liked: false, comments: [] },
    ]),
  );
  // Normal mode only sees the normal upload.
  assert.deepEqual(listNativeVideos("p1", "normal").map((v) => v.id), ["up_normal"]);
  // Adult mode only sees the adult upload.
  assert.deepEqual(listNativeVideos("p1", "adult").map((v) => v.id), ["up_adult"]);
  // No mode filter returns both.
  assert.equal(listNativeVideos("p1").length, 2);
  window.localStorage.removeItem("omnvid.native-videos.v1");
});

// --- kindFor: short-form length classification (15s–3min broad) ---
test("kindFor classifies short vs long by the 3-minute broad bound", () => {
  assert.equal(kindFor(undefined), "long"); // unknown duration -> long
  assert.equal(kindFor(0), "long"); // 0 is not a valid duration
  assert.equal(kindFor(-5), "long");
  assert.equal(kindFor(15), "short"); // 15s -> short (lower bound)
  assert.equal(kindFor(60), "short"); // 60s -> short (primary bound)
  assert.equal(kindFor(120), "short"); // 2 min -> short (broad bound)
  assert.equal(kindFor(180), "short"); // 3 min -> short (broad upper bound)
  assert.equal(kindFor(181), "long"); // just over 3 min -> long
  assert.equal(kindFor(600), "long"); // 10 min -> long
});

// --- Custom video platforms ---
test("Custom platforms: add, list, delete per profile", () => {
  const owner = getAccount().ownerProfileId;
  // Start clean.
  listCustomPlatforms(owner).forEach((c) => deleteCustomPlatform(owner, c.id));

  const first = addCustomPlatform(owner, {
    name: "MyVideoHub",
    url: "https://myvideohub.example",
    description: "My custom site",
  });
  assert.equal(first.name, "MyVideoHub");
  assert.equal(first.url, "https://myvideohub.example");
  assert.equal(first.icon, "MY"); // first two letters
  assert.ok(first.color.startsWith("hsl("), "stable hash color");
  assert.equal(first.country, "Custom");

  const second = addCustomPlatform(owner, { name: "ClipZone", url: "https://clipzone.example" });
  const list = listCustomPlatforms(owner);
  assert.equal(list.length, 2);
  assert.ok(list.some((c) => c.id === first.id));
  assert.ok(list.some((c) => c.id === second.id));

  deleteCustomPlatform(owner, first.id);
  const after = listCustomPlatforms(owner);
  assert.equal(after.length, 1);
  assert.ok(!after.some((c) => c.id === first.id));
});

test("Custom platform add rejects empty name/url", () => {
  const owner = getAccount().ownerProfileId;
  assert.throws(() => addCustomPlatform(owner, { name: "", url: "https://x.com" }), /name is required/i);
  assert.throws(() => addCustomPlatform(owner, { name: "X", url: "" }), /URL is required/i);
});

// --- Thumbnail URL fixes (PeerTube + Bilibili) ---
test("PeerTube thumbUrl: relative path gets leading slash + origin", () => {
  assert.equal(thumbUrl("https://peertube.example", "videos/thumb.jpg"), "https://peertube.example/videos/thumb.jpg");
  assert.equal(thumbUrl("https://peertube.example", "/videos/thumb.jpg"), "https://peertube.example/videos/thumb.jpg");
});

test("PeerTube thumbUrl: full URL is left intact", () => {
  const full = "https://other.cdn/thumb.jpg";
  assert.equal(thumbUrl("https://peertube.example", full), full);
});

test("PeerTube thumbUrl: undefined path -> undefined", () => {
  assert.equal(thumbUrl("https://peertube.example", undefined), undefined);
});

test("Bilibili normalizePic: protocol-relative URL gets https", () => {
  assert.equal(normalizePic("//i0.hdslb.com/img.jpg"), "https://i0.hdslb.com/img.jpg");
});

test("Bilibili normalizePic: http:// upgraded to https://", () => {
  assert.equal(normalizePic("http://i0.hdslb.com/img.jpg"), "https://i0.hdslb.com/img.jpg");
});

test("Bilibili normalizePic: https stays, undefined stays", () => {
  assert.equal(normalizePic("https://i0.hdslb.com/img.jpg"), "https://i0.hdslb.com/img.jpg");
  assert.equal(normalizePic(undefined), undefined);
  assert.equal(normalizePic(""), undefined);
});

test("Bilibili provider has keyword search (WBI-signed)", () => {
  // Bilibili search requires WBI signing + buvid3 cookie; the provider must
  // expose a fetchSearch so keyword queries return real results instead of
  // being filtered from the trending feed.
  assert.ok(bilibiliProvider.fetchSearch, "bilibili has a fetchSearch");
  assert.ok(bilibiliProvider.requiredEnv.length === 0, "bilibili search is keyless");
});

test("MODE_PLATFORM_ID maps normal->prism and adult->spectrum", () => {
  assert.equal(MODE_PLATFORM_ID.normal, "prism");
  assert.equal(MODE_PLATFORM_ID.adult, "spectrum");
});

test("nativeVideosToMediaItems converts uploads to MediaItems with native: URL", () => {
  window.localStorage.setItem(
    "omnvid.native-videos.v1",
    JSON.stringify([
      // 60s is at/under the short threshold -> short.
      { id: "up_short", ownerProfileId: "p1", mode: "normal", platformId: "prism", title: "S", channel: "Chan", tags: ["t"], uploadedAt: "2024-01-01T00:00:00.000Z", views: 5, likes: 1, liked: false, comments: [], description: "desc", durationSeconds: 60 },
      // 5s upload -> short (must NOT be long).
      { id: "up_five", ownerProfileId: "p1", mode: "normal", platformId: "prism", title: "5s", channel: "Chan", tags: [], uploadedAt: "2024-01-01T00:00:00.000Z", views: 0, likes: 0, liked: false, comments: [], durationSeconds: 5 },
      // 180s (3 min) — the broad short-form upper bound -> still short.
      { id: "up_boundary", ownerProfileId: "p1", mode: "normal", platformId: "prism", title: "B", channel: "Chan", tags: [], uploadedAt: "2024-01-01T00:00:00.000Z", views: 0, likes: 0, liked: false, comments: [], durationSeconds: 180 },
      // Over the 3-minute threshold -> long.
      { id: "up_long", ownerProfileId: "p1", mode: "normal", platformId: "prism", title: "L", channel: "Chan", tags: [], uploadedAt: "2024-01-01T00:00:00.000Z", views: 0, likes: 0, liked: false, comments: [], durationSeconds: 300 },
    ]),
  );
  const items = nativeVideosToMediaItems("p1", "normal");
  assert.equal(items.length, 4);
  assert.equal(items[0].platformId, "prism");
  assert.equal(items[0].url, "native:up_short");
  assert.equal(items[0].creator, "Chan");
  assert.equal(items[0].isLive, false);
  // Duration-based classification: short-form spans 15s–3min (primary 15–60s);
  // anything over 3 minutes is long. Short uploads are NOT long.
  const byId = Object.fromEntries(items.map((i) => [i.id, i]));
  assert.equal(byId["up_short"].kind, "short");
  assert.equal(byId["up_five"].kind, "short");
  assert.equal(byId["up_boundary"].kind, "short");
  assert.equal(byId["up_long"].kind, "long");
  window.localStorage.removeItem("omnvid.native-videos.v1");
});

test("Prism and Spectrum are registered as platforms", async () => {
  const { platformById } = await import("@/lib/platforms");
  const prism = platformById("prism");
  assert.ok(prism, "prism platform exists");
  assert.equal(prism.name, "Prism");
  const { adultPlatformById } = await import("@/lib/adult-sites");
  const spectrum = adultPlatformById("spectrum");
  assert.ok(spectrum, "spectrum adult platform exists");
  assert.equal(spectrum.name, "Spectrum");
});

console.log("\nStorage providers");

test("all storage providers are registered (local, telegram, webdav, telegram-mtproto)", () => {
  const ids = listStorageProviders().map((p) => p.id).sort();
  assert.deepEqual(ids, ["local", "telegram-bot", "telegram-mtproto", "webdav"]);
});

test("telegram-mtproto provider has apiId/apiHash/session config fields", () => {
  const p = getProvider("telegram-mtproto");
  assert.ok(p, "telegram-mtproto provider is registered");
  assert.deepEqual(
    p.configFields.map((f) => f.key).sort(),
    ["apiHash", "apiId", "session"],
  );
});

test("local storage is the default active provider", () => {
  // Use a unique profile id so this is independent of other tests.
  const pid = "storage-test-default";
  assert.equal(getActiveProviderId(pid), "local");
});

test("active provider can be switched and config persists", () => {
  const pid = "storage-test-switch";
  setProviderValues(pid, "telegram-bot", { botToken: "123:abc", chatId: "-1001" });
  setActiveProvider(pid, "telegram-bot");

  assert.equal(getActiveProviderId(pid), "telegram-bot");
  assert.deepEqual(getProviderValues(pid, "telegram-bot"), { botToken: "123:abc", chatId: "-1001" });

  const { provider, config } = getActiveProvider(pid);
  assert.equal(provider.id, "telegram-bot");
  assert.equal(config.botToken, "123:abc");

  // Cleanup.
  window.localStorage.removeItem("omnvid.storage.config.v1");
});

test("provider config is scoped per profile", () => {
  const pidA = "storage-a";
  const pidB = "storage-b";
  setActiveProvider(pidA, "webdav");
  setProviderValues(pidB, "webdav", { url: "https://cloud.example/" });

  assert.equal(getActiveProviderId(pidA), "webdav");
  assert.equal(getActiveProviderId(pidB), "local"); // untouched
  assert.equal(getProviderValues(pidB, "webdav").url, "https://cloud.example/");
  assert.deepEqual(getProviderValues(pidA, "webdav"), {});

  window.localStorage.removeItem("omnvid.storage.config.v1");
});

// --------- Atlas Discovery Agent ---------
const {
  AGENT_NAME,
  discoverWebsites,
  listDiscoveredSites,
  addDiscoveredSite,
  removeDiscoveredSite,
  getSearchEnginesForCountry,
  SEARCH_ENGINES,
} = await import("@/lib/discovery-agent");

await testAsync("Atlas has a name and a populated search-engine registry", async () => {
  assert.equal(AGENT_NAME, "Atlas");
  assert.ok(SEARCH_ENGINES.length >= 5, "should define several search engines");
  // Includes country-specific engines.
  const ids = SEARCH_ENGINES.map((e) => e.id);
  assert.ok(ids.includes("google"));
  assert.ok(ids.includes("bing"));
  assert.ok(ids.includes("baidu"), "regional Asian engine");
  assert.ok(ids.includes("yandex"), "regional European engine");
  assert.ok(ids.includes("sogou"), "China search engine");
  assert.ok(ids.includes("so360"), "China search engine");
  assert.ok(ids.includes("qmamu"), "India search engine");
  assert.ok(ids.includes("searxng-garuda"), "metasearch provider");
  assert.ok(ids.includes("google-video"), "video-specific search engine");
  assert.ok(ids.includes("social-searcher"), "social search provider");
  assert.ok(SEARCH_ENGINES.some((engine) => engine.kind === "video"));
});

await testAsync("search engines are personalised per country", async () => {
  const cnEngines = getSearchEnginesForCountry("CN");
  const ids = cnEngines.map((e) => e.id);
  assert.ok(ids.includes("baidu"), "China gets Baidu");
  assert.ok(ids.includes("google"), "China still gets global Google");

  const usEngines = getSearchEnginesForCountry("US");
  const usIds = usEngines.map((e) => e.id);
  assert.ok(usIds.includes("google"));
  assert.ok(!usIds.includes("baidu"), "US should not get China's Baidu");

  // A country's engine set differs from another's.
  assert.notDeepEqual(
    cnEngines.map((e) => e.id).sort(),
    usEngines.map((e) => e.id).sort(),
  );
});

await testAsync("discovery searches normal mode across categories", async () => {
  const { results, summary } = discoverWebsites({
    mode: "normal",
    category: "all",
    countryCode: "US",
  });
  assert.ok(results.length > 0, "should return normal-mode platforms");
  assert.ok(results.every((r) => r.mode === "normal"));
  assert.equal(summary.agent, "Atlas");
  assert.equal(summary.countryCode, "US");
  assert.ok(summary.enginesUsed.length > 0, "records which engines were used");
});

await testAsync("discovery searches adult mode across categories", async () => {
  const { results } = discoverWebsites({
    mode: "adult",
    category: "all",
    countryCode: "US",
  });
  assert.ok(results.length > 0, "should return adult-mode platforms");
  assert.ok(results.every((r) => r.mode === "adult"));
});

await testAsync("discovery covers all countries/continents with region-appropriate results", async () => {
  // Asia (China) -> Bilibili is a strong region match.
  const asian = discoverWebsites({ mode: "normal", countryCode: "CN" });
  assert.ok(
    asian.results.some((r) => r.id === "bilibili"),
    "China search surfaces Bilibili",
  );
  // Japan -> NicoNico.
  const jp = discoverWebsites({ mode: "normal", countryCode: "JP" });
  assert.ok(jp.results.some((r) => r.id === "niconico"), "Japan surfaces NicoNico");
  // India -> Josh/Moj short-form.
  const india = discoverWebsites({ mode: "normal", countryCode: "IN" });
  assert.ok(
    india.results.some((r) => r.id === "josh" || r.id === "moj"),
    "India surfaces regional short-form platforms",
  );
  // South America (Brazil) -> Globoplay.
  const br = discoverWebsites({ mode: "normal", countryCode: "BR" });
  assert.ok(br.results.some((r) => r.id === "globoplay"), "Brazil surfaces Globoplay");
});

await testAsync("discovered sites can be added, listed, and removed", async () => {
  window.localStorage.removeItem("omnvid.discovery.v1");
  window.localStorage.removeItem("omnvid.platforms.runtime.v1");
  window.localStorage.removeItem("omnvid.adult-sites.runtime.v1");

  const { results } = discoverWebsites({ mode: "normal", countryCode: "IN" });
  const target = results.find((r) => r.id === "josh");
  assert.ok(target, "found Josh in India results");
  addDiscoveredSite(target);

  const listed = listDiscoveredSites();
  assert.ok(listed.some((s) => s.id === "josh"), "Josh is in discovered list");

  // Added normal platform is wired into the live platform list.
  const { getAllPlatforms } = await import("@/lib/platforms");
  assert.ok(
    getAllPlatforms().some((p) => p.id === "disc_josh"),
    "discovered platform appears in live list",
  );

  removeDiscoveredSite("josh");
  assert.ok(
    !listDiscoveredSites().some((s) => s.id === "josh"),
    "Josh removed from discovered list",
  );
  assert.ok(
    !getAllPlatforms().some((p) => p.id === "disc_josh"),
    "removed platform gone from live list",
  );
});

await testAsync("adult discovered sites wire into the live adult-site list", async () => {
  window.localStorage.removeItem("omnvid.discovery.v1");
  window.localStorage.removeItem("omnvid.adult-sites.runtime.v1");

  const { results } = discoverWebsites({ mode: "adult", countryCode: "US" });
  const target = results.find((r) => r.id === "pornhub");
  assert.ok(target);
  addDiscoveredSite(target);

  const { validAdultSites } = await import("@/lib/adult-sites");
  assert.ok(
    validAdultSites().some((s) => s.id === "pornhub"),
    "adult discovered site appears in Adult Mode",
  );
});

console.log("\nCustom-category normalization (PR #54 post-hydration crash regression)");
test("malformed stored custom category (missing subcategories) is normalized, not crashed", () => {
  const owner = getAccount().ownerProfileId;
  const fresh = createProfile(owner, { name: "Norm", avatar: "🦉" });
  const pid = fresh.id;
  // Simulate stale localStorage: a custom category written before the
  // hierarchical shape existed (no `subcategories`). Before the fix,
  // category-browse.tsx did `category.subcategories.find(...)` and threw
  // "Cannot read properties of undefined" on the first post-hydration render.
  window.localStorage.setItem(
    "omnvid.categories.v1",
    JSON.stringify({
      [pid]: [
        { id: "cat_bad", name: "Bad", icon: "✨", color: "#64748b", description: "d", custom: true },
      ],
    }),
  );
  const cats = getCategories(pid);
  const bad = cats.find((c) => c.id === "cat_bad");
  assert.ok(bad, "malformed category still surfaced");
  assert.ok(Array.isArray(bad.subcategories), "subcategories normalized to an array");
  assert.equal(bad.subcategories.length, 0);
  // The exact expression that threw in category-browse.tsx before the fix.
  const activeSubcategory = bad.subcategories.find((s) => s.id === null) ?? null;
  assert.equal(activeSubcategory, null);
  const resolved = resolveCategory(pid, "cat_bad");
  assert.ok(resolved);
  assert.ok(Array.isArray(resolved.subcategories));
  window.localStorage.removeItem("omnvid.categories.v1");
  deleteProfile(fresh.id);
});

test("malformed stored subcategory (missing topics) is normalized", () => {
  const owner = getAccount().ownerProfileId;
  const fresh = createProfile(owner, { name: "Norm2", avatar: "🦉" });
  const pid = fresh.id;
  window.localStorage.setItem(
    "omnvid.categories.v1",
    JSON.stringify({
      [pid]: [
        {
          id: "cat_bad2",
          name: "Bad2",
          icon: "✨",
          color: "#64748b",
          description: "d",
          custom: true,
          subcategories: [{ id: "sub_bad", name: "Sub" }],
        },
      ],
    }),
  );
  const resolved = resolveCategory(pid, "cat_bad2");
  assert.ok(resolved);
  const sub = resolved.subcategories[0];
  assert.ok(Array.isArray(sub.topics), "subcategory.topics normalized to an array");
  assert.equal(sub.topics.length, 0);
  window.localStorage.removeItem("omnvid.categories.v1");
  deleteProfile(fresh.id);
});


console.log("\nChannel engagement prototype");
const {
  listChannelFollowers,
  isChannelFollowed,
  toggleChannelFollow,
  listChannelAccessHolders,
  getChannelAccessHolder,
  activateFreeChannelAccess,
  requestPaidChannelAccess,
  requestChannelAccessCancellation,
  reconcileChannelAccess,
} = await import("@/lib/channel-engagement");

test("Personal and Community follows are independent and channel-scoped", () => {
  window.localStorage.removeItem("omnvid.channel-engagement.v1");
  assert.equal(toggleChannelFollow("viewer-a", "same-channel", "personal"), true);
  assert.equal(isChannelFollowed("viewer-a", "same-channel", "personal"), true);
  assert.equal(isChannelFollowed("viewer-a", "same-channel", "community"), false);
  assert.equal(toggleChannelFollow("viewer-b", "same-channel", "community"), true);
  assert.equal(listChannelFollowers("same-channel", "personal").length, 1);
  assert.equal(listChannelFollowers("same-channel", "community").length, 1);
  assert.equal(toggleChannelFollow("viewer-a", "same-channel", "personal"), false);
  assert.equal(listChannelFollowers("same-channel", "personal").length, 0);
});

test("Free access requires an explicit activation and paid access never activates locally", () => {
  window.localStorage.removeItem("omnvid.channel-engagement.v1");
  assert.equal(activateFreeChannelAccess("viewer", "personal-1", "personal", false).status, "disabled");
  const free = activateFreeChannelAccess("viewer", "personal-1", "personal", true);
  assert.equal(free.status, "activated");
  assert.equal(free.record.tier, "free");
  const paid = requestPaidChannelAccess(99, true);
  assert.deepEqual(paid, { status: "payment_required", amount: 99 });
  assert.equal(listChannelAccessHolders("personal-1", "personal").length, 1);
  assert.equal(listChannelAccessHolders("personal-1", "personal")[0].tier, "free");
  assert.equal(activateFreeChannelAccess("viewer", "community-1", "community", true).status, "activated");
  assert.equal(getChannelAccessHolder("viewer", "community-1", "community").tier, "free");
});

test("Cancellation within 24 hours revokes access immediately", () => {
  window.localStorage.removeItem("omnvid.channel-engagement.v1");
  activateFreeChannelAccess("viewer", "cancel-now", "personal", true);
  const result = requestChannelAccessCancellation("viewer", "cancel-now", "personal");
  assert.equal(result.within24Hours, true);
  assert.equal(getChannelAccessHolder("viewer", "cancel-now", "personal"), undefined);
});

test("Free access renews on the first of the month at the current channel price", () => {
  const key = "omnivid.channel-engagement.v1";
  const past = new Date(Date.now() - 1000).toISOString();
  window.localStorage.setItem(key, JSON.stringify({
    followers: [],
    subscriptions: [{
      id: "sub-price-change", profileId: "viewer", channelId: "price-change",
      channelKind: "personal", tier: "free", status: "active",
      activatedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
      monthlyPrice: 0, nextRenewalAt: past, accessUntil: past,
    }],
    memberships: [],
  }));
  reconcileChannelAccess("price-change", "personal", 99, true, true);
  const renewed = JSON.parse(window.localStorage.getItem(key)).subscriptions[0];
  assert.equal(renewed.status, "payment_required");
  assert.equal(renewed.monthlyPrice, 99);
  assert.equal(getChannelAccessHolder("viewer", "price-change", "personal"), undefined);
});

test("Free access renews for the next calendar month when the current price remains zero", () => {
  const key = "omnivid.channel-engagement.v1";
  const past = new Date(Date.now() - 1000).toISOString();
  window.localStorage.setItem(key, JSON.stringify({
    followers: [],
    subscriptions: [],
    memberships: [{
      id: "member-free-renew", profileId: "viewer", channelId: "free-renew",
      channelKind: "community", tier: "free", status: "active",
      activatedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
      monthlyPrice: 0, nextRenewalAt: past, accessUntil: past,
    }],
  }));
  reconcileChannelAccess("free-renew", "community", 0, true, false);
  const renewed = JSON.parse(window.localStorage.getItem(key)).memberships[0];
  assert.equal(renewed.status, "active");
  assert.ok(Date.parse(renewed.nextRenewalAt) > Date.now());
  assert.ok(getChannelAccessHolder("viewer", "free-renew", "community"));
});

test("Cancellation after 24 hours preserves access until the calendar month ends", () => {
  const key = "omnivid.channel-engagement.v1";
  window.localStorage.setItem(key, JSON.stringify({
    followers: [],
    subscriptions: [],
    memberships: [{
      id: "member-cancel-later", profileId: "viewer", channelId: "cancel-later",
      channelKind: "community", tier: "free", status: "active",
      activatedAt: new Date(Date.now() - 25 * 60 * 60 * 1000).toISOString(),
      monthlyPrice: 0, nextRenewalAt: new Date(Date.now() + 86400000).toISOString(),
      accessUntil: new Date(Date.now() + 2 * 86400000).toISOString(),
    }],
  }));
  const result = requestChannelAccessCancellation("viewer", "cancel-later", "community");
  assert.equal(result.within24Hours, false);
  assert.ok(result.record.accessUntil);
  assert.ok(getChannelAccessHolder("viewer", "cancel-later", "community"));
});

const { platformTypeForName } = await import("@/lib/platforms");
const { platformsForScope, platformsForContinent } = await import("@/lib/country-platforms");
const { pinterestProvider } = await import("@/lib/aggregator/providers/pinterest");
const { facebookProvider } = await import("@/lib/aggregator/providers/facebook");

test("classifies creator, OTT, TV, education and animation providers separately", () => {
  assert.equal(platformTypeForName("YouTube"), "creator");
  assert.equal(platformTypeForName("Facebook Videos"), "creator");
  assert.equal(platformTypeForName("Instagram Videos & Reels"), "creator");
  assert.equal(platformTypeForName("Pinterest Video"), "creator");
  assert.equal(platformTypeForName("Snapchat Spotlight"), "creator");
  assert.equal(platformTypeForName("Netflix"), "ott");
  assert.equal(platformTypeForName("Crunchyroll"), "animation");
  assert.equal(platformTypeForName("Bilibili"), "animation");
  assert.equal(platformTypeForName("Super Cartoons"), "animation");
  assert.equal(platformTypeForName("JioHotstar"), "ott");
  assert.equal(platformTypeForName("Armenia TV"), "tv");
  assert.equal(platformTypeForName("BBC News"), "tv");
  assert.equal(platformTypeForName("Coursera"), "education");
  assert.equal(platformTypeForName("Khan Academy"), "education");
  assert.equal(platformTypeForName("NPTEL"), "education");
  assert.equal(platformTypeForName("SWAYAM"), "education");
  for (const name of ["DIKSHA", "ePathshala", "CEC", "Smart Education of China", "UTokyo OCW", "KOCW", "FUN-MOOC", "openHPI", "UNED Abierta", "uLesson", "Inspire", "Hello Tutor", "e-Aulas USP", "ClickView", "FreeSchool", "ETV", "TED-Ed"]) {
    assert.equal(platformTypeForName(name), "education", name);
  }
});

test("global and Indian platform directories include social video sources", () => {
  const global = platformsForScope("WORLD").map((entry) => entry.name);
  const india = platformsForScope("IN").map((entry) => entry.name);
  for (const name of ["Facebook Videos", "Facebook Reels", "Instagram Videos & Reels", "Pinterest Video", "Snapchat Spotlight"]) {
    assert.ok(global.includes(name), name + " missing from Global");
    assert.ok(india.includes(name), name + " missing from India");
  }
});

test("Global directory excludes India-only platforms and services", () => {
  const global = platformsForScope("WORLD").map((entry) => entry.name);
  const india = platformsForScope("IN").map((entry) => entry.name);
  for (const name of ["Moj", "Josh", "Chingari", "ShareChat", "JioHotstar", "ZEE5", "SonyLIV"]) {
    assert.ok(!global.includes(name), name + " must not appear in Global");
    assert.ok(india.includes(name), name + " must remain in India");
  }
  assert.ok(global.includes("YouTube"));
  for (const name of ["Coursera", "edX", "Khan Academy", "MIT OpenCourseWare"]) {
    assert.ok(global.includes(name), name + " must appear in Global");
  }
  for (const name of ["NPTEL", "SWAYAM", "DIKSHA", "ePathshala", "CEC"]) {
    assert.ok(india.includes(name), name + " must appear in India");
  }
  for (const name of ["Smart Education of China", "UTokyo OCW", "KOCW"]) assert.ok(platformsForScope("CN").some((entry) => entry.name === name) || platformsForScope("JP").some((entry) => entry.name === name) || platformsForScope("KR").some((entry) => entry.name === name), name + " must appear in its country directory");
});

test("continent directory aggregates video platforms across its countries", () => {
  const asia = platformsForContinent("asia").map((entry) => entry.name);
  assert.ok(asia.includes("YouTube"));
  assert.ok(asia.includes("JioHotstar"));
  assert.ok(asia.includes("Armenia TV"));
  for (const name of ["Smart Education of China", "UTokyo OCW", "KOCW", "NPTEL", "SWAYAM", "DIKSHA"]) assert.ok(asia.includes(name), name + " must appear in Asia");
  const europe = platformsForContinent("europe").map((entry) => entry.name);
  for (const name of ["FUN-MOOC", "openHPI", "UNED Abierta"]) assert.ok(europe.includes(name), name + " must appear in Europe");
  const africa = platformsForContinent("africa").map((entry) => entry.name);
  for (const name of ["uLesson", "Inspire", "Hello Tutor"]) assert.ok(africa.includes(name), name + " must appear in Africa");
  const southAmerica = platformsForContinent("south-america").map((entry) => entry.name);
  assert.ok(southAmerica.includes("e-Aulas USP"));
  const oceania = platformsForContinent("oceania").map((entry) => entry.name);
  for (const name of ["ClickView", "FreeSchool", "ETV"]) assert.ok(oceania.includes(name), name + " must appear in Oceania");
});

test("Pinterest provider reads only connected-account video Pins with the official API", () => {
  assert.deepEqual(pinterestProvider.requiredEnv, ["PINTEREST_ACCESS_TOKEN"]);
  assert.ok(pinterestProvider.feeds.includes("shorts"));
  assert.equal(pinterestProvider.countryIndependent, true);
});

test("Facebook provider reads Page video posts with Page credentials", () => {
  assert.deepEqual(facebookProvider.requiredEnv, ["FACEBOOK_PAGE_ID", "FACEBOOK_PAGE_ACCESS_TOKEN"]);
  assert.equal(facebookProvider.countryIndependent, true);
  assert.ok(facebookProvider.feeds.includes("latest"));
  assert.equal(facebookProvider.feeds.includes("shorts"), false);
});

test("Chaupal and other Indian catalogue services are OTT, not video sharing", async () => {
  const { platformTypeForName } = await import("@/lib/platforms");
  for (const name of ["Chaupal", "Stage", "Sun NXT", "Aha", "Hoichoi", "ManoramaMAX", "Addatimes", "JioHotstar", "ZEE5", "SonyLIV"]) {
    assert.equal(platformTypeForName(name), "ott", name);
  }
  for (const name of ["YouTube", "Moj", "Josh", "ShareChat", "Dailymotion", "Vimeo", "PeerTube"]) {
    assert.equal(platformTypeForName(name), "creator", name);
  }
});

test("IPTV-org is listed as a TV IPTV source, not an OTT or creator platform", async () => {
  const { platforms, platformTypeForName, platformTvSubtypeForName } = await import("@/lib/platforms");
  const iptv = platforms.find((item) => item.id === "iptv-org");
  assert.ok(iptv);
  assert.equal(iptv.url, "https://iptv-org.github.io/");
  assert.equal(iptv.type, "tv");
  assert.equal(iptv.tvSubtype, "iptv");
  assert.equal(platformTypeForName("IPTV-org"), "tv");
  assert.equal(platformTvSubtypeForName("IPTV-org"), "iptv");
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
