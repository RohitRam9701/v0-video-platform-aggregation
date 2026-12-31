"use strict";

const assert = require("node:assert/strict");
const { classify, parseHlsManifest, parseDashManifest } = require("../desktop/media-detector.cjs");

assert.equal(classify("https://cdn.example/video.mp4?token=x"), "video");
assert.equal(classify("https://cdn.example/audio.m4a"), "audio");
assert.equal(classify("https://cdn.example/master.m3u8?token=x", "application/vnd.apple.mpegurl"), "hls");
assert.equal(classify("https://cdn.example/manifest.mpd", "application/dash+xml"), "dash");
assert.equal(classify("https://cdn.example/chunk-01.m4s"), "segment");
assert.equal(classify("https://example.com/page.html"), null);

const hls = parseHlsManifest([
  "#EXTM3U",
  '#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="audio",NAME="English",LANGUAGE="en",DEFAULT=YES,URI="audio-en.m3u8"',
  '#EXT-X-STREAM-INF:BANDWIDTH=2500000,RESOLUTION=1280x720,CODECS="avc1.4d401f,mp4a.40.2",AUDIO="audio"',
  "video-720.m3u8",
  '#EXT-X-STREAM-INF:BANDWIDTH=5000000,RESOLUTION=1920x1080,AUDIO="audio"',
  "video-1080.m3u8",
].join("\n"), "https://cdn.example/master.m3u8");
assert.equal(hls.isMasterPlaylist, true);
assert.equal(hls.variants.length, 2);
assert.equal(hls.variants[0].resolution, "1280x720");
assert.equal(hls.variants[1].url, "https://cdn.example/video-1080.m3u8");
assert.equal(hls.audioTracks[0].language, "en");

const dash = parseDashManifest(
  '<MPD><Period><AdaptationSet contentType="video" mimeType="video/mp4"><Representation id="v1" bandwidth="3000000" width="1920" height="1080" codecs="avc1"/></AdaptationSet><AdaptationSet contentType="audio" mimeType="audio/mp4" lang="hi"><Representation id="a1" bandwidth="128000" codecs="mp4a"/></AdaptationSet></Period></MPD>',
  "https://cdn.example/manifest.mpd",
);
assert.equal(dash.representations.length, 1);
assert.equal(dash.representations[0].height, 1080);
assert.equal(dash.audioTracks.length, 1);
assert.equal(dash.audioTracks[0].language, "hi");

const protectedHls = parseHlsManifest('#EXTM3U\n#EXT-X-KEY:METHOD=SAMPLE-AES,URI="skd://key",KEYFORMAT="com.apple.streamingkeydelivery"\n#EXTINF:6,\nsegment.ts', "https://cdn.example/protected.m3u8");
assert.equal(protectedHls.drmProtected, true);
const protectedDash = parseDashManifest('<MPD><Period><AdaptationSet><ContentProtection schemeIdUri="urn:uuid:test"/></AdaptationSet></Period></MPD>', "https://cdn.example/protected.mpd");
assert.equal(protectedDash.drmProtected, true);

console.log("Master Player media detector tests passed.");
