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
    <main className="min-h-screen flex items-center justify-center bg-[#F4F7FD] p-6">
      <div
        role="status"
        aria-live="polite"
        className="w-full max-w-sm rounded-[5px] border-2 border-[#12172E] bg-white p-6 shadow-[4px_4px_0_#12172E] space-y-4"
      >
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="h-5 w-5 shrink-0 animate-spin rounded-full border-2 border-[#2448B8] border-t-transparent"
          />
          <span className="text-sm font-semibold text-[#12172E]">{label}</span>
        </div>
        <div className="space-y-2">
          <div className="h-3 w-3/4 animate-pulse rounded bg-[#E8EFFC]" />
          <div className="h-3 w-1/2 animate-pulse rounded bg-[#E8EFFC]" />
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
    <main className="min-h-screen flex items-center justify-center bg-[#F4F7FD] p-6">
      <div
        role="alert"
        className="w-full max-w-md rounded-[5px] border-2 border-[#12172E] bg-white p-6 shadow-[4px_4px_0_#12172E] space-y-4"
      >
        <div className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-full border border-[#12172E] bg-[#E8512F]" />
          <h1 className="text-base font-bold text-[#12172E]">
            Gagal Terhubung ke Server
          </h1>
        </div>
        <p className="text-sm leading-relaxed text-[#525B7A]">{message}</p>
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center justify-center rounded-[3px] border-2 border-[#12172E] bg-[#2448B8] px-4 py-2 text-xs font-bold uppercase tracking-wider text-white shadow-[0_3px_0_#12172E] active:translate-y-[2px] active:shadow-[0_1px_0_#12172E] cursor-pointer"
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
