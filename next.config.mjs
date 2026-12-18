/** @type {import('next').NextConfig} */
const nextConfig = {
  deploymentId: process.env.NEXT_DEPLOYMENT_ID || process.env.VERCEL_DEPLOYMENT_ID,
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  webpack: (config, { isServer }) => {
    // GramJS (the `telegram` package) is browser-capable, but its client entry
    // unconditionally imports Node-only modules:
    //   - extensions/net.js → require("net")
    //   - client/fs.js, client/os.js, inspect.js → require("fs"/"os"/"util")
    //   - node-localstorage → write-file-atomic → graceful-fs → require("fs")
    // OmniVid uses GramJS with a StringSession (in-memory) and WebSocket
    // networking, so none of these Node filesystem/socket paths are exercised
    // in the browser. Stub them so the client bundle builds without Node
    // builtins.
    //
    // This MUST be scoped to the client (`!isServer`): Next's own server runtime
    // and its dependencies use `fs`/`util`/`os` (e.g. `util.inherits`), so
    // aliasing those globally would break the server build. Turbopack's
    // `resolveAlias` is global and cannot be scoped per-target, so the build is
    // run with `--webpack` (see vercel.json) to use this scoped config.
    if (!isServer) {
      config.resolve.alias = {
        ...config.resolve.alias,
        // Node-only npm packages pulled in transitively by GramJS.
        "graceful-fs": false,
        "write-file-atomic": false,
        "node-localstorage": false,
      };
      config.resolve.fallback = {
        ...config.resolve.fallback,
        // Node builtins referenced by GramJS's client entry. `path` is left out
        // — it is polyfilled by path-browserify.
        fs: false,
        net: false,
        tls: false,
        os: false,
        util: false,
        child_process: false,
      };
    }
    return config;
  },
};

export default nextConfig;
