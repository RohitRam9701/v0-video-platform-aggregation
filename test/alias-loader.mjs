import { pathToFileURL } from "node:url";
import { existsSync } from "node:fs";

// Resolves the "@/..." path alias to the repository root so Node can import
// the app's TypeScript modules directly under --experimental-strip-types.
export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith("@/")) {
    let relative = specifier.slice(2);
    // Add a .ts extension when the specifier omits one.
    if (!/\.[cm]?[jt]sx?$/.test(relative)) {
      relative = `${relative}.ts`;
    }
    const target = `${process.cwd()}/${relative}`;
    if (existsSync(target)) {
      return nextResolve(pathToFileURL(target).href, context);
    }
  }
  return nextResolve(specifier, context);
}
