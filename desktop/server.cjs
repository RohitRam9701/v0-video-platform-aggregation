"use strict";

/**
 * Starts the bundled Next.js production server on a free local port and waits
 * until it responds. This lets the packaged desktop app run the full Next.js
 * application (including API routes) locally, with no external server.
 *
 * Falls back to null when no build is present — the main process then loads a
 * configured URL (or http://localhost:3000 for dev, where `next dev` runs
 * separately).
 */

const { spawn } = require("child_process");
const net = require("net");
const path = require("path");
const fs = require("fs");

async function startAppServer() {
  const appRoot = path.join(__dirname, "..");
  const buildDir = path.join(appRoot, ".next");

  if (!fs.existsSync(path.join(buildDir, "BUILD_ID"))) {
    return null;
  }

  // Resolve the Next.js CLI entry.
  let nextBin;
  try {
    nextBin = require.resolve("next/dist/bin/next");
  } catch (_) {
    return null;
  }

  const port = await getFreePort();
  const child = spawn(process.execPath, [nextBin, "start", "-p", String(port)], {
    cwd: appRoot,
    env: { ...process.env, PORT: String(port), HOSTNAME: "127.0.0.1" },
    stdio: "ignore",
  });
  child.on("exit", (code) => {
    if (code !== null && code !== 0) {
      console.error("[omnvid] bundled Next.js server exited with code", code);
    }
  });

  const url = `http://127.0.0.1:${port}`;
  await waitForServer(url);
  return url;
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const port = srv.address().port;
      srv.close(() => resolve(port));
    });
  });
}

function waitForServer(url) {
  const start = Date.now();
  const tick = async () => {
    try {
      const res = await fetch(url + "/api/status");
      if (res.ok) return;
    } catch (_) {
      // not up yet
    }
    if (Date.now() - start > 30000) return; // give up; caller falls back
    setTimeout(tick, 300);
  };
  return new Promise((resolve) => {
    tick().then(resolve);
  });
}

module.exports = { startAppServer };
