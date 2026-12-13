"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { CelestialBackdrop } from "@/components/ui/celestial-backdrop";
import { FolderPageFrame } from "@/components/ui/folder-page-frame";
import { useAuth } from "@/context/auth-context";

export function RolePlaceholder({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  const { user } = useAuth();
  const tabTitle =
    user?.role === "ADMIN"
      ? "MONITORING WARGA"
      : user?.role === "WARGA"
        ? "DASHBOARD WARGA"
        : "BERANDA";

  return (
    <FolderPageFrame title={tabTitle}>
      <section className="vec-card relative overflow-hidden p-5 sm:p-6">
        <CelestialBackdrop compact />
        <div className="relative z-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-1.5">
            <span className="vec-badge font-mono text-[11px] font-bold uppercase tracking-wider">
              <span>MIT &apos;26 · {user?.role ?? "AKUN"}</span>
            </span>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--text-primary)]">
              {title}
            </h1>
            <p className="max-w-xl text-sm text-[var(--text-secondary)]">
              {description}
            </p>
          </div>

          <Link
            href="/profil"
            className="vec-btn inline-flex items-center gap-2 self-start px-3.5 py-2 font-mono text-xs font-bold sm:self-center"
          >
            <span>Lihat Profil</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </section>
    </FolderPageFrame>
  );
}
