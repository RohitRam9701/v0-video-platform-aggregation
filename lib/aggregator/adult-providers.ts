import { videoAdultSites } from "@/lib/adult-sites";
import type { Provider } from "./providers/base";
import { adultTubeProvider } from "./providers/adult-tube";

/**
 * ADULT_PROVIDERS — the providers for the separate Adult Mode.
 *
 * These are intentionally kept separate from the normal `PROVIDERS` list so
 * adult-site content never appears in the main feeds, search, or platform
 * browser. They are only queried by the Adult Mode routes and panel.
 *
 * Only sites that declare video-loading config (kind "video" + watchUrl) become
 * providers. Sites without config remain link-only and are not providers.
 */
export const ADULT_PROVIDERS: readonly Provider[] = videoAdultSites().map(
  (site) => adultTubeProvider(site),
);

/** Map of adult provider id -> site, for the panel to resolve platform info. */
export const ADULT_PROVIDER_SITES: ReadonlyMap<string, (typeof ADULT_PROVIDERS)[number]> = new Map(
  ADULT_PROVIDERS.map((provider) => [provider.id, provider]),
);
