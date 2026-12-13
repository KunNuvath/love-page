"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

export interface UserPreferences {
  displayName: string;
  defaultSignature: string;
  autoSaveDrafts: boolean;
  audioPreviewEnabled: boolean;
  reducedMotion: boolean;
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  displayName: "",
  defaultSignature: "Forever yours",
  autoSaveDrafts: true,
  audioPreviewEnabled: true,
  reducedMotion: false,
};

const STORAGE_KEY = "lovepage_user_preferences_v1";

interface PreferencesContextValue {
  preferences: UserPreferences;
  hydrated: boolean;
  updatePreferences: (patch: Partial<UserPreferences>) => void;
  resetPreferences: () => void;
}

const PreferencesContext = createContext<PreferencesContextValue>({
  preferences: DEFAULT_PREFERENCES,
  hydrated: false,
  updatePreferences: () => {},
  resetPreferences: () => {},
});

function readStoredPreferences(): UserPreferences {
  if (typeof window === "undefined") return DEFAULT_PREFERENCES;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    return {
      displayName: typeof parsed.displayName === "string" ? parsed.displayName.slice(0, 60) : "",
      defaultSignature:
        typeof parsed.defaultSignature === "string"
          ? parsed.defaultSignature.slice(0, 80)
          : DEFAULT_PREFERENCES.defaultSignature,
      autoSaveDrafts:
        typeof parsed.autoSaveDrafts === "boolean" ? parsed.autoSaveDrafts : true,
      audioPreviewEnabled:
        typeof parsed.audioPreviewEnabled === "boolean" ? parsed.audioPreviewEnabled : true,
      reducedMotion:
        typeof parsed.reducedMotion === "boolean" ? parsed.reducedMotion : false,
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [hydrated, setHydrated] = useState(false);

  // Hydrate from localStorage on mount & keep synced across tabs
  useEffect(() => {
    const initial = readStoredPreferences();
    setPreferences(initial);
    setHydrated(true);

    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        setPreferences(readStoredPreferences());
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // Apply reduced-motion preference immediately to <html> without page reload
  useEffect(() => {
    if (typeof document === "undefined") return;
    if (preferences.reducedMotion) {
      document.documentElement.setAttribute("data-reduce-motion", "true");
    } else {
      document.documentElement.removeAttribute("data-reduce-motion");
    }
  }, [preferences.reducedMotion]);

  const updatePreferences = useCallback((patch: Partial<UserPreferences>) => {
    setPreferences((prev) => {
      const next: UserPreferences = { ...prev, ...patch };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  const resetPreferences = useCallback(() => {
    setPreferences(DEFAULT_PREFERENCES);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {}
  }, []);

  return (
    <PreferencesContext.Provider
      value={{ preferences, hydrated, updatePreferences, resetPreferences }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences() {
  return useContext(PreferencesContext);
}

/**
 * Preserves and restores vertical scroll position per route key in sessionStorage
 * so navigating Home -> Settings -> Home or Templates -> Settings -> Templates
 * lands right back where the user was browsing.
 */
export function useScrollMemory(routeKey: string) {
  useEffect(() => {
    if (typeof window === "undefined") return;
    const key = `lovepage_scroll_${routeKey}`;

    // Restore saved scroll position if there is no explicit hash anchor
    if (!window.location.hash) {
      try {
        const saved = sessionStorage.getItem(key);
        const y = saved ? parseInt(saved, 10) : 0;
        if (Number.isFinite(y) && y > 0) {
          requestAnimationFrame(() => {
            window.scrollTo({ top: y, behavior: "instant" as ScrollBehavior });
          });
        }
      } catch {}
    }

    let rafId = 0;
    const onScroll = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        try {
          sessionStorage.setItem(key, String(Math.round(window.scrollY)));
        } catch {}
      });
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
    };
  }, [routeKey]);
}
