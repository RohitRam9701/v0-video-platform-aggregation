"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/client-api";
import { WORKSPACES, type WorkspaceDef } from "@/lib/workspaces";

export interface ClientProfile {
  id: string;
  name: string;
  avatar: string;
  kind: "adult" | "teen" | "child";
  role: "owner" | "member";
  hasPin: boolean;
  activeWorkspace: string;
}

interface Me {
  mode: "guest" | "signed_out" | "account";
  status: { clerk: boolean; database: boolean };
  profiles: ClientProfile[];
  activeProfile: ClientProfile | null;
  workspaces: WorkspaceDef[];
  isOwner?: boolean;
}

interface Ctx {
  me: Me | null;
  loading: boolean;
  workspace: WorkspaceDef;
  workspaces: WorkspaceDef[];
  setWorkspace: (id: string) => Promise<void>;
  refresh: () => Promise<void>;
  leaveProfile: () => Promise<void>;
}

const ProfileContext = createContext<Ctx | null>(null);
const GUEST_KEY = "omnivid_guest_workspace";

export function ProfileProvider({ children }: { children: React.ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);
  const [guestWs, setGuestWs] = useState("general");

  const refresh = useCallback(async () => {
    try {
      setMe(await apiFetch<Me>("/api/me"));
    } catch {
      setMe({ mode: "guest", status: { clerk: false, database: false }, profiles: [], activeProfile: null, workspaces: WORKSPACES });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    try {
      const g = localStorage.getItem(GUEST_KEY);
      if (g && WORKSPACES.some((w) => w.id === g)) setGuestWs(g);
    } catch { /* storage unavailable */ }
  }, [refresh]);

  const workspaces = me?.mode === "account" ? me.workspaces : WORKSPACES;
  const activeId = me?.mode === "account" ? me.activeProfile?.activeWorkspace : guestWs;
  const workspace = workspaces.find((w) => w.id === activeId) ?? workspaces[0] ?? WORKSPACES[0];

  const setWorkspace = useCallback(async (id: string) => {
    if (me?.mode === "account" && me.activeProfile) {
      await apiFetch("/api/workspaces/active", "POST", { workspaceId: id });
      await refresh();
    } else {
      setGuestWs(id);
      try { localStorage.setItem(GUEST_KEY, id); } catch { /* ignore */ }
    }
  }, [me, refresh]);

  const leaveProfile = useCallback(async () => {
    await apiFetch("/api/profiles/leave", "POST", {});
    await refresh();
  }, [refresh]);

  const value = useMemo(() => ({ me, loading, workspace, workspaces, setWorkspace, refresh, leaveProfile }), [me, loading, workspace, workspaces, setWorkspace, refresh, leaveProfile]);
  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export function useProfile(): Ctx {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error("useProfile must be used inside ProfileProvider");
  return ctx;
}
