"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { REGION_COOKIE } from "@/lib/providers/regions";

export interface EffectiveRegion {
  code: string;
  name: string;
  flag: string;
}

interface RegionContextValue {
  /** "auto" = let the server detect (Vercel geo → default India) */
  selected: string;
  setSelected: (code: string) => void;
  /** Region the server actually used for the latest response */
  effective: EffectiveRegion | null;
  reportEffective: (r: EffectiveRegion) => void;
}

const RegionContext = createContext<RegionContextValue | null>(null);
const STORAGE_KEY = "omnivid_region";

export function RegionProvider({ children }: { children: React.ReactNode }) {
  const [selected, setSelectedState] = useState("auto");
  const [effective, setEffective] = useState<EffectiveRegion | null>(null);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) setSelectedState(stored);
    } catch {
      // storage unavailable
    }
  }, []);

  const setSelected = useCallback((code: string) => {
    setSelectedState(code);
    try {
      localStorage.setItem(STORAGE_KEY, code);
    } catch {
      // storage unavailable
    }
    document.cookie =
      code === "auto"
        ? `${REGION_COOKIE}=; path=/; max-age=0; samesite=lax`
        : `${REGION_COOKIE}=${code}; path=/; max-age=31536000; samesite=lax`;
  }, []);

  const reportEffective = useCallback((r: EffectiveRegion) => {
    setEffective((prev) => (prev?.code === r.code ? prev : r));
  }, []);

  const value = useMemo(
    () => ({ selected, setSelected, effective, reportEffective }),
    [selected, setSelected, effective, reportEffective],
  );
  return <RegionContext.Provider value={value}>{children}</RegionContext.Provider>;
}

export function useRegion(): RegionContextValue {
  const ctx = useContext(RegionContext);
  if (!ctx) throw new Error("useRegion must be used inside RegionProvider");
  return ctx;
}
