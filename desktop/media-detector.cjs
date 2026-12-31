"use strict";

const MEDIA_EXTENSIONS = /\.(?:mp4|m4v|webm|ogv|ogg|mov|mkv|mp3|m4a|aac|opus|ogg|wav|flac|m3u8|mpd|m4s|mp4a|ts)(?:$|[?#])/i;
const MANIFEST_EXTENSIONS = /\.(?:m3u8|mpd)(?:$|[?#])/i;
const DIRECT_VIDEO_EXTENSIONS = /\.(?:mp4|m4v|webm|ogv|ogg|mov|mkv)(?:$|[?#])/i;
const DIRECT_AUDIO_EXTENSIONS = /\.(?:mp3|m4a|aac|opus|wav|flac)(?:$|[?#])/i;
const MAX_ITEMS = 250;
const MAX_MANIFEST_BYTES = 2 * 1024 * 1024;
const PLAYER_INSPECTOR_PREFIX = "__OMNVID_MEDIA_ELEMENT__";

const PAGE_INSPECTOR = `(() => {
  if (window.__omnvidMediaInspector) return;
  window.__omnvidMediaInspector = true;
  const seen = new WeakSet();
  const report = element => {
    try {
      const source = element.currentSrc || element.getAttribute("src") || "";
      const sourceNode = element.querySelector("source[src]");
      const tracks = [];
      try { for (const track of Array.from(element.audioTracks || [])) tracks.push({ type: "audio", language: track.language || "", label: track.label || "", enabled: Boolean(track.enabled) }); } catch (_) {}
      try { for (const track of Array.from(element.textTracks || [])) tracks.push({ type: "text", language: track.language || "", label: track.label || "", mode: track.mode || "" }); } catch (_) {}
      const payload = {
        tag: element.tagName.toLowerCase(), source,
        src: element.getAttribute("src") || (sourceNode && sourceNode.getAttribute("src")) || "",
        mimeType: (sourceNode && sourceNode.getAttribute("type")) || element.getAttribute("type") || "",
        duration: Number.isFinite(element.duration) ? element.duration : null,
        width: element.videoWidth || 0, height: element.videoHeight || 0,
        readyState: element.readyState, paused: Boolean(element.paused), tracks
      };
      if (payload.source || payload.src || element.srcObject) console.debug("__OMNVID_MEDIA_ELEMENT__" + JSON.stringify(payload));
    } catch (_) {}
  };
  const attach = element => {
    if (seen.has(element)) return;
    seen.add(element);
    ["loadedmetadata", "durationchange", "play", "playing", "emptied", "loadeddata", "resize"].forEach(name => element.addEventListener(name, () => report(element), { passive: true }));
    report(element);
  };
  const scan = root => {
    if (!root || !root.querySelectorAll) return;
    root.querySelectorAll("video,audio").forEach(attach);
    if (root.matches && root.matches("video,audio")) attach(root);
  };
  scan(document);
  const observer = new MutationObserver(records => {
    for (const record of records) {
      if (record.type === "childList") record.addedNodes.forEach(scan);
      else if (record.target && record.target.closest) {
        const element = record.target.closest("video,audio");
        if (element) report(element);
      }
    }
  });
  if (document.documentElement) observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["src", "type"] });
  document.addEventListener("play", event => { if (event.target && /^(VIDEO|AUDIO)$/.test(event.target.tagName)) report(event.target); }, true);
})();`;

function classify(url, mimeType = "", resourceType = "") {
  const lowerMime = String(mimeType).split(";")[0].trim().toLowerCase();
  const path = (() => { try { return new URL(url).pathname; } catch { return url; } })();
  if (MANIFEST_EXTENSIONS.test(url) || /mpegurl|dash\+xml/i.test(lowerMime)) {
    return lowerMime.includes("dash") || /\.mpd(?:$|[?#])/i.test(url) ? "dash" : "hls";
  }
  if (DIRECT_VIDEO_EXTENSIONS.test(url) || lowerMime.startsWith("video/")) return "video";
  if (DIRECT_AUDIO_EXTENSIONS.test(url) || lowerMime.startsWith("audio/")) return "audio";
  if (/\.(?:m4s|ts)(?:$|[?#])/i.test(url)) return "segment";
  if (resourceType === "Media" && MEDIA_EXTENSIONS.test(url)) return "media";
  if (MEDIA_EXTENSIONS.test(path)) return "media";
  return null;
}

function parseAttributeList(value) {
  const result = {};
  const re = /([A-Z0-9-]+)=("(?:[^"\\]|\\.)*"|[^,]*)/gi;
  let match;
  while ((match = re.exec(value))) result[match[1].toUpperCase()] = match[2].replace(/^"|"$/g, "");
  return result;
}

function parseHlsManifest(text, manifestUrl) {
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const variants = [];
  const audioTracks = [];
  let drmProtected = false;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (line.startsWith("#EXT-X-KEY:") || line.startsWith("#EXT-X-SESSION-KEY:")) {
      const attrs = parseAttributeList(line.slice(line.indexOf(":") + 1));
      const method = attrs.METHOD || "NONE";
      const keyFormat = attrs.KEYFORMAT || "identity";
      if (method === "SAMPLE-AES" || method === "SAMPLE-AES-CTR" || (method !== "NONE" && keyFormat !== "identity")) drmProtected = true;
    } else if (line.startsWith("#EXT-X-STREAM-INF:")) {
      const attrs = parseAttributeList(line.slice(line.indexOf(":") + 1));
      const uri = lines.slice(i + 1).find(candidate => !candidate.startsWith("#"));
      if (!uri) continue;
      let url;
      try { url = new URL(uri, manifestUrl).toString(); } catch { continue; }
      variants.push({
        url,
        bandwidth: Number(attrs.BANDWIDTH) || null,
        averageBandwidth: Number(attrs["AVERAGE-BANDWIDTH"]) || null,
        resolution: attrs.RESOLUTION || null,
        codecs: attrs.CODECS || null,
        audioGroup: attrs.AUDIO || null,
      });
    } else if (line.startsWith("#EXT-X-MEDIA:")) {
      const attrs = parseAttributeList(line.slice(line.indexOf(":") + 1));
      if (attrs.TYPE !== "AUDIO") continue;
      let url = manifestUrl;
      if (attrs.URI) {
        try { url = new URL(attrs.URI, manifestUrl).toString(); } catch { /* keep manifest URL */ }
      }
      audioTracks.push({
        url,
        groupId: attrs["GROUP-ID"] || null,
        name: attrs.NAME || null,
        language: attrs.LANGUAGE || attrs["ASSOC-LANGUAGE"] || null,
        isDefault: attrs.DEFAULT === "YES",
        isAutoselect: attrs.AUTOSELECT === "YES",
      });
    }
  }
  return { variants, audioTracks, isMasterPlaylist: variants.length > 0, drmProtected };
}

function parseDashManifest(text, manifestUrl) {
  const representations = [];
  const audioTracks = [];
  const adaptationBlocks = text.match(/<AdaptationSet\b[\s\S]*?<\/AdaptationSet>/gi) || [];
  for (const block of adaptationBlocks) {
    const contentType = (block.match(/\bcontentType=["']([^"']+)/i) || [])[1] || "";
    const mimeType = (block.match(/\bmimeType=["']([^"']+)/i) || [])[1] || "";
    const language = (block.match(/\blang=["']([^"']+)/i) || [])[1] || null;
    const isAudio = contentType === "audio" || mimeType.startsWith("audio/");
    const reps = block.match(/<Representation\b[^>]*\/?>/gi) || [];
    for (const rep of reps) {
      const attrs = parseAttributeList(rep.replace(/^<Representation\s*/i, "").replace(/\/?>$/, "").replace(/\s+/g, ","));
      if (isAudio) {
        audioTracks.push({ id: attrs.ID || null, language, mimeType: attrs.MIMETYPE || mimeType || null, bandwidth: Number(attrs.BANDWIDTH) || null });
      } else {
        representations.push({
          id: attrs.ID || null,
          mimeType: attrs.MIMETYPE || mimeType || null,
          bandwidth: Number(attrs.BANDWIDTH) || null,
          width: Number(attrs.WIDTH) || null,
          height: Number(attrs.HEIGHT) || null,
          codecs: attrs.CODECS || null,
        });
      }
    }
  }
  return { representations, audioTracks, manifestUrl, drmProtected: /<ContentProtection\\b/i.test(text) };
}

class MediaDetector {
  constructor(webContents, emit) {
    this.webContents = webContents;
    this.emit = emit;
    this.items = new Map();
    this.pendingBodies = new Map();
    this.attached = false;
    this.onMessage = this.onMessage.bind(this);
    this.onDetach = this.onDetach.bind(this);
    this.onConsoleMessage = this.onConsoleMessage.bind(this);
  }

  attach() {
    if (this.attached || this.webContents.isDestroyed()) return;
    const debuggerApi = this.webContents.debugger;
    this.webContents.on("console-message", this.onConsoleMessage);
    try {
      if (!debuggerApi.isAttached()) debuggerApi.attach("1.3");
      debuggerApi.sendCommand("Network.enable", {
        maxTotalBufferSize: 20 * 1024 * 1024,
        maxResourceBufferSize: MAX_MANIFEST_BYTES,
      });
      debuggerApi.on("message", this.onMessage);
      debuggerApi.on("detach", this.onDetach);
      this.attached = true;
    } catch (error) {
      this.emit({ type: "detector-status", status: "unavailable", message: error.message || "Chromium network inspection could not start." });
    }
  }

  installPageInspector() {
    if (this.webContents.isDestroyed()) return;
    this.webContents.executeJavaScript(PAGE_INSPECTOR, true).catch(() => {});
  }

  onConsoleMessage(...args) {
    const details = args[1];
    const message = typeof details === "string" ? details : details?.message || args[2];
    if (typeof message !== "string" || !message.startsWith(PLAYER_INSPECTOR_PREFIX)) return;
    try {
      const player = JSON.parse(message.slice(PLAYER_INSPECTOR_PREFIX.length));
      if (!player || !["video", "audio"].includes(player.tag)) return;
      const url = typeof player.source === "string" && player.source ? player.source : (typeof player.src === "string" ? player.src : "");
      if (!url) return;
      this.upsert({
        id: "player:" + player.tag + ":" + url,
        url,
        kind: "player",
        mimeType: typeof player.mimeType === "string" ? player.mimeType : "",
        status: player.source && player.source.startsWith("blob:") ? "blob-player-source" : "player-element",
        source: "player-inspection",
        player: {
          tag: player.tag,
          src: player.src || "",
          currentSrc: player.source || "",
          duration: Number.isFinite(player.duration) ? player.duration : null,
          width: Number(player.width) || 0,
          height: Number(player.height) || 0,
          readyState: Number(player.readyState) || 0,
          paused: Boolean(player.paused),
          tracks: Array.isArray(player.tracks) ? player.tracks.slice(0, 32) : [],
        },
      });
    } catch { /* Ignore malformed page console messages. */ }
  }

  onDetach() {
    this.attached = false;
    this.emit({ type: "detector-status", status: "paused", message: "Chromium detached its network inspection session." });
  }

  onMessage(_event, method, params) {
    if (method === "Network.requestWillBeSent") {
      const request = params.request || {};
      const kind = classify(request.url, "", params.type || "");
      if (!kind) return;
      this.upsert({
        requestId: params.requestId,
        url: request.url,
        kind,
        mimeType: "",
        status: "requested",
        source: "network",
        frameId: params.frameId || null,
        initiator: params.initiator?.type || null,
      });
      return;
    }

    if (method === "Network.responseReceived") {
      const response = params.response || {};
      const headers = response.headers || {};
      const headerMime = response.mimeType || headers["content-type"] || headers["Content-Type"] || "";
      const kind = classify(response.url, headerMime, params.type || "");
      if (!kind) return;
      const item = this.upsert({
        requestId: params.requestId,
        url: response.url,
        kind,
        mimeType: String(headerMime).split(";")[0].toLowerCase(),
        status: response.status >= 400 ? "http-error" : "available",
        httpStatus: response.status,
        source: "network",
        frameId: params.frameId || null,
      });
      if ((kind === "hls" || kind === "dash") && response.status < 400) {
        this.pendingBodies.set(params.requestId, item.id);
      }
      return;
    }

    if (method === "Network.loadingFinished" && this.pendingBodies.has(params.requestId)) {
      const id = this.pendingBodies.get(params.requestId);
      this.pendingBodies.delete(params.requestId);
      this.readManifest(params.requestId, id);
    }
    if (method === "Network.loadingFailed") {
      this.pendingBodies.delete(params.requestId);
    }
  }

  async readManifest(requestId, id) {
    try {
      const result = await this.webContents.debugger.sendCommand("Network.getResponseBody", { requestId });
      const body = result.base64Encoded ? Buffer.from(result.body, "base64").toString("utf8") : result.body;
      if (!body || Buffer.byteLength(body, "utf8") > MAX_MANIFEST_BYTES) return;
      const item = this.items.get(id);
      if (!item) return;
      const details = item.kind === "hls"
        ? parseHlsManifest(body, item.url)
        : parseDashManifest(body, item.url);
      this.items.set(id, { ...item, details, status: "analyzed" });
      this.publish();
    } catch {
      // Chromium may discard response bodies for streaming/large requests.
    }
  }

  upsert(input) {
    const id = input.id || input.url;
    const previous = this.items.get(id);
    const next = {
      id,
      url: input.url,
      kind: input.kind,
      mimeType: input.mimeType || previous?.mimeType || "",
      status: input.status || previous?.status || "requested",
      httpStatus: input.httpStatus || previous?.httpStatus || null,
      source: input.source || "network",
      frameId: input.frameId || previous?.frameId || null,
      initiator: input.initiator || previous?.initiator || null,
      firstSeenAt: previous?.firstSeenAt || new Date().toISOString(),
      lastSeenAt: new Date().toISOString(),
      details: input.details || previous?.details || null,
      player: input.player || previous?.player || null,
    };
    this.items.delete(id);
    this.items.set(id, next);
    while (this.items.size > MAX_ITEMS) this.items.delete(this.items.keys().next().value);
    this.publish();
    return next;
  }

  getItem(url) {
    return this.items.get(url) || null;
  }

  publish() {
    this.emit({ type: "media-detected", items: Array.from(this.items.values()).slice(-MAX_ITEMS) });
  }

  clear() {
    this.items.clear();
    this.pendingBodies.clear();
    this.publish();
  }

  destroy() {
    if (this.webContents.isDestroyed()) return;
    const debuggerApi = this.webContents.debugger;
    try {
      debuggerApi.removeListener("message", this.onMessage);
      debuggerApi.removeListener("detach", this.onDetach);
      this.webContents.removeListener("console-message", this.onConsoleMessage);
      if (debuggerApi.isAttached()) debuggerApi.detach();
    } catch { /* ignore shutdown races */ }
    this.attached = false;
  }
}

module.exports = { MediaDetector, classify, parseHlsManifest, parseDashManifest };
