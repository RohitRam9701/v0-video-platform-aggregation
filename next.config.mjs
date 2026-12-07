import path from "node:path";

/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  webpack: (config, { isServer }) => {
    // GramJS (the `telegram` package) is browser-capable, but its top-level
    // `extensions/index.js` unconditionally imports Node-only modules:
    //   - extensions/net.js → require("net")
    //   - node-localstorage → write-file-atomic → graceful-fs → require("fs")
    // OmniVid uses GramJS with a StringSession (in-memory) and WebSocket-based
    // networking, so none of these Node filesystem/socket paths are exercised
    // in the browser. Stub them so the client bundle builds without Node builtins.
    // (These are not used by Next's server, so stubbing is safe.)
    if (!isServer) {
      const stub = path.resolve("./stubs/empty-module.js");
      config.resolve.alias = {
        ...config.resolve.alias,
        "graceful-fs": stub,
        "write-file-atomic": stub,
        "node-localstorage": stub,
      };
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        net: false,
        tls: false,
        child_process: false,
      };
    }
    return config;
  },
};

export default nextConfig;
