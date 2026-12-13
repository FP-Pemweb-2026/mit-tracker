"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useSyncExternalStore,
  type ReactNode,
} from "react";

export type AppTheme = "light" | "dark";

interface ThemeSnapshot {
  theme: AppTheme;
  orbitAngle: number;
}

const STORAGE_KEY = "mit-tracker-theme";

let currentSnapshot: ThemeSnapshot = {
  theme: "light",
  orbitAngle: 0,
};

const SERVER_SNAPSHOT: ThemeSnapshot = {
  theme: "light",
  orbitAngle: 0,
};

let initialized = false;
const listeners = new Set<() => void>();

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

function applyDomTheme(theme: AppTheme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.setAttribute("data-theme", theme);
  root.classList.toggle("dark", theme === "dark");
}

function ensureClientInit() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;

  let stored: AppTheme = "light";
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === "dark" || raw === "light") {
      stored = raw;
    } else if (document.documentElement.getAttribute("data-theme") === "dark") {
      stored = "dark";
    }
  } catch {
    // Ignore storage failures in restricted browsing modes
  }

  currentSnapshot = {
    theme: stored,
    orbitAngle: stored === "dark" ? 180 : 0,
  };
  applyDomTheme(stored);
}

function subscribe(listener: () => void) {
  ensureClientInit();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): ThemeSnapshot {
  ensureClientInit();
  return currentSnapshot;
}

function getServerSnapshot(): ThemeSnapshot {
  return SERVER_SNAPSHOT;
}

function setStoreTheme(next: AppTheme) {
  ensureClientInit();
  if (currentSnapshot.theme === next) return;

  currentSnapshot = {
    theme: next,
    orbitAngle: currentSnapshot.orbitAngle + 180,
  };
  applyDomTheme(next);

  try {
    window.localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Ignore storage write errors
  }

  emitChange();
}

interface ThemeContextValue {
  theme: AppTheme;
  isDark: boolean;
  orbitAngle: number;
  setTheme: (theme: AppTheme) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  useEffect(() => {
    applyDomTheme(snapshot.theme);
  }, [snapshot.theme]);

  const setTheme = useCallback((next: AppTheme) => {
    setStoreTheme(next);
  }, []);

  const toggleTheme = useCallback(() => {
    const next: AppTheme = getSnapshot().theme === "dark" ? "light" : "dark";
    setStoreTheme(next);
  }, []);

  return (
    <ThemeContext.Provider
      value={{
        theme: snapshot.theme,
        isDark: snapshot.theme === "dark",
        orbitAngle: snapshot.orbitAngle,
        setTheme,
        toggleTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme harus digunakan di dalam ThemeProvider");
  }
  return ctx;
}
