/**
 * Hydration gate for localStorage-backed stores.
 *
 * Every persisted store reads localStorage. During SSR there is no localStorage,
 * so store functions return safe defaults. The problem is the client's FIRST
 * render (hydration): localStorage IS available, so store functions return the
 * persisted data — which differs from the SSR defaults. That difference is a
 * hydration mismatch; in Next.js 16 / React 19 it surfaces as a client-side
 * exception ("Application error") and the app won't load.
 *
 * To keep the first client render identical to the server HTML, store reads
 * return their SSR-safe default until the app has hydrated. The OmnvidProvider
 * sets this flag in an effect after mount. From then on, reads return the real
 * persisted data and normal behaviour resumes.
 */

let hydrated = false;

export function setHydrated(value: boolean): void {
  hydrated = value;
}

export function isHydrated(): boolean {
  return hydrated;
}
