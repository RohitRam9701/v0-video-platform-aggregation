"use strict";

const http = require("http");
const next = require("next");
const path = require("path");

const appRoot = path.resolve(process.argv[2]);
const port = Number(process.argv[3]);

let server;

async function start() {
  if (!appRoot || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("Invalid application directory or server port.");
  }

  process.env.NODE_ENV = "production";
  process.env.HOSTNAME = "127.0.0.1";
  process.env.PORT = String(port);

  const app = next({
    dev: false,
    dir: appRoot,
    hostname: "127.0.0.1",
    port,
  });

  await app.prepare();

  server = http.createServer(app.getRequestHandler());

  server.on("error", (error) => {
    process.parentPort.postMessage({
      type: "error",
      message: error.message,
    });
  });

  server.listen(port, "127.0.0.1", () => {
    process.parentPort.postMessage({
      type: "ready",
      url: `http://127.0.0.1:${port}`,
    });
  });
}

process.on("SIGTERM", () => {
  if (server) {
    server.close(() => process.exit(0));
  } else {
    process.exit(0);
  }
});

start().catch((error) => {
  process.parentPort.postMessage({
    type: "error",
    message: error.stack || error.message,
  });

  process.exit(1);
});
