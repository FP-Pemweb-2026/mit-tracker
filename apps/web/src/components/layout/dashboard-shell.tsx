"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  ArrowUpRight,
  LogOut,
  Menu,
  Moon,
  Sun,
  X,
} from "lucide-react";
import { MitLogo } from "@/components/brand/mit-logo";
import { NotificationBell } from "@/components/layout/notification-bell";
import { TypingTrackerBadge } from "@/components/layout/typing-tracker-badge";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { useAuth } from "@/context/auth-context";
import { useTheme } from "@/context/theme-context";
import { cn } from "@/lib/utils";
import { getRoleHomePath, type Role } from "@/types/auth";

interface NavItem {
  code: string;
  label: string;
  href: string;
  exact?: boolean;
}

const ROLE_NAV_ITEMS: Record<Role, NavItem[]> = {
  MABA: [
    { code: "01", label: "Beranda", href: "/maba", exact: true },
    { code: "02", label: "Cari Warga", href: "/maba/cari" },
    { code: "03", label: "Permintaanku", href: "/maba/permintaan" },
  ],
  WARGA: [
    { code: "01", label: "Dashboard To-Do", href: "/warga", exact: true },
    { code: "02", label: "Ketersediaan Saya", href: "/warga/jadwal" },
    { code: "03", label: "Request Masuk", href: "/warga/request" },
    { code: "04", label: "Kelompok Saya", href: "/warga/kelompok" },
  ],
  ADMIN: [
    { code: "01", label: "Monitoring Warga", href: "/admin", exact: true },
    { code: "02", label: "Reporting Maba", href: "/admin/reporting" },
    { code: "03", label: "Kelompok Warga", href: "/admin/kelompok" },
    { code: "04", label: "Threshold & Aturan", href: "/admin/aturan" },
    { code: "05", label: "Periode Minggu", href: "/admin/minggu" },
    { code: "06", label: "Manajemen Akun", href: "/admin/users" },
  ],
};

function getInitials(nama?: string): string {
  if (!nama) return "MT";
  const parts = nama.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "MT";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

function isNavItemActive(pathname: string, item: NavItem): boolean {
  if (item.href.includes("#")) return false;
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function DashboardShell({
  children,
  notificationSlot,
}: {
  children: ReactNode;
  notificationSlot?: ReactNode;
}) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();

  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const role: Role = user?.role ?? "MABA";
  const navItems = ROLE_NAV_ITEMS[role];
  const homeHref = getRoleHomePath(role);
  const initials = getInitials(user?.nama);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      setMobileOpen(false);
      await logout();
    } finally {
      setLoggingOut(false);
    }
  }

  function handleMenuToggle() {
    if (typeof window !== "undefined" && window.innerWidth >= 1024) {
      setDesktopCollapsed((prev) => !prev);
    } else {
      setMobileOpen((prev) => !prev);
    }
  }

  const renderNavList = (closeOnNavigate: boolean) => (
    <nav aria-label="Menu navigasi utama" className="p-3 space-y-1.5">
      {navItems.map((item) => {
        const active = isNavItemActive(pathname, item);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => {
              if (closeOnNavigate) {
                setMobileOpen(false);
              }
            }}
            className={cn(
              "flex min-h-[40px] w-full items-center justify-between rounded-[11px] px-3 py-2 text-xs transition-all",
              active
                ? "bg-gradient-to-r from-[#4B7596] to-[#73B0D0] font-bold text-white shadow-[0_6px_16px_-6px_rgba(74,141,179,0.55)]"
                : "font-semibold text-[var(--text-secondary)] hover:bg-[var(--sky-pale)] hover:text-[var(--text-primary)]",
            )}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <span
                className={cn(
                  "font-mono text-[11px] shrink-0",
                  active ? "text-white/85" : "text-[var(--text-muted)]",
                )}
              >
                {item.code}
              </span>
              <span className="truncate">{item.label}</span>
            </span>
          </Link>
        );
      })}
    </nav>
  );

  const renderSidebarFooter = (closeOnNavigate: boolean) => (
    <div
      style={{ background: "var(--sidebar-ftr)", borderColor: "var(--border-soft)" }}
      className="p-3 border-t space-y-2.5 shrink-0"
    >
      <div
        style={{ background: "var(--card-bg)", borderColor: "var(--border-soft)" }}
        className="rounded-[12px] border p-3 shadow-xs"
      >
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#5B7D99] to-[#7DC0E2] font-mono text-xs font-bold text-white">
            {initials}
          </div>
          <div className="min-w-0">
            <div className="truncate text-xs font-bold text-[var(--text-primary)]">
              {user?.nama ?? "Pengguna"}
            </div>
            <div className="truncate font-mono text-[11px] text-[var(--text-muted)]">
              {user?.nimNrp ?? "-"}
            </div>
          </div>
        </div>
        <Link
          href="/profil"
          onClick={() => {
            if (closeOnNavigate) {
              setMobileOpen(false);
            }
          }}
          style={{ borderColor: "var(--divider)" }}
          className={cn(
            "mt-2.5 flex w-full items-center justify-between border-t pt-2 font-mono text-[11px] font-bold transition-colors",
            pathname === "/profil"
              ? "text-[var(--sky-deep)]"
              : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
          )}
        >
          <span>Profil &amp; Ganti Password</span>
          <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
        </Link>
      </div>

      <button
        type="button"
        disabled={loggingOut}
        onClick={() => {
          void handleLogout();
        }}
        style={{ color: "var(--alert)" }}
        className="vec-btn flex w-full items-center justify-between px-3 py-2 font-mono text-xs font-bold disabled:opacity-55"
      >
        <span>{loggingOut ? "KELUAR..." : "KELUAR / LOGOUT"}</span>
        <LogOut className="h-3.5 w-3.5 shrink-0" />
      </button>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col">
      {/* 1. STICKY TOP BAR */}
      <header
        style={{ background: "var(--topbar-grad)" }}
        className="sticky top-0 z-40 flex h-[56px] shrink-0 items-center justify-between gap-2 border-b border-white/15 px-3 text-white shadow-[0_6px_22px_-8px_rgba(12,20,30,0.42)] sm:px-5"
      >
        <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={handleMenuToggle}
            aria-label="Buka atau tutup menu navigasi"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-[10px] border border-white/20 bg-white/12 text-white transition-colors hover:bg-white/22"
          >
            <Menu className="h-4 w-4" />
          </button>

          <Link href={homeHref} className="flex min-w-0 shrink-0 items-center gap-2">
            <MitLogo variant="glass" size={30} />
            <span className="text-lg sm:text-xl font-bold leading-none tracking-tight text-white">
              MIT
            </span>
            <TypingTrackerBadge className="hidden sm:inline-flex" />
          </Link>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {/* Day / Moonlight Mode Toggle (Icon-only) */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? "Ubah ke Day Mode" : "Ubah ke Moonlight Mode"}
            title={isDark ? "Ubah ke Day Mode" : "Ubah ke Moonlight Mode"}
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-[10px] border border-white/20 bg-white/12 text-white transition-colors hover:bg-white/22"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {/* Notification Bell Slot (Shared #8) */}
          {notificationSlot ?? <NotificationBell />}

          {/* Profile Pill */}
          <Link
            href="/profil"
            aria-label={user?.nama ? `Profil ${user.nama}` : "Profil"}
            className="flex h-9 w-9 items-center justify-center gap-2 rounded-full border border-white/20 bg-white/12 transition-colors hover:bg-white/22 lg:w-auto lg:pl-1.5 lg:pr-2.5"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-[#F1F8FD] to-[#C6DFEE] font-mono text-[11px] font-bold text-[#243342]">
              {initials}
            </span>
            <span className="hidden pr-0.5 text-xs font-semibold text-white lg:inline max-w-[140px] truncate">
              {user?.nama ?? "Profil"}
            </span>
          </Link>
        </div>
      </header>

      {/* 2. MOBILE SHEET DRAWER (shadcn/ui Sheet — auto-closes on navigation!) */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent
          side="left"
          style={{ background: "var(--sidebar-bg)" }}
          className="p-0 lg:hidden"
        >
          <div
            style={{ background: "var(--sidebar-hdr)", borderColor: "var(--border-soft)" }}
            className="flex items-center justify-between border-b px-4 py-3"
          >
            <div className="flex items-center gap-2.5">
              <MitLogo size={24} />
              <div>
                <SheetTitle className="text-[var(--text-primary)]">
                  MENU · {role}
                </SheetTitle>
                <SheetDescription className="sr-only">
                  Menu navigasi utama MIT Tracker
                </SheetDescription>
              </div>
            </div>
            <SheetClose aria-label="Tutup menu navigasi">
              <X className="h-4 w-4" />
            </SheetClose>
          </div>

          <div className="flex flex-1 flex-col justify-between overflow-y-auto">
            {renderNavList(true)}
            {renderSidebarFooter(true)}
          </div>
        </SheetContent>
      </Sheet>

      {/* 3. APP BODY: DESKTOP COLLAPSIBLE SIDEBAR + MAIN STAGE */}
      <div className="flex min-w-0 flex-1">
        <aside
          aria-label="Navigasi desktop"
          style={{
            background: "var(--sidebar-bg)",
            borderColor: desktopCollapsed ? "transparent" : "var(--border-soft)",
          }}
          className={cn(
            "hidden lg:sticky lg:top-[56px] lg:flex lg:h-[calc(100vh-56px)] lg:shrink-0 lg:flex-col lg:overflow-hidden lg:border-r lg:transition-[width,border-color] lg:duration-200",
            desktopCollapsed ? "lg:w-0" : "lg:w-[236px]",
          )}
        >
          <div className="flex w-[236px] flex-1 flex-col justify-between overflow-y-auto">
            <div>
              <div
                style={{ background: "var(--sidebar-hdr)", borderColor: "var(--border-soft)" }}
                className="flex items-center justify-between border-b px-4 py-3"
              >
                <span className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  <MitLogo size={20} />
                  <span>MENU · {role}</span>
                </span>
                <span
                  style={{
                    background: "var(--card-bg)",
                    color: "var(--sky-deep)",
                    borderColor: "var(--badge-border)",
                  }}
                  className="rounded-full border px-2 py-0.5 font-mono text-[10.5px] font-bold"
                >
                  MIT &apos;26
                </span>
              </div>
              {renderNavList(false)}
            </div>

            {renderSidebarFooter(false)}
          </div>
        </aside>

        <main className="min-w-0 flex-1">
          <div className="mx-auto max-w-[1180px] px-3 py-4 sm:px-5 sm:py-5 lg:px-7 lg:py-6">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
