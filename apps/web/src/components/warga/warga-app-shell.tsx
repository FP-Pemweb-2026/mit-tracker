"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import {
  Bell,
  CalendarDays,
  ClipboardList,
  Inbox,
  LogOut,
  Menu,
  Moon,
  Sun,
  UserCircle,
  X,
} from "lucide-react";
import { MitLogo } from "@/components/brand/mit-logo";
import { useAuth } from "@/context/auth-context";
import { useTheme } from "@/context/theme-context";
import { padTwoDigits } from "@/lib/warga-jadwal-validation";

interface WargaAppShellProps {
  heroTitle?: string;
  tabLabel?: string;
  splitRightLabel?: string;
  activeNav?: "dashboard" | "jadwal" | "permintaan";
  activeWeekNumber?: number | null;
  pendingCountBadge?: number;
  unreadNotifCount?: number;
  children: ReactNode;
}

function getInitials(nama: string | undefined): string {
  if (!nama) return "WG";
  const parts = nama.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "WG";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

const WARGA_NAV_ITEMS = [
  {
    key: "dashboard" as const,
    code: "01",
    label: "Dashboard To-Do",
    tabTitle: "DASHBOARD TO-DO",
    href: "/warga",
    icon: ClipboardList,
  },
  {
    key: "jadwal" as const,
    code: "02",
    label: "Ketersediaan Saya",
    tabTitle: "KETERSEDIAAN SAYA",
    href: "/warga/jadwal",
    icon: CalendarDays,
  },
  {
    key: "permintaan" as const,
    code: "03",
    label: "Request Masuk",
    tabTitle: "REQUEST MASUK",
    href: "/warga/permintaan",
    icon: Inbox,
  },
] as const;

export function WargaAppShell({
  heroTitle,
  tabLabel,
  splitRightLabel,
  activeNav = "jadwal",
  activeWeekNumber,
  pendingCountBadge,
  unreadNotifCount = 0,
  children,
}: WargaAppShellProps) {
  const { user, logout } = useAuth();
  const { isDark: isMoonlight, toggleTheme } = useTheme();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    if (!sidebarOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setSidebarOpen(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [sidebarOpen]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
    }
  }

  const initials = getInitials(user?.nama);
  const weekPill =
    activeWeekNumber != null ? `WK ${padTwoDigits(activeWeekNumber)}` : "MIT '26";
  const activeItem = WARGA_NAV_ITEMS.find((item) => item.key === activeNav);
  const resolvedTabLabel =
    tabLabel ?? activeItem?.tabTitle ?? heroTitle ?? "DASHBOARD TO-DO";

  return (
    <div
      style={{ background: "var(--bg-canvas)" }}
      className="min-h-screen flex flex-col text-[var(--text-primary)] transition-colors duration-150"
    >
      {/* Sticky Gradient Top Navbar (h-[56px]) */}
      <header
        style={{ background: "var(--topbar-grad)" }}
        className="sticky top-0 z-40 flex h-[56px] items-center justify-between border-b border-white/15 px-3 text-white transition-colors duration-150 sm:px-5"
      >
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setSidebarOpen((prev) => !prev)}
            aria-label="Buka menu navigasi"
            aria-expanded={sidebarOpen}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-white transition-colors duration-150 hover:bg-white/10"
          >
            <Menu className="h-5 w-5" />
          </button>

          <Link href="/warga" className="inline-flex items-center gap-2">
            <MitLogo variant="glass" size={30} />
            <span className="text-lg font-bold tracking-tight text-white">
              MIT
            </span>
            <span className="hidden sm:inline-flex rounded-full border border-white/35 bg-white/10 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-white">
              TRACKER
            </span>
          </Link>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5">
          {/* Theme Toggle Pill (MOONLIGHT / DAY) */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              isMoonlight ? "Ganti ke tema Day" : "Ganti ke tema Moonlight"
            }
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-white/25 bg-white/10 font-mono text-[11px] font-bold uppercase tracking-wider text-white transition-colors duration-150 hover:bg-white/20 sm:w-auto sm:px-3 sm:py-1.5"
          >
            {isMoonlight ? (
              <>
                <Sun className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">DAY</span>
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">MOONLIGHT</span>
              </>
            )}
          </button>

          {/* Notification Bell */}
          <button
            type="button"
            aria-label="Notifikasi"
            className="relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-white transition-colors duration-150 hover:bg-white/10"
          >
            <Bell className="h-[18px] w-[18px]" />
            {unreadNotifCount > 0 && (
              <span className="absolute top-1 right-1 flex min-w-[16px] items-center justify-center rounded-full bg-[#D9483B] px-1 font-mono text-[9px] font-bold leading-4 text-white tabular-nums">
                {unreadNotifCount > 99 ? "99+" : unreadNotifCount}
              </span>
            )}
          </button>

          {/* Avatar Pill */}
          <Link
            href="/profil"
            title={user?.nama ?? "Profil Warga"}
            aria-label="Buka profil"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/30 bg-white/15 font-mono text-xs font-bold text-white transition-colors duration-150 hover:bg-white/25"
          >
            {initials}
          </Link>
        </div>
      </header>

      {/* Single-Source Slide-Over Sidebar Drawer (Desktop & Mobile) */}
      {sidebarOpen && (
        <div
          style={{ backgroundColor: "var(--modal-backdrop)" }}
          className="fixed inset-0 z-50 flex backdrop-blur-[2px] transition-opacity duration-150"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setSidebarOpen(false);
            }
          }}
        >
          <aside
            aria-label="Menu Navigasi Warga"
            style={{ background: "var(--sidebar-bg)" }}
            className="flex h-full w-[260px] max-w-[85vw] flex-col border-r border-[var(--border-soft)] text-[var(--text-primary)] shadow-xl transition-colors duration-150"
          >
            {/* Sidebar Header */}
            <div
              style={{ background: "var(--sidebar-hdr)" }}
              className="flex items-center justify-between border-b border-[var(--border-soft)] px-4 py-3.5"
            >
              <div className="flex items-center gap-2">
                <MitLogo size={20} />
                <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                  MENU · WARGA
                </span>
                <span className="rounded-full bg-[var(--brand-soft)] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--brand)] tabular-nums">
                  {weekPill}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Tutup menu navigasi"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[var(--muted)] transition-colors duration-150 hover:bg-[var(--card-soft)] hover:text-[var(--ink)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Sidebar Nav Links */}
            <nav aria-label="Navigasi Warga" className="flex-1 space-y-1.5 p-3">
              {WARGA_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = item.key === activeNav;
                return (
                  <Link
                    key={item.code}
                    href={item.href}
                    onClick={() => setSidebarOpen(false)}
                    aria-current={isActive ? "page" : undefined}
                    className={`flex items-center justify-between gap-2 rounded-[11px] px-3 py-2.5 text-sm transition-colors duration-150 ${
                      isActive
                        ? "bg-gradient-to-r from-[#4B7596] to-[#73B0D0] font-bold text-white shadow-[0_6px_16px_-6px_rgba(74,141,179,0.55)]"
                        : "font-medium text-[var(--text-secondary)] hover:bg-[var(--sky-pale)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`font-mono text-[11px] font-bold tabular-nums ${
                          isActive ? "text-white/80" : "text-[var(--muted)]"
                        }`}
                      >
                        {item.code}
                      </span>
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>

                    {item.key === "permintaan" &&
                      typeof pendingCountBadge === "number" &&
                      pendingCountBadge > 0 && (
                        <span className="flex min-w-[20px] items-center justify-center rounded-full bg-[#D9483B] px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none text-white tabular-nums">
                          {pendingCountBadge > 99 ? "99+" : pendingCountBadge}
                        </span>
                      )}
                  </Link>
                );
              })}
            </nav>

            {/* Sidebar Footer */}
            <div
              style={{ background: "var(--sidebar-ftr)" }}
              className="space-y-2.5 border-t border-[var(--border-soft)] p-3.5"
            >
              <div className="flex items-center gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--card-bg)] p-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--brand-soft)] font-mono text-xs font-bold text-[var(--brand)]">
                  {initials}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[var(--ink)]">
                    {user?.nama ?? "Warga MIT"}
                  </p>
                  <p className="truncate font-mono text-[11px] text-[var(--muted)] tabular-nums">
                    {user?.nimNrp ?? "—"}
                    {user?.kelompok?.namaKelompok
                      ? ` · ${user.kelompok.namaKelompok}`
                      : ""}
                  </p>
                </div>
              </div>

              <Link
                href="/profil"
                onClick={() => setSidebarOpen(false)}
                className="flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--card-bg)] px-3 py-2 text-xs font-medium text-[var(--ink)] transition-colors duration-150 hover:bg-[var(--card-soft)]"
              >
                <UserCircle className="h-4 w-4 shrink-0 text-[var(--muted)]" />
                <span>Profil &amp; Ganti Password</span>
              </Link>

              <button
                type="button"
                disabled={loggingOut}
                onClick={() => {
                  void handleLogout();
                }}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#D9483B]/40 bg-transparent px-3 py-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#D9483B] transition-colors duration-150 hover:bg-[#D9483B]/10 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>{loggingOut ? "KELUAR..." : "KELUAR / LOGOUT"}</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content: Soft Folder-Tab Stage Container */}
      <main className="mx-auto w-full max-w-[1160px] flex-1 px-3 py-5 sm:px-6 sm:py-7">
        {/* Folder Tab Row */}
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div className="relative z-10 -mb-px inline-flex items-center gap-2 rounded-t-[14px] border border-b-0 border-[var(--folder-border)] bg-[var(--folder-tab-fill)] px-5 py-2.5 font-sans text-xs font-bold uppercase tracking-wider text-[var(--folder-tab-text)] transition-colors duration-150">
            <span>{resolvedTabLabel}</span>
            {activeNav === "permintaan" &&
              typeof pendingCountBadge === "number" &&
              pendingCountBadge > 0 && (
                <span className="rounded-full bg-[var(--alert)] px-1.5 py-0.5 font-mono text-[10px] leading-none text-white tabular-nums">
                  {pendingCountBadge > 99 ? "99+" : pendingCountBadge}
                </span>
              )}
          </div>

          {splitRightLabel && (
            <span className="mb-1.5 inline-flex items-center rounded-full border border-[var(--badge-border)] bg-[var(--sky-pale)] px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--sky-deep)] tabular-nums">
              {splitRightLabel}
            </span>
          )}
        </div>

        {/* Folder Stage Body */}
        <div
          style={{ boxShadow: "var(--shadow-frame)" }}
          className="rounded-[0_20px_20px_20px] border border-[var(--folder-border)] bg-[var(--folder-surface)] p-4 transition-colors duration-150 sm:p-6"
        >
          <div className="space-y-5">{children}</div>
        </div>
      </main>
    </div>
  );
}
