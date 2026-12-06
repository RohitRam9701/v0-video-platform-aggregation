/**
 * Request-scoped environment-variable overrides for the aggregator.
 *
 * Providers read their credentials through `requireEnv()`, which reads
 * `process.env`. To let each profile supply its own API keys without
 * mutating the global process.env (which would clash across concurrent
 * requests), we run each feed/search inside an AsyncLocalStorage context
 * that holds a per-profile override map. `getEnv`/`hasEnv` consult the
 * active context first, then fall back to process.env.
 */

import { AsyncLocalStorage } from "node:async_hooks";

interface EnvContext {
  overrides: Record<string, string>;
}

const storage = new AsyncLocalStorage<EnvContext>();

/**
 * Runs `fn` with `overrides` active for the current async execution context.
 * Used by the feed/search route handlers to inject a profile's API keys.
 */
export function runWithEnv<T>(overrides: Record<string, string>, fn: () => T): T {
  return storage.run({ overrides }, fn);
}

/** Reads a value, preferring the active request override over process.env. */
export function getEnv(name: string): string | undefined {
  const context = storage.getStore();
  if (context) {
    const value = context.overrides[name];
    if (value !== undefined && value !== "") return value;
  }
  return process.env[name];
}

/** True when a value is available from the active override or process.env. */
export function hasEnv(name: string): boolean {
  return Boolean(getEnv(name));
}
