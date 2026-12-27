"use client";

/**
 * OmniVid application state: account, active profile, active category,
 * active country, and PIN-lock state.
 *
 * All mutations go through lib/profile-store so permissions are enforced
 * centrally. This hook is only a state/sync layer.
 *
 * The former workspace system is removed: browsing is done through the
 * category navigation (lib/categories.ts), so the active "context" is now
 * the selected category id (or "all" for the general feed).
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  getAccount,
  updateProfile,
  type Profile,
} from "@/lib/profile-store";
import { DEFAULT_COUNTRY } from "@/lib/countries";
import { getCategories } from "@/lib/categories";
import { setHydrated } from "@/lib/hydration";

const ACTIVE_PROFILE_KEY = "omnvid.activeProfileId";
const ACTIVE_CATEGORY_KEY = "omnvid.activeCategory";
const ACTIVE_COUNTRY_KEY = "omnvid.activeCountry";
const COUNTRY_SOURCE_KEY = "omnvid.countrySource";
const ACTIVE_LANGUAGE_KEY = "omnvid.activeLanguage";
const GLOBAL_POPULAR_KEY = "omnvid.globalPopular";
const ADULT_CATEGORY_KEY = "omnvid.adultCategory";

interface OmnvidState {
  account: ReturnType<typeof getAccount>;
  activeProfile: Profile;
  /** The selected category id, or "all" for the general feed. */
  activeCategory: string;
  /** The selected adult-mode category id, or "all" for the general adult feed. */
  adultCategory: string;
  country: string;
  /** The selected display language code (top-bar Display language control). */
  language: string;
  /** Whether globally popular platforms are also included in the Browse feed. */
  globalPopular: boolean;
  setActiveProfile: (profileId: string) => void;
  setActiveCategory: (categoryId: string) => void;
  setAdultCategory: (categoryId: string) => void;
  setCountry: (country: string) => void;
  setLanguage: (language: string) => void;
  setGlobalPopular: (value: boolean) => void;
  refresh: () => void;
  /** A URL currently loaded in the mainframe's in-app browser (web view).
   *  Set when a video/platform that can't be embedded opens as a website
   *  inside the app, so it actually plays/renders in-app. */
  mainframeUrl: string | null;
  mainframeTitle: string | null;
  /** Open a URL in the mainframe's in-app browser (the embedded Chromium on
   *  desktop, the hidden-browser embed on web). */
  openInMainframe: (url: string, title?: string) => void;
  /** Close the mainframe web view and return to the previous tab content. */
  closeMainframe: () => void;
}

const OmnvidContext = createContext<OmnvidState | null>(null);

function readLocalStorage(key: string): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(key);
}

export function OmnvidProvider({ children }: { children: ReactNode }) {
  // All persisted state starts at the SSR-safe default so the first client
  // render matches the server HTML. The real persisted values are loaded in
  // the effect below, after hydration — which also flips the store hydration
  // gate (lib/hydration) so every localStorage-backed store returns its
  // persisted data from then on.
  const [account, setAccount] = useState(() => getAccount());
  const [activeProfileId, setActiveProfileId] = useState<string>(account.ownerProfileId);
  const [activeCategory, setActiveCategoryState] = useState<string>("all");
  const [country, setCountryState] = useState<string>(DEFAULT_COUNTRY);
  const [language, setLanguageState] = useState<string>("en");
  const [adultCategory, setAdultCategoryState] = useState<string>("all");
  const [globalPopular, setGlobalPopularState] = useState<boolean>(true);
  // A URL loaded in the mainframe's in-app browser (web view). Replaces the
  // tab content while set; cleared to return to the previous view.
  const [mainframeUrl, setMainframeUrl] = useState<string | null>(null);
  const [mainframeTitle, setMainframeTitle] = useState<string | null>(null);

  // Load the real persisted state after hydration. Before this runs, this
  // state and every localStorage-backed store return SSR-safe defaults, so
  // the client's first render is identical to the server's — no hydration
  // mismatch from persisted data the server never sees.
  useEffect(() => {
    // If this is a brand-new browser profile, persist the exact SSR-safe
    // account already held in React state BEFORE opening the hydration gate.
    // Otherwise getAccount() would create and persist a second seed account,
    // leaving activeProfileId pointing at the first seed during the transition.
    const ACCOUNT_STORAGE_KEY = "omnvid.account.v1";
    if (!window.localStorage.getItem(ACCOUNT_STORAGE_KEY)) {
      window.localStorage.setItem(ACCOUNT_STORAGE_KEY, JSON.stringify(account));
    }

    // Now every localStorage-backed read resolves against the same account
    // identity that was used for the initial activeProfileId.
    setHydrated(true);
    const hydratedAccount = getAccount();
    setAccount(hydratedAccount);

    const storedProfile = readLocalStorage(ACTIVE_PROFILE_KEY);
    const storedProfileExists = Boolean(
      storedProfile && hydratedAccount.profiles.some((profile) => profile.id === storedProfile),
    );
    const resolvedProfileId = storedProfileExists
      ? storedProfile!
      : hydratedAccount.profiles.find((profile) => profile.id === hydratedAccount.ownerProfileId)?.id
        ?? hydratedAccount.profiles[0]?.id;

    if (resolvedProfileId) {
      setActiveProfileId(resolvedProfileId);
      if (storedProfile !== resolvedProfileId) {
        window.localStorage.setItem(ACTIVE_PROFILE_KEY, resolvedProfileId);
      }
    }

    const storedCategory = readLocalStorage(ACTIVE_CATEGORY_KEY);
    if (storedCategory) setActiveCategoryState(storedCategory);
    const storedCountry = readLocalStorage(ACTIVE_COUNTRY_KEY);
    const countrySource = readLocalStorage(COUNTRY_SOURCE_KEY);
    if (storedCountry) setCountryState(storedCountry);

    // Respect an explicit user choice. Otherwise silently refresh the
    // coarse country estimate from trusted hosting geolocation headers.
    const hasManualCountry = Boolean(storedCountry) && countrySource !== "auto";
    if (!hasManualCountry) {
      void fetch("/api/atlas-location", { cache: "no-store" })
        .then((response) => response.ok ? response.json() : null)
        .then((location: { detected?: boolean; countryCode?: string | null } | null) => {
          const detected = location?.countryCode;
          if (!location?.detected || !detected) return;
          // Do not overwrite a manual selection made while lookup was pending.
          if (readLocalStorage(COUNTRY_SOURCE_KEY) === "manual") return;
          setCountryState(detected);
          window.localStorage.setItem(ACTIVE_COUNTRY_KEY, detected);
          window.localStorage.setItem(COUNTRY_SOURCE_KEY, "auto");
        })
        .catch(() => {
          // Keep the existing country/global setting if geolocation is unavailable.
        });
    }
    const storedLanguage = readLocalStorage(ACTIVE_LANGUAGE_KEY);
    if (storedLanguage) setLanguageState(storedLanguage);
    const storedAdult = readLocalStorage(ADULT_CATEGORY_KEY);
    if (storedAdult) setAdultCategoryState(storedAdult);
    const storedGP = readLocalStorage(GLOBAL_POPULAR_KEY);
    if (storedGP !== null) setGlobalPopularState(storedGP === "1");
  }, []);

  const activeProfile = useMemo(
    () =>
      account.profiles.find((p) => p.id === activeProfileId) ?? account.profiles[0],
    [account, activeProfileId],
  );

  const refresh = useCallback(() => {
    setAccount(getAccount());
  }, []);

  const setActiveProfile = useCallback((profileId: string) => {
    setActiveProfileId(profileId);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(ACTIVE_PROFILE_KEY, profileId);
    }
  }, []);

  const setActiveCategory = useCallback((categoryId: string) => {
    setActiveCategoryState(categoryId);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(ACTIVE_CATEGORY_KEY, categoryId);
    }
  }, []);

  const setCountry = useCallback((next: string) => {
    setCountryState(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(ACTIVE_COUNTRY_KEY, next);
      window.localStorage.setItem(COUNTRY_SOURCE_KEY, "manual");
    }
  }, []);

  const setLanguage = useCallback((next: string) => {
    setLanguageState(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(ACTIVE_LANGUAGE_KEY, next);
    }
    // Persist on the active profile and refresh account state so the change
    // is reflected immediately (the earlier bug: updateProfile wrote to
    // localStorage but nothing refreshed, so the switch appeared to do nothing).
    setAccount(getAccount());
    updateProfile(activeProfileId, { language: next });
    setAccount(getAccount());
  }, [activeProfileId]);

  const setAdultCategory = useCallback((categoryId: string) => {
    setAdultCategoryState(categoryId);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(ADULT_CATEGORY_KEY, categoryId);
    }
  }, []);

  const setGlobalPopular = useCallback((value: boolean) => {
    setGlobalPopularState(value);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(GLOBAL_POPULAR_KEY, value ? "1" : "0");
    }
  }, []);

  const openInMainframe = useCallback((url: string, title?: string) => {
    setMainframeUrl(url);
    setMainframeTitle(title ?? null);
  }, []);

  const closeMainframe = useCallback(() => {
    setMainframeUrl(null);
    setMainframeTitle(null);
  }, []);

  // Ensure the active category is valid for the active profile (reset to
  // "all" when the stored category no longer exists).
  useEffect(() => {
    if (!activeProfile) return;
    if (activeCategory === "all") return;
    const exists = getCategories(activeProfile.id).some((c) => c.id === activeCategory);
    if (!exists) setActiveCategory("all");
  }, [activeProfile, activeCategory, setActiveCategory]);

  const value = useMemo<OmnvidState>(
    () => ({
      account,
      activeProfile,
      activeCategory,
      adultCategory,
      country,
      language,
      globalPopular,
      setActiveProfile,
      setActiveCategory,
      setAdultCategory,
      setCountry,
      setLanguage,
      setGlobalPopular,
      refresh,
      mainframeUrl,
      mainframeTitle,
      openInMainframe,
      closeMainframe,
    }),
    [account, activeProfile, activeCategory, adultCategory, country, language, globalPopular, setActiveProfile, setActiveCategory, setAdultCategory, setCountry, setLanguage, setGlobalPopular, refresh, mainframeUrl, mainframeTitle, openInMainframe, closeMainframe],
  );

  return <OmnvidContext.Provider value={value}>{children}</OmnvidContext.Provider>;
}

export function useOmnvid(): OmnvidState {
  const context = useContext(OmnvidContext);
  if (!context) throw new Error("useOmnvid must be used within OmnvidProvider");
  return context;
}

export function useActiveProfile(): Profile {
  return useOmnvid().activeProfile;
}
