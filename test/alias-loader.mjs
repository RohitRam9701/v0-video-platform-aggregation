import { pathToFileURL, fileURLToPath } from "node:url";
import { existsSync } from "node:fs";
import { dirname, resolve as resolvePath } from "node:path";

// Resolves "@/..." aliases and extension-less relative imports so Node can
// load the app's TypeScript modules under --experimental-strip-types.
export async function resolve(specifier, context, nextResolve) {
  // 1. "@/..." path alias -> repo root.
  if (specifier.startsWith("@/")) {
    let relative = specifier.slice(2);
    if (!/\.[cm]?[jt]sx?$/.test(relative)) relative = `${relative}.ts`;
    const target = `${process.cwd()}/${relative}`;
    if (existsSync(target)) {
      return nextResolve(pathToFileURL(target).href, context);
    }
    // Directory import: resolve to its index.ts (e.g. @/lib/aggregator/providers).
    const dirTarget = `${process.cwd()}/${specifier.slice(2)}/index.ts`;
    if (existsSync(dirTarget)) {
      return nextResolve(pathToFileURL(dirTarget).href, context);
    }
  }

  // 2. Relative imports without an extension -> append .ts if needed.
  if (specifier.startsWith("./") || specifier.startsWith("../")) {
    if (!/\.[cm]?[jt]sx?$/.test(specifier)) {
      const parentPath = context.parentURL ? fileURLToPath(context.parentURL) : null;
      if (parentPath) {
        const base = resolvePath(dirname(parentPath), specifier);
        if (existsSync(base + ".ts")) {
          return nextResolve(pathToFileURL(base + ".ts").href, context);
        }
      }
    }
  }

  return nextResolve(specifier, context);
}
