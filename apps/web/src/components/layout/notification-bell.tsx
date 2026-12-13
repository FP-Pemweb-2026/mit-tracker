"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Bell,
  CheckCheck,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { useAuth } from "@/context/auth-context";
import { isApiError } from "@/lib/api-client";
import {
  formatNotificationBadgeCount,
  formatRelativeNotificationTime,
  notificationsApi,
} from "@/lib/notifications-api";
import type { Role } from "@/types/auth";
import type { NotificationItem } from "@/types/notifications";

const POLL_INTERVAL_MS = 45_000;

function resolveNotificationTargetPath(
  role: Role | undefined,
  item: NotificationItem,
): string | null {
  if (!role) return null;
  if (role === "WARGA") {
    if (item.tipe === "REQUEST_BARU") return "/warga/request";
    return "/warga";
  }
  if (role === "MABA") {
    if (item.tipe === "TTD_SELESAI") return "/maba";
    return "/maba/permintaan";
  }
  return "/admin";
}

function getTypeAccent(tipe: string): { bg: string; color: string; label: string } {
  switch (tipe) {
    case "REQUEST_ACC":
    case "TTD_SELESAI":
      return {
        bg: "var(--done-soft)",
        color: "var(--done)",
        label: tipe === "TTD_SELESAI" ? "TTD Sah" : "Disetujui",
      };
    case "REQUEST_DITOLAK":
    case "JADWAL_DIBATALKAN":
      return {
        bg: "var(--alert-soft)",
        color: "var(--alert)",
        label: tipe === "REQUEST_DITOLAK" ? "Ditolak" : "Dibatalkan",
      };
    case "REQUEST_BARU":
      return {
        bg: "var(--sky-pale)",
        color: "var(--sky-deep)",
        label: "Request Baru",
      };
    default:
      return {
        bg: "var(--pill-bg)",
        color: "var(--pill-text)",
        label: "Info MIT",
      };
  }
}

export function NotificationBell() {
  const router = useRouter();
  const { user, isAuthenticated } = useAuth();
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [busyItemId, setBusyItemId] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fetchNotifications = useCallback(async (showSpinner = false) => {
    if (!isAuthenticated) return;
    if (showSpinner) setLoading(true);
    try {
      const data = await notificationsApi.list(20);
      setUnreadCount(data.unreadCount);
      setItems(data.items);
      setErrorMessage(null);
    } catch (error) {
      if (showSpinner) {
        setErrorMessage(
          isApiError(error)
            ? error.message
            : "Gagal memuat daftar notifikasi.",
        );
      }
    } finally {
      if (showSpinner) setLoading(false);
    }
  }, [isAuthenticated]);

  // Initial load + periodic polling while page is visible
  useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;

    notificationsApi
      .list(20)
      .then((data) => {
        if (!active) return;
        setUnreadCount(data.unreadCount);
        setItems(data.items);
      })
      .catch(() => {
        // Silent background fetch failure
      });

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchNotifications(false);
      }
    }, POLL_INTERVAL_MS);

    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [isAuthenticated, fetchNotifications]);

  // Close on click outside & Escape key
  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  function handleTogglePopover() {
    const nextOpen = !open;
    setOpen(nextOpen);
    if (nextOpen) {
      void fetchNotifications(true);
    }
  }

  async function handleMarkAllRead() {
    if (markingAll || unreadCount === 0) return;
    setMarkingAll(true);
    try {
      await notificationsApi.markAllRead();
      setUnreadCount(0);
      setItems((prev) => prev.map((item) => ({ ...item, isRead: true })));
      setErrorMessage(null);
    } catch (error) {
      setErrorMessage(
        isApiError(error)
          ? error.message
          : "Gagal menandai semua notifikasi sebagai dibaca.",
      );
    } finally {
      setMarkingAll(false);
    }
  }

  async function handleNotificationClick(item: NotificationItem) {
    if (!item.isRead && busyItemId === null) {
      setBusyItemId(item.id);
      try {
        await notificationsApi.markRead(item.id);
        setItems((prev) =>
          prev.map((row) =>
            row.id === item.id ? { ...row, isRead: true } : row,
          ),
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));
      } catch {
        // Keep popover usable even if markRead fails
      } finally {
        setBusyItemId(null);
      }
    }

    const targetPath = resolveNotificationTargetPath(user?.role, item);
    setOpen(false);
    if (targetPath) {
      router.push(targetPath);
    }
  }

  const badgeText = formatNotificationBadgeCount(unreadCount);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleTogglePopover}
        aria-label={
          badgeText
            ? `Notifikasi (${badgeText} belum dibaca)`
            : "Notifikasi"
        }
        aria-expanded={open}
        aria-haspopup="dialog"
        title="Notifikasi"
        className="relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-[10px] border border-white/20 bg-white/12 text-white transition-colors hover:bg-white/22"
      >
        <Bell className="h-4 w-4" />
        {badgeText && (
          <span
            style={{ background: "var(--alert)" }}
            className="pointer-events-none absolute -top-1.5 -right-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-[#435769] px-1 font-mono text-[9.5px] font-bold leading-none text-white tabular-nums shadow-sm"
          >
            {badgeText}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Daftar Notifikasi"
          className="vec-card fixed top-[62px] right-3 left-3 z-50 flex max-h-[min(78vh,480px)] flex-col overflow-hidden text-[var(--text-primary)] sm:absolute sm:top-[calc(100%+8px)] sm:right-0 sm:left-auto sm:w-[376px]"
        >
          {/* Header */}
          <div
            style={{
              background: "var(--card-soft-bg)",
              borderColor: "var(--divider)",
            }}
            className="flex shrink-0 items-center justify-between gap-2 border-b px-4 py-3"
          >
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
                NOTIFIKASI
              </span>
              {badgeText && (
                <span
                  style={{
                    background: "var(--alert-soft)",
                    color: "var(--alert)",
                  }}
                  className="rounded-full px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums"
                >
                  {badgeText} baru
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={loading}
                onClick={() => void fetchNotifications(true)}
                aria-label="Muat ulang notifikasi"
                title="Muat ulang"
                className="vec-btn flex h-7 w-7 items-center justify-center disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
                />
              </button>

              <button
                type="button"
                disabled={markingAll || unreadCount === 0}
                onClick={() => void handleMarkAllRead()}
                className="vec-btn inline-flex items-center gap-1 px-2.5 py-1 font-mono text-[10.5px] font-bold disabled:cursor-not-allowed disabled:opacity-45"
              >
                {markingAll ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <CheckCheck className="h-3 w-3 text-[var(--sky-deep)]" />
                )}
                <span>Tandai semua dibaca</span>
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="min-h-0 flex-1 overflow-y-auto">
            {loading && items.length === 0 ? (
              <div className="space-y-2.5 p-4">
                {[0, 1, 2].map((idx) => (
                  <div
                    key={idx}
                    style={{ background: "var(--pill-bg)" }}
                    className="h-16 animate-pulse rounded-[12px]"
                  />
                ))}
              </div>
            ) : errorMessage ? (
              <div className="flex flex-col items-center gap-2.5 p-6 text-center">
                <AlertCircle
                  className="h-6 w-6"
                  style={{ color: "var(--alert)" }}
                />
                <p className="text-xs font-medium text-[var(--text-secondary)]">
                  {errorMessage}
                </p>
                <button
                  type="button"
                  onClick={() => void fetchNotifications(true)}
                  className="vec-btn px-3 py-1.5 font-mono text-[11px] font-bold"
                >
                  Coba Lagi
                </button>
              </div>
            ) : items.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-5 py-10 text-center">
                <div
                  style={{
                    background: "var(--sky-pale)",
                    color: "var(--sky-deep)",
                  }}
                  className="flex h-10 w-10 items-center justify-center rounded-full"
                >
                  <Bell className="h-4 w-4" />
                </div>
                <p className="text-sm font-bold text-[var(--text-primary)]">
                  Belum ada notifikasi
                </p>
                <p className="max-w-[240px] text-xs text-[var(--text-secondary)]">
                  Pembaruan request MIT, ACC jadwal, dan verifikasi TTD akan muncul di sini.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-[var(--divider)]">
                {items.map((item) => {
                  const accent = getTypeAccent(item.tipe);
                  const isBusy = busyItemId === item.id;

                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleNotificationClick(item)}
                        style={{
                          background: item.isRead
                            ? "transparent"
                            : "var(--sky-pale)",
                        }}
                        className="flex w-full cursor-pointer items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--pill-bg)]/60 disabled:opacity-60"
                      >
                        <span
                          aria-hidden="true"
                          style={{
                            background: item.isRead
                              ? "var(--border-strong)"
                              : "var(--sky-deep)",
                          }}
                          className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                        />

                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span
                              style={{
                                background: accent.bg,
                                color: accent.color,
                              }}
                              className="rounded-full px-2 py-0.5 font-mono text-[9.5px] font-bold uppercase"
                            >
                              {accent.label}
                            </span>
                            <span className="shrink-0 font-mono text-[10px] text-[var(--text-muted)]">
                              {formatRelativeNotificationTime(item.createdAt)}
                            </span>
                          </div>

                          <p
                            className={`text-xs leading-snug ${
                              item.isRead
                                ? "font-semibold text-[var(--text-secondary)]"
                                : "font-bold text-[var(--text-primary)]"
                            }`}
                          >
                            {item.judul}
                          </p>
                          <p className="line-clamp-2 text-[11.5px] leading-relaxed text-[var(--text-secondary)]">
                            {item.pesan}
                          </p>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
