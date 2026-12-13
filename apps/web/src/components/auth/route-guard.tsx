"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useAuth } from "@/context/auth-context";
import { getRoleHomePath, type Role } from "@/types/auth";

export function AuthLoadingScreen({
  label = "Memeriksa sesi akun...",
}: {
  label?: string;
}) {
  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <div
        role="status"
        aria-live="polite"
        className="vec-card w-full max-w-sm p-6 space-y-4"
      >
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="h-5 w-5 shrink-0 animate-spin rounded-full border-2 border-[var(--sky-logo)] border-t-transparent"
          />
          <span className="text-sm font-semibold text-[var(--text-primary)]">{label}</span>
        </div>
        <div className="space-y-2.5">
          <div className="h-3 w-3/4 animate-pulse rounded-full bg-[var(--track-bg)]" />
          <div className="h-3 w-1/2 animate-pulse rounded-full bg-[var(--track-bg)]" />
        </div>
      </div>
    </main>
  );
}

export function BackendErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <div role="alert" className="vec-card w-full max-w-md p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="h-3 w-3 rounded-full bg-[var(--alert)]"
          />
          <h1 className="text-base font-bold text-[var(--text-primary)]">
            Gagal Terhubung ke Server
          </h1>
        </div>
        <p className="text-sm leading-relaxed text-[var(--text-secondary)]">{message}</p>
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center justify-center rounded-[11px] bg-gradient-to-r from-[#4B6982] to-[#73B0D0] px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-sm hover:brightness-105 cursor-pointer"
        >
          Coba Lagi
        </button>
      </div>
    </main>
  );
}

export function ProtectedRoute({
  allowedRoles,
  children,
}: {
  allowedRoles?: Role[];
  children: ReactNode;
}) {
  const router = useRouter();
  const { user, status, networkError, refreshSession } = useAuth();

  const isRoleAllowed =
    user !== null &&
    (!allowedRoles || allowedRoles.length === 0 || allowedRoles.includes(user.role));

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login");
      return;
    }

    if (status === "authenticated" && user && !isRoleAllowed) {
      router.replace(getRoleHomePath(user.role));
    }
  }, [status, user, isRoleAllowed, router]);

  if (status === "loading") {
    return <AuthLoadingScreen />;
  }

  if (status === "error") {
    return (
      <BackendErrorState
        message={networkError ?? "Tidak dapat terhubung ke server API."}
        onRetry={() => {
          void refreshSession();
        }}
      />
    );
  }

  if (status === "unauthenticated" || !user) {
    return <AuthLoadingScreen label="Mengalihkan ke halaman login..." />;
  }

  if (!isRoleAllowed) {
    return <AuthLoadingScreen label="Mengalihkan ke dashboard sesuai peran Anda..." />;
  }

  return <>{children}</>;
}

export function GuestOnlyRoute({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { user, status } = useAuth();

  useEffect(() => {
    if (status === "authenticated" && user) {
      router.replace(getRoleHomePath(user.role));
    }
  }, [status, user, router]);

  if (status === "loading") {
    return <AuthLoadingScreen />;
  }

  if (status === "authenticated" && user) {
    return <AuthLoadingScreen label="Sudah login, mengalihkan ke dashboard..." />;
  }

  return <>{children}</>;
}

export function RoleRedirect() {
  const router = useRouter();
  const { user, status, networkError, refreshSession } = useAuth();

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login");
      return;
    }

    if (status === "authenticated" && user) {
      router.replace(getRoleHomePath(user.role));
    }
  }, [status, user, router]);

  if (status === "error") {
    return (
      <BackendErrorState
        message={networkError ?? "Tidak dapat terhubung ke server API."}
        onRetry={() => {
          void refreshSession();
        }}
      />
    );
  }

  return <AuthLoadingScreen />;
}
