"use strict";

const { spawn } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const dns = require("node:dns").promises;
const net = require("node:net");
const { app, dialog } = require("electron");

const FORMAT_CONFIG = {
  mp4: { extension: ".mp4", label: "MP4 video" },
  mkv: { extension: ".mkv", label: "MKV video" },
  webm: { extension: ".webm", label: "WebM video" },
  mp3: { extension: ".mp3", label: "MP3 audio" },
  m4a: { extension: ".m4a", label: "M4A audio" },
};

function isPrivateAddress(address) {
  if (net.isIPv4(address)) {
    const parts = address.split(".").map(Number);
    const a = parts[0], b = parts[1];
    return a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
  }
  const value = address.toLowerCase();
  if (value === "::1" || value === "::" || value.startsWith("fc") || value.startsWith("fd") || value.startsWith("fe8") || value.startsWith("fe9") || value.startsWith("fea") || value.startsWith("feb")) return true;
  const mapped = value.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  return mapped ? isPrivateAddress(mapped[1]) : false;
}

async function safeHttpUrl(value, label) {
  let parsed;
  try { parsed = new URL(value); } catch { throw new Error("Invalid " + label + " URL."); }
  if (!["http:", "https:"].includes(parsed.protocol)) throw new Error("Only HTTP(S) " + label + " URLs are supported.");
  const hostname = parsed.hostname.toLowerCase();
  if (hostname === "localhost" || hostname.endsWith(".localhost") || hostname.endsWith(".local") || hostname.endsWith(".internal")) {
    throw new Error("Private and local network media sources are not allowed.");
  }
  let addresses;
  try {
    addresses = net.isIP(hostname) ? [{ address: hostname }] : await dns.lookup(hostname, { all: true, verbatim: true });
  } catch {
    throw new Error("The media host could not be resolved.");
  }
  if (!addresses.length || addresses.some(entry => isPrivateAddress(entry.address))) {
    throw new Error("Private and local network media sources are not allowed.");
  }
  return parsed.toString();
}

function safeBaseName(value) {
  return String(value || "omnivid-download")
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120) || "omnivid-download";
}

class MediaDownloadManager {
  constructor(win, webContents, emit) {
    this.win = win;
    this.webContents = webContents;
    this.emit = emit;
    this.active = new Set();
    this.ffmpegPath = null;
    try { this.ffmpegPath = require("ffmpeg-static"); } catch { /* optional until installed */ }
  }

  send(payload) {
    this.emit({ type: "media-download-status", ...payload });
  }

  async headersFor(url, referer) {
    const headers = ["User-Agent: " + this.webContents.getUserAgent()];
    if (referer) headers.push("Referer: " + referer);
    try {
      const cookies = await this.webContents.session.cookies.get({ url });
      if (cookies.length) headers.push("Cookie: " + cookies.map(cookie => cookie.name + "=" + cookie.value).join("; "));
    } catch { /* some hosts do not expose cookies */ }
    return headers.join("\r\n") + "\r\n";
  }

  async download(options = {}) {
    const id = "download-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8);
    try {
      if (!this.ffmpegPath) throw new Error("FFmpeg is not installed in this desktop build. Reinstall the app with its bundled FFmpeg dependency.");
      const format = FORMAT_CONFIG[options.format];
      if (!format) throw new Error("Choose a supported output format.");
      const manifestUrl = safeHttpUrl(options.manifestUrl || options.url, "media source");
      const variantUrl = options.variantUrl ? safeHttpUrl(options.variantUrl, "video variant") : "";
      const audioTrackUrl = options.audioTrackUrl ? safeHttpUrl(options.audioTrackUrl, "audio track") : "";
      const referer = typeof options.referer === "string" ? options.referer.slice(0, 2048) : "";
      const baseName = safeBaseName(options.filename);
      const defaultPath = path.join(app.getPath("downloads"), baseName + format.extension);
      const save = await dialog.showSaveDialog(this.win, {
        title: "Save media from Master Player",
        defaultPath,
        filters: [{ name: format.label, extensions: [format.extension.slice(1)] }],
      });
      if (save.canceled || !save.filePath) {
        this.send({ id, status: "cancelled", message: "Download cancelled." });
        return;
      }

      const args = ["-hide_banner", "-y", "-loglevel", "warning", "-progress", "pipe:1", "-nostats"];
      const primaryUrl = variantUrl || manifestUrl;
      args.push("-protocol_whitelist", "http,https,tcp,tls,crypto", "-headers", await this.headersFor(primaryUrl, referer), "-i", primaryUrl);
      if (audioTrackUrl && audioTrackUrl !== primaryUrl) {
        args.push("-protocol_whitelist", "http,https,tcp,tls,crypto", "-headers", await this.headersFor(audioTrackUrl, referer), "-i", audioTrackUrl);
      }

      const audioOnly = options.mediaType === "audio" || options.format === "mp3" || options.format === "m4a";
      if (audioOnly) {
        args.push("-vn");
        if (audioTrackUrl && audioTrackUrl !== primaryUrl) args.push("-map", "1:a:0?");
        else if (options.audioLanguage && /^[a-zA-Z0-9-]{2,16}$/.test(options.audioLanguage)) args.push("-map", "0:a:m:language:" + options.audioLanguage + "?");
        else args.push("-map", "0:a:0?");
        if (options.format === "mp3") args.push("-c:a", "libmp3lame", "-q:a", "2");
        else args.push("-c:a", "aac", "-b:a", "192k");
      } else {
        args.push("-map", "0:v:0?");
        if (audioTrackUrl && audioTrackUrl !== primaryUrl) args.push("-map", "1:a:0?");
        else if (options.audioLanguage && /^[a-zA-Z0-9-]{2,16}$/.test(options.audioLanguage)) args.push("-map", "0:a:m:language:" + options.audioLanguage + "?");
        else args.push("-map", "0:a:0?");
        const height = Number(options.qualityHeight);
        if (!variantUrl && Number.isInteger(height) && height >= 144 && height <= 4320) {
          args.push("-vf", "scale=-2:min(ih\\," + height + ")");
        }
        if (options.format === "mp4") {
          if (variantUrl) args.push("-c:v", "copy");
          else args.push("-c:v", "libx264", "-preset", "veryfast", "-crf", "20");
          args.push("-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart");
        } else if (options.format === "webm") args.push("-c:v", "libvpx-vp9", "-deadline", "good", "-cpu-used", "4", "-c:a", "libopus");
        else if (Number.isInteger(height) && height >= 144 && !variantUrl) args.push("-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-c:a", "copy");
        else args.push("-c", "copy");
      }
      args.push(save.filePath);

      this.send({ id, status: "starting", message: "Starting FFmpeg media processing.", filePath: save.filePath });
      const child = spawn(this.ffmpegPath, args, { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
      this.active.add(child);
      let stderr = "";
      let progressLine = "";
      child.stdout.on("data", chunk => {
        progressLine += chunk.toString();
        const lines = progressLine.split(/\r?\n/);
        progressLine = lines.pop() || "";
        const time = lines.find(line => line.startsWith("out_time="));
        if (time) this.send({ id, status: "processing", message: "Processing media · " + time.slice(9) });
      });
      child.stderr.on("data", chunk => {
        stderr = (stderr + chunk.toString()).slice(-5000);
      });
      child.on("error", error => {
        this.active.delete(child);
        this.send({ id, status: "error", message: error.message || "FFmpeg could not start." });
      });
      child.on("close", code => {
        this.active.delete(child);
        if (code === 0) {
          this.send({ id, status: "complete", message: "Media file saved.", filePath: save.filePath });
        } else {
          try { if (fs.existsSync(save.filePath)) fs.unlinkSync(save.filePath); } catch { /* ignore partial-file cleanup errors */ }
          this.send({ id, status: "error", message: "FFmpeg exited with code " + code + ". " + stderr.slice(-1200) });
        }
      });
    } catch (error) {
      this.send({ id, status: "error", message: error instanceof Error ? error.message : "Media download failed." });
    }
  }

  destroy() {
    for (const child of this.active) {
      try { child.kill(); } catch { /* ignore shutdown races */ }
    }
    this.active.clear();
  }
}

module.exports = { MediaDownloadManager, FORMAT_CONFIG };
