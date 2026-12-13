"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { CassetteProgressCard } from "@/components/maba/cassette-progress-card";
import { CompositionTrackerCard } from "@/components/maba/composition-tracker-card";
import { RiwayatTtdSection } from "@/components/maba/riwayat-ttd-section";
import { TotalTtdCard } from "@/components/maba/total-ttd-card";
import { TodoReminderCard } from "@/components/todo/todo-reminder-card";
import { FolderPageFrame } from "@/components/ui/folder-page-frame";
import { useAuth } from "@/context/auth-context";
import { isApiError } from "@/lib/api-client";
import { mabaDashboardApi } from "@/lib/maba-dashboard-api";
import { buildCassetteWeeks } from "@/lib/maba-dashboard-utils";
import type {
  MabaDashboardData,
  MabaRiwayatTtdItem,
  MingguMitSummary,
} from "@/types/maba-dashboard";
import type { TodoItem } from "@/types/todo";

export default function MabaDashboardPage() {
  const { user } = useAuth();
  const [dashboard, setDashboard] = useState<MabaDashboardData | null>(null);
  const [riwayat, setRiwayat] = useState<MabaRiwayatTtdItem[]>([]);
  const [mingguList, setMingguList] = useState<MingguMitSummary[]>([]);
  const [upcomingTodos, setUpcomingTodos] = useState<TodoItem[]>([]);

  const [loading, setLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState<string | null>(null);
  const [riwayatError, setRiwayatError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const handleRetryAll = useCallback(() => {
    setLoading(true);
    setDashboardError(null);
    setRiwayatError(null);
    setReloadNonce((n) => n + 1);
  }, []);

  const handleTodoItemsChange = useCallback((items: TodoItem[]) => {
    setUpcomingTodos(items);
  }, []);

  useEffect(() => {
    let active = true;

    async function loadDashboardData() {
      const [dashResult, riwayatResult, mingguResult] = await Promise.allSettled([
        mabaDashboardApi.getDashboard(),
        mabaDashboardApi.getRiwayatTtd(),
        mabaDashboardApi.getMingguList(),
      ]);

      if (!active) return;

      if (dashResult.status === "fulfilled") {
        setDashboard(dashResult.value);
        setDashboardError(null);
      } else {
        const err = dashResult.reason;
        setDashboardError(
          isApiError(err) ? err.message : "Gagal memuat ringkasan progres MIT.",
        );
      }

      if (riwayatResult.status === "fulfilled") {
        setRiwayat(riwayatResult.value);
        setRiwayatError(null);
      } else {
        const err = riwayatResult.reason;
        setRiwayatError(
          isApiError(err) ? err.message : "Gagal memuat riwayat tanda tangan sah.",
        );
      }

      if (mingguResult.status === "fulfilled") {
        setMingguList(mingguResult.value);
      }

      setLoading(false);
    }

    void loadDashboardData();

    return () => {
      active = false;
    };
  }, [reloadNonce]);

  const cassetteWeeks = useMemo(
    () => buildCassetteWeeks(dashboard, mingguList, riwayat, upcomingTodos),
    [dashboard, mingguList, riwayat, upcomingTodos],
  );

  const totalTtdSah = dashboard?.totalTtdSah ?? 0;
  const targetTotalTtd = useMemo(() => {
    const sum = (dashboard?.komposisi ?? []).reduce(
      (acc, item) => acc + Math.max(0, item.target),
      0,
    );
    return sum > 0 ? sum : 100;
  }, [dashboard]);

  return (
    <FolderPageFrame title="BERANDA">
      {dashboardError && !loading && (
        <div
          role="alert"
          style={{
            background: "var(--alert-soft)",
            borderColor: "var(--alert)",
            color: "var(--alert)",
          }}
          className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border px-4 py-3 text-xs font-medium"
        >
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{dashboardError}</span>
          </span>
          <button
            type="button"
            onClick={handleRetryAll}
            className="vec-btn inline-flex items-center gap-1.5 px-3 py-1.5 font-mono text-[11px] font-bold"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Coba Lagi</span>
          </button>
        </div>
      )}

      {/* Row 1: Vector Gradient Cassette + Meteran (Left) | Jadwal Mendatang (Right) */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1.55fr)_minmax(280px,1fr)] items-stretch">
        <CassetteProgressCard
          weeks={cassetteWeeks}
          nimNrp={user?.nimNrp}
          loading={loading}
        />
        <TodoReminderCard onItemsChange={handleTodoItemsChange} />
      </div>

      {/* Row 2: Komposisi Kelompok (Left) | Total TTD Sah (Right) */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1.55fr)_minmax(280px,1fr)] items-stretch">
        <CompositionTrackerCard
          komposisi={dashboard?.komposisi ?? []}
          loading={loading}
        />
        <TotalTtdCard
          totalTtdSah={totalTtdSah}
          targetTotal={targetTotalTtd}
          loading={loading}
        />
      </div>

      {/* Row 3: Riwayat Tanda Tangan Sah */}
      <RiwayatTtdSection
        items={riwayat}
        loading={loading}
        error={riwayatError}
        onRetry={handleRetryAll}
      />
    </FolderPageFrame>
  );
}
