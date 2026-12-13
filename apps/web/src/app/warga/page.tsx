"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { ArrowUpRight, CheckCircle2, XCircle } from "lucide-react";
import {
  TodoReminderCard,
  type TodoActionHelpers,
} from "@/components/todo/todo-reminder-card";
import { CelestialBackdrop } from "@/components/ui/celestial-backdrop";
import { FolderPageFrame } from "@/components/ui/folder-page-frame";
import { CancelTodoModal } from "@/components/warga/cancel-todo-modal";
import { CompleteTodoModal } from "@/components/warga/complete-todo-modal";
import { useAuth } from "@/context/auth-context";
import { useToast } from "@/context/toast-context";
import {
  wargaTodoActionsApi,
  type CancelTodoPayload,
  type CompleteTodoPayload,
} from "@/lib/warga-todo-actions-api";
import type { TodoItem } from "@/types/todo";

interface ActiveTodoActionTarget {
  item: TodoItem;
  refresh: () => Promise<void>;
  closeDetailModal?: () => void;
}

export default function WargaDashboardPage() {
  const { user, refreshSession } = useAuth();
  const { showToast } = useToast();

  const [refreshKey, setRefreshKey] = useState(0);
  const [completingTarget, setCompletingTarget] =
    useState<ActiveTodoActionTarget | null>(null);
  const [cancellingTarget, setCancellingTarget] =
    useState<ActiveTodoActionTarget | null>(null);

  const refetchTodoAndPermintaan = useCallback(
    async (target: ActiveTodoActionTarget) => {
      target.closeDetailModal?.();
      await Promise.allSettled([
        target.refresh(),
        wargaTodoActionsApi.refetchPermintaan(),
      ]);
      setRefreshKey((prev) => prev + 1);
    },
    [],
  );

  const handleConfirmComplete = useCallback(
    async (id: number, payload: CompleteTodoPayload) => {
      const res = await wargaTodoActionsApi.complete(id, payload);
      if (res.savedTtdUrl && res.savedTtdUrl !== user?.savedTtdUrl) {
        await refreshSession();
      }
      showToast(
        res.signedCount > 0
          ? `${res.signedCount} Maba diberi TTD sah & pertemuan diselesaikan.`
          : "Pertemuan ditandai Selesai / TTD Sah.",
        "success",
      );
      if (completingTarget) {
        await refetchTodoAndPermintaan(completingTarget);
      }
    },
    [
      completingTarget,
      refreshSession,
      refetchTodoAndPermintaan,
      showToast,
      user?.savedTtdUrl,
    ],
  );

  const handleConfirmCancel = useCallback(
    async (id: number, payload: CancelTodoPayload) => {
      await wargaTodoActionsApi.cancel(id, payload);
      showToast("Jadwal pertemuan berhasil dibatalkan.", "info");
      if (cancellingTarget) {
        await refetchTodoAndPermintaan(cancellingTarget);
      }
    },
    [cancellingTarget, refetchTodoAndPermintaan, showToast],
  );

  const renderPerMabaButtons = useCallback(
    (
      item: TodoItem,
      helpers: { refresh: () => Promise<void>; closeModal?: () => void },
      compact: boolean,
    ) => (
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() =>
            setCompletingTarget({
              item,
              refresh: helpers.refresh,
              closeDetailModal: helpers.closeModal,
            })
          }
          style={{ background: "var(--done)", color: "#FFFFFF" }}
          className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-[10px] font-mono font-bold uppercase tracking-wider transition-all hover:brightness-105 ${
            compact
              ? "px-2.5 py-1.5 text-[10.5px]"
              : "flex-1 min-w-[190px] px-3.5 py-2.5 text-xs"
          }`}
        >
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          <span>Konfirmasi Selesai / TTD Sah</span>
        </button>

        <button
          type="button"
          onClick={() =>
            setCancellingTarget({
              item,
              refresh: helpers.refresh,
              closeDetailModal: helpers.closeModal,
            })
          }
          style={{
            background: "var(--alert-soft)",
            color: "var(--alert)",
            borderColor: "var(--alert)",
          }}
          className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border font-mono font-bold uppercase tracking-wider transition-all hover:brightness-95 ${
            compact ? "px-2.5 py-1.5 text-[10.5px]" : "px-3.5 py-2.5 text-xs"
          }`}
        >
          <XCircle className="h-3.5 w-3.5 shrink-0" />
          <span>Batalkan Jadwal</span>
        </button>
      </div>
    ),
    [],
  );

  return (
    <FolderPageFrame title="DASHBOARD WARGA">
      <div className="space-y-4">
        <section className="vec-card relative overflow-hidden p-5 sm:p-6">
          <CelestialBackdrop compact />
          <div className="relative z-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="space-y-1.5">
              <span className="vec-badge font-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-normal sm:tracking-wider">
                <span>
                  MIT &apos;26 · WARGA
                  {user?.kelompok?.namaKelompok
                    ? ` · ${user.kelompok.namaKelompok}`
                    : ""}
                </span>
              </span>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--text-primary)]">
                Halo, {user?.nama ?? "Warga"}
              </h1>
              <p className="max-w-xl text-sm text-[var(--text-secondary)]">
                Pantau jadwal pertemuan MIT bersama Maba dan konfirmasi selesai
                atau TTD sah per maba di sini.
              </p>
            </div>

            <Link
              href="/warga/jadwal"
              className="vec-btn inline-flex items-center gap-2 self-start px-3.5 py-2 font-mono text-xs font-bold sm:self-center"
            >
              <span>Kelola Jadwal</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </section>

        <TodoReminderCard
          refreshKey={refreshKey}
          renderItemActions={(item, helpers) =>
            renderPerMabaButtons(item, helpers, true)
          }
          renderModalActions={(item, helpers: TodoActionHelpers) =>
            renderPerMabaButtons(item, helpers, false)
          }
        />
      </div>

      {/* Dialog Konfirmasi Cepat Selesai / TTD Sah */}
      {completingTarget && (
        <CompleteTodoModal
          key={`complete-${completingTarget.item.id}`}
          item={completingTarget.item}
          open={true}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) setCompletingTarget(null);
          }}
          onConfirmComplete={handleConfirmComplete}
        />
      )}

      {/* Dialog Batalkan Jadwal (Wajib Alasan) */}
      {cancellingTarget && (
        <CancelTodoModal
          key={`cancel-${cancellingTarget.item.id}`}
          item={cancellingTarget.item}
          open={true}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) setCancellingTarget(null);
          }}
          onConfirmCancel={handleConfirmCancel}
        />
      )}
    </FolderPageFrame>
  );
}
