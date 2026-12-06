"use client";

/**
 * OmniVid application state: account, active profile, active workspace,
 * active country, and PIN-lock state.
 *
 * All mutations go through lib/profile-store so permissions are enforced
 * centrally. This hook is only a state/sync layer.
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
  getProfile,
  type Profile,
} from "@/lib/profile-store";
import { WORKSPACE_ORDER, type WorkspaceId } from "@/lib/workspaces";
import { DEFAULT_COUNTRY } from "@/lib/countries";

const ACTIVE_PROFILE_KEY = "omnvid.activeProfileId";
const ACTIVE_WORKSPACE_KEY = "omnvid.activeWorkspaceId";
const ACTIVE_COUNTRY_KEY = "omnvid.activeCountry";

interface OmnvidState {
  account: ReturnType<typeof getAccount>;
  activeProfile: Profile;
  activeWorkspace: WorkspaceId;
  country: string;
  setActiveProfile: (profileId: string) => void;
  setActiveWorkspace: (workspaceId: WorkspaceId) => void;
  setCountry: (country: string) => void;
  refresh: () => void;
}

const OmnvidContext = createContext<OmnvidState | null>(null);

function readLocalStorage(key: string): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(key);
}

function firstActivated(profile: Profile): WorkspaceId {
  const order = WORKSPACE_ORDER;
  for (const id of order) {
    if (profile.workspaces.activated.includes(id)) return id;
  }
  return "general";
}

export function OmnvidProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState(() => getAccount());
  const [activeProfileId, setActiveProfileId] = useState<string>(() => {
    const stored = readLocalStorage(ACTIVE_PROFILE_KEY);
    return stored ?? account.ownerProfileId;
  });
  const [activeWorkspace, setActiveWorkspaceState] = useState<WorkspaceId>(() => {
    const stored = readLocalStorage(ACTIVE_WORKSPACE_KEY);
    if (stored && WORKSPACE_ORDER.includes(stored as WorkspaceId)) return stored as WorkspaceId;
    const first = account.profiles[0];
    return first ? firstActivated(first) : "general";
  });
  const [country, setCountryState] = useState<string>(() => {
    return readLocalStorage(ACTIVE_COUNTRY_KEY) ?? DEFAULT_COUNTRY;
  });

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

  const setActiveWorkspace = useCallback(
    (workspaceId: WorkspaceId) => {
      setActiveWorkspaceState(workspaceId);
      if (typeof window !== "undefined") {
        window.localStorage.setItem(ACTIVE_WORKSPACE_KEY, workspaceId);
      }
    },
    [],
  );

  const setCountry = useCallback((next: string) => {
    setCountryState(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(ACTIVE_COUNTRY_KEY, next);
    }
  }, []);

  // Ensure the active workspace is activated for the active profile.
  useEffect(() => {
    if (!activeProfile) return;
    if (!activeProfile.workspaces.activated.includes(activeWorkspace)) {
      const next = firstActivated(activeProfile);
      setActiveWorkspace(next);
    }
  }, [activeProfile, activeWorkspace, setActiveWorkspace]);

  const value = useMemo<OmnvidState>(
    () => ({
      account,
      activeProfile,
      activeWorkspace,
      country,
      setActiveProfile,
      setActiveWorkspace,
      setCountry,
      refresh,
    }),
    [account, activeProfile, activeWorkspace, country, setActiveProfile, setActiveWorkspace, setCountry, refresh],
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
