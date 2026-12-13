"use strict";

const { app, utilityProcess } = require("electron");
const net = require("net");
const path = require("path");
const fs = require("fs");

let serverProcess = null;

async function startAppServer() {
  const appRoot = path.resolve(__dirname, "..");
  const buildDir = path.join(appRoot, ".next");
  const workerPath = path.join(appRoot, "desktop", "server-worker.cjs");

  if (!fs.existsSync(path.join(buildDir, "BUILD_ID"))) {
    throw new Error("Next.js production build not found: " + buildDir);
  }

  if (!fs.existsSync(workerPath)) {
    throw new Error("Next.js server worker not found: " + workerPath);
  }

  const port = await getFreePort();
  const url = `http://127.0.0.1:${port}`;

  return new Promise((resolve, reject) => {
    let settled = false;

    const child = utilityProcess.fork(
      workerPath,
      [appRoot, String(port)],
      {
        cwd: appRoot,
        env: {
          ...process.env,
          NODE_ENV: "production",
          HOSTNAME: "127.0.0.1",
          PORT: String(port),
        },
        stdio: "inherit",
        serviceName: "OmniVid Next.js Server",
      }
    );

    serverProcess = child;

    const timeout = setTimeout(() => {
      fail(new Error("Next.js server startup timed out after 60 seconds."));
    }, 60000);

    function cleanup() {
      clearTimeout(timeout);
      child.removeListener("message", onMessage);
      child.removeListener("exit", onExit);
    }

    function fail(error) {
      if (settled) return;
      settled = true;
      cleanup();

      if (child.pid !== undefined) {
        child.kill();
      }

      reject(error);
    }

    function onMessage(message) {
      if (!message || typeof message !== "object") return;

      if (message.type === "ready") {
        if (settled) return;
        settled = true;
        cleanup();

        console.log("[omnvid] Next.js server ready:", message.url);
        resolve(message.url);
      }

      if (message.type === "error") {
        fail(new Error(message.message || "Next.js worker failed."));
      }
    }

    function onExit(code) {
      if (!settled) {
        fail(new Error(
          `Next.js server worker exited before becoming ready. Exit code: ${code}`
        ));
      } else {
        console.error("[omnvid] Next.js server worker exited:", code);
        serverProcess = null;
      }
    }

    child.on("message", onMessage);
    child.on("exit", onExit);
  });
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();

    server.on("error", reject);

    server.listen(0, "127.0.0.1", () => {
      const port = server.address().port;
      server.close((error) => {
        if (error) reject(error);
        else resolve(port);
      });
    });
  });
}

function stopAppServer() {
  if (serverProcess && serverProcess.pid !== undefined) {
    serverProcess.kill();
    serverProcess = null;
  }
}

module.exports = {
  startAppServer,
  stopAppServer,
};

