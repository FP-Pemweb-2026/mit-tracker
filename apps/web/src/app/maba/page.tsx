"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { TodoReminderCard } from "@/components/todo/todo-reminder-card";
import { CelestialBackdrop } from "@/components/ui/celestial-backdrop";
import { FolderPageFrame } from "@/components/ui/folder-page-frame";
import { useAuth } from "@/context/auth-context";

export default function MabaDashboardPage() {
  const { user } = useAuth();

  return (
    <FolderPageFrame title="BERANDA">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1.45fr)_minmax(290px,1fr)] items-stretch">
        <section className="vec-card relative flex flex-col justify-between overflow-hidden p-5 sm:p-6 min-h-[260px]">
          <CelestialBackdrop />
          <div className="relative z-10 space-y-2">
            <span className="vec-badge font-mono text-[11px] font-bold uppercase tracking-wider">
              <span>MIT &apos;26 · MABA</span>
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
              Halo, {user?.nama ?? "Maba"}
            </h1>
            <p className="max-w-lg text-sm leading-relaxed text-[var(--text-secondary)]">
              Pantau jadwal MIT kamu di sini.
            </p>
          </div>

          <div className="relative z-10 mt-6 flex flex-wrap items-center gap-2.5">
            <Link
              href="/profil"
              className="vec-btn inline-flex items-center gap-2 px-3.5 py-2 font-mono text-xs font-bold"
            >
              <span>Lihat Profil</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </section>

        <TodoReminderCard />
      </div>
    </FolderPageFrame>
  );
}
