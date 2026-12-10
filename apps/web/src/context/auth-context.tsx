"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useToast } from "@/context/toast-context";
import {
  clearAccessToken,
  isApiError,
  resetUnauthorizedGuard,
  setAccessToken,
  setUnauthorizedHandler,
} from "@/lib/api-client";
import { authApi } from "@/lib/auth-api";
import type { AuthUser, LoginPayload } from "@/types/auth";

export type AuthStatus = "loading" | "authenticated" | "unauthenticated" | "error";

interface AuthContextValue {
  user: AuthUser | null;
  status: AuthStatus;
  isLoading: boolean;
  isAuthenticated: boolean;
  networkError: string | null;
  refreshSession: () => Promise<AuthUser | null>;
  login: (payload: LoginPayload) => Promise<AuthUser>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { showToast } = useToast();

  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [networkError, setNetworkError] = useState<string | null>(null);

  const pathnameRef = useRef(pathname);
  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  const bootstrapSession = useCallback(async (): Promise<AuthUser | null> => {
    setStatus("loading");
    setNetworkError(null);

    try {
      const me = await authApi.me();
      resetUnauthorizedGuard();
      setUser(me);
      setStatus("authenticated");
      return me;
    } catch (error) {
      if (isApiError(error) && error.isUnauthorized) {
        clearAccessToken();
        setUser(null);
        setStatus("unauthenticated");
        return null;
      }

      const message = isApiError(error)
        ? error.message
        : "Tidak dapat memuat sesi pengguna. Pastikan server backend aktif lalu coba lagi.";
      setUser(null);
      setNetworkError(message);
      setStatus("error");
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function init() {
      try {
        const me = await authApi.me();
        if (!active) return;
        resetUnauthorizedGuard();
        setUser(me);
        setNetworkError(null);
        setStatus("authenticated");
      } catch (error) {
        if (!active) return;

        if (isApiError(error) && error.isUnauthorized) {
          clearAccessToken();
          setUser(null);
          setNetworkError(null);
          setStatus("unauthenticated");
          return;
        }

        const message = isApiError(error)
          ? error.message
          : "Tidak dapat memuat sesi pengguna. Pastikan server backend aktif lalu coba lagi.";
        setUser(null);
        setNetworkError(message);
        setStatus("error");
      }
    }

    void init();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearAccessToken();
      setUser(null);
      setNetworkError(null);
      setStatus("unauthenticated");
      showToast("Sesi berakhir. Silakan login kembali.", "warning");

      if (pathnameRef.current !== "/login") {
        router.replace("/login");
      }
    });

    return () => {
      setUnauthorizedHandler(null);
    };
  }, [router, showToast]);

  const login = useCallback(async (payload: LoginPayload): Promise<AuthUser> => {
    const result = await authApi.login(payload);
    setAccessToken(result.accessToken);
    resetUnauthorizedGuard();

    let hydratedUser = result.user;
    try {
      hydratedUser = await authApi.me();
    } catch {
      // Fall back to user returned by /auth/login if /auth/me hydration fails
    }

    setUser(hydratedUser);
    setNetworkError(null);
    setStatus("authenticated");
    return hydratedUser;
  }, []);

  const logout = useCallback(async (): Promise<void> => {
    try {
      await authApi.logout();
    } catch {
      // Always clear local session even if server token already expired or network failed
    } finally {
      clearAccessToken();
      setUser(null);
      setNetworkError(null);
      setStatus("unauthenticated");
      resetUnauthorizedGuard();

      if (pathnameRef.current !== "/login") {
        router.replace("/login");
      }
    }
  }, [router]);

  const value: AuthContextValue = {
    user,
    status,
    isLoading: status === "loading",
    isAuthenticated: status === "authenticated" && user !== null,
    networkError,
    refreshSession: bootstrapSession,
    login,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth harus digunakan di dalam AuthProvider");
  }
  return ctx;
}
