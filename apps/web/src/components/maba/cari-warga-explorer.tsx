"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Calendar,
  Filter,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { MabaSlotCard } from "@/components/maba/maba-slot-card";
import { MabaSlotDetailModal } from "@/components/maba/maba-slot-detail-modal";
import { FolderPageFrame } from "@/components/ui/folder-page-frame";
import { isApiError } from "@/lib/api-client";
import { mabaJadwalApi } from "@/lib/maba-jadwal-api";
import { getTodayIsoLocal } from "@/lib/maba-jadwal-utils";
import type { MingguMitSummary } from "@/types/maba-dashboard";
import type {
  KelompokOption,
  MabaJadwalSlot,
  MabaJadwalSortBy,
  SortOrder,
} from "@/types/maba-jadwal";

type SortOptionValue = "tanggal:asc" | "sisaKuota:desc" | "kuotaMaks:desc";

export function CariWargaExplorer({
  onSelectSlotForRequest,
  refreshKey = 0,
}: {
  onSelectSlotForRequest?: (slot: MabaJadwalSlot) => void;
  refreshKey?: number;
}) {
  const [kelompokList, setKelompokList] = useState<KelompokOption[]>([]);
  const [mingguList, setMingguList] = useState<MingguMitSummary[]>([]);

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedKelompokId, setSelectedKelompokId] = useState<string>("");
  const [selectedMingguId, setSelectedMingguId] = useState<string>("");
  const [selectedTanggal, setSelectedTanggal] = useState<string>("");
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [sortOption, setSortOption] = useState<SortOptionValue>("tanggal:asc");

  const [slots, setSlots] = useState<MabaJadwalSlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [manualNonce, setManualNonce] = useState(0);

  const [previewSlot, setPreviewSlot] = useState<MabaJadwalSlot | null>(null);

  const todayIso = useMemo(() => getTodayIsoLocal(), []);

  // Debounce search query (~300ms) -> backend ?search=
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Load filter options from backend (/kelompok-warga & /minggu)
  useEffect(() => {
    let active = true;

    async function loadMeta() {
      const [kelompokRes, mingguRes] = await Promise.allSettled([
        mabaJadwalApi.listKelompok(),
        mabaJadwalApi.listMinggu(),
      ]);
      if (!active) return;
      if (kelompokRes.status === "fulfilled") {
        setKelompokList(kelompokRes.value);
      }
      if (mingguRes.status === "fulfilled") {
        setMingguList(mingguRes.value);
      }
    }

    void loadMeta();
    return () => {
      active = false;
    };
  }, []);

  // Fetch filtered schedule slots directly from backend GET /maba/jadwal
  useEffect(() => {
    let active = true;
    const [sortBy, sortOrder] = sortOption.split(":") as [
      MabaJadwalSortBy,
      SortOrder,
    ];

    async function loadSlots() {
      try {
        const data = await mabaJadwalApi.listJadwal({
          kelompokId: selectedKelompokId ? Number(selectedKelompokId) : undefined,
          mingguId: selectedMingguId ? Number(selectedMingguId) : undefined,
          tanggal: selectedTanggal || undefined,
          search: debouncedSearch || undefined,
          onlyAvailable: onlyAvailable || undefined,
          sortBy,
          sortOrder,
        });
        if (!active) return;
        setSlots(data);
        setError(null);
      } catch (err) {
        if (!active) return;
        setError(
          isApiError(err)
            ? err.message
            : "Gagal memuat daftar jadwal ketersediaan warga.",
        );
      } finally {
        if (active) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    }

    void loadSlots();

    return () => {
      active = false;
    };
  }, [
    selectedKelompokId,
    selectedMingguId,
    selectedTanggal,
    debouncedSearch,
    onlyAvailable,
    sortOption,
    manualNonce,
    refreshKey,
  ]);

  const weekNumberMap = useMemo(() => {
    const map = new Map<number, number>();
    for (const m of mingguList) {
      map.set(m.id, m.nomorMinggu);
    }
    return map;
  }, [mingguList]);

  const availableCount = useMemo(
    () => slots.filter((s) => s.mabaStatus === "AVAILABLE").length,
    [slots],
  );

  const hasActiveFilters =
    searchInput.trim().length > 0 ||
    selectedKelompokId !== "" ||
    selectedMingguId !== "" ||
    selectedTanggal !== "" ||
    onlyAvailable ||
    sortOption !== "tanggal:asc";

  function handleSelectKelompok(kelompokIdStr: string) {
    if (kelompokIdStr === selectedKelompokId) return;
    setSelectedKelompokId(kelompokIdStr);
    setLoading(true);
  }

  function handleResetFilters() {
    setSearchInput("");
    setDebouncedSearch("");
    setSelectedKelompokId("");
    setSelectedMingguId("");
    setSelectedTanggal("");
    setOnlyAvailable(false);
    setSortOption("tanggal:asc");
    setLoading(true);
  }

  function handleManualRefresh() {
    setRefreshing(true);
    setManualNonce((n) => n + 1);
  }

  function handleSlotAction(slot: MabaJadwalSlot) {
    if (onSelectSlotForRequest) {
      onSelectSlotForRequest(slot);
      return;
    }
    setPreviewSlot(slot);
  }

  return (
    <>
      <FolderPageFrame title="CARI WARGA">
        {/* Top Controls Card: Header + Backend Filter Bar */}
        <section className="vec-card overflow-hidden">
          <div
            style={{
              background: "var(--card-soft-bg)",
              borderColor: "var(--divider)",
            }}
            className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 sm:px-5"
          >
            <span className="vec-badge font-mono text-[11px] font-bold uppercase tracking-wider">
              <Search className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
              <span>JADWAL KETERSEDIAAN WARGA</span>
            </span>

            <div className="flex shrink-0 items-center gap-2">
              <span className="font-mono text-[11px] font-bold text-[var(--text-secondary)] tabular-nums">
                {loading
                  ? "Memuat..."
                  : `${slots.length} jadwal · ${availableCount} tersedia`}
              </span>
              <button
                type="button"
                disabled={refreshing || loading}
                onClick={handleManualRefresh}
                aria-label="Muat ulang jadwal warga"
                title="Muat ulang"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--border-soft)] bg-[var(--btn-bg)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--btn-hover)] hover:text-[var(--text-primary)] disabled:opacity-50"
              >
                <RefreshCw
                  className={refreshing ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"}
                />
              </button>
            </div>
          </div>

          {/* Filter & Search Toolbar (1-to-1 with GET /maba/jadwal query params) */}
          <div className="space-y-3 p-4 sm:p-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {/* ?search= */}
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => {
                    setSearchInput(e.target.value);
                    setLoading(true);
                  }}
                  placeholder="Cari nama warga..."
                  aria-label="Cari nama warga"
                  className="mit-input h-10 w-full pl-9 pr-8 text-sm"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchInput("");
                      setDebouncedSearch("");
                      setLoading(true);
                    }}
                    aria-label="Hapus pencarian"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {/* ?kelompokId= */}
              <select
                value={selectedKelompokId}
                onChange={(e) => handleSelectKelompok(e.target.value)}
                aria-label="Filter kelompok warga"
                className="mit-input h-10 w-full cursor-pointer px-3 text-sm"
              >
                <option value="">Semua Kelompok</option>
                {kelompokList.map((k) => (
                  <option key={k.id} value={String(k.id)}>
                    {k.namaKelompok}
                  </option>
                ))}
              </select>

              {/* ?mingguId= */}
              <select
                value={selectedMingguId}
                onChange={(e) => {
                  setSelectedMingguId(e.target.value);
                  setLoading(true);
                }}
                aria-label="Filter minggu MIT"
                className="mit-input h-10 w-full cursor-pointer px-3 text-sm"
              >
                <option value="">Semua Minggu</option>
                {mingguList.map((m) => (
                  <option key={m.id} value={String(m.id)}>
                    Minggu {m.nomorMinggu}
                    {m.isActive ? " (Aktif)" : ""}
                  </option>
                ))}
              </select>

              {/* ?tanggal=YYYY-MM-DD */}
              <div className="relative">
                <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  type="date"
                  min={todayIso}
                  value={selectedTanggal}
                  onChange={(e) => {
                    setSelectedTanggal(e.target.value);
                    setLoading(true);
                  }}
                  aria-label="Filter tanggal pertemuan"
                  className="mit-input h-10 w-full cursor-pointer pl-9 pr-3 text-sm"
                />
              </div>
            </div>

            {/* Secondary Row: ?onlyAvailable=, ?sortBy=&sortOrder=, Reset */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[var(--text-secondary)] select-none">
                <input
                  type="checkbox"
                  checked={onlyAvailable}
                  onChange={(e) => {
                    setOnlyAvailable(e.target.checked);
                    setLoading(true);
                  }}
                  className="h-4 w-4 cursor-pointer rounded accent-[var(--sky-deep)]"
                />
                <span>Tampilkan slot tersedia saja</span>
              </label>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
                  <select
                    value={sortOption}
                    onChange={(e) => {
                      setSortOption(e.target.value as SortOptionValue);
                      setLoading(true);
                    }}
                    aria-label="Urutkan jadwal"
                    className="mit-input h-8 cursor-pointer px-2.5 font-mono text-[11px] font-bold"
                  >
                    <option value="tanggal:asc">Tanggal Terdekat</option>
                    <option value="sisaKuota:desc">Sisa Kuota Terbanyak</option>
                    <option value="kuotaMaks:desc">Kuota Terbesar</option>
                  </select>
                </div>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="vec-btn inline-flex items-center gap-1.5 px-3 py-1.5 font-mono text-[11px] font-bold"
                  >
                    <RotateCcw className="h-3 w-3 text-[var(--sky-deep)]" />
                    <span>Reset Filter</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Results Grid / States */}
        {loading ? (
          <div
            role="status"
            aria-label="Memuat jadwal warga"
            className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
          >
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="vec-card h-[260px] animate-pulse space-y-3 p-5"
              >
                <div className="flex justify-between">
                  <div className="h-5 w-20 rounded-full bg-[var(--track-bg)]" />
                  <div className="h-5 w-14 rounded-full bg-[var(--track-bg)]" />
                </div>
                <div className="h-6 w-2/3 rounded bg-[var(--track-bg)]" />
                <div className="h-16 w-full rounded-[12px] bg-[var(--track-bg)]/70" />
                <div className="h-3 w-full rounded-full bg-[var(--track-bg)]" />
                <div className="h-10 w-full rounded-[11px] bg-[var(--track-bg)]" />
              </div>
            ))}
          </div>
        ) : error ? (
          <section className="vec-card flex flex-col items-center justify-center gap-3 p-8 text-center">
            <div
              style={{ background: "var(--alert-soft)", color: "var(--alert)" }}
              className="flex h-11 w-11 items-center justify-center rounded-full"
            >
              <AlertCircle className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Gagal memuat jadwal warga
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">{error}</p>
            </div>
            <button
              type="button"
              onClick={handleManualRefresh}
              className="vec-btn px-4 py-2 font-mono text-xs font-bold"
            >
              Coba Lagi
            </button>
          </section>
        ) : slots.length === 0 ? (
          <section className="vec-card flex flex-col items-center justify-center gap-3.5 p-10 text-center">
            <div
              style={{
                background: "var(--sky-pale)",
                color: "var(--sky-deep)",
                borderColor: "var(--badge-border)",
              }}
              className="flex h-12 w-12 items-center justify-center rounded-2xl border"
            >
              <Filter className="h-5 w-5" />
            </div>
            <div className="max-w-sm space-y-1">
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Tidak ada jadwal warga yang cocok
              </h2>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                {hasActiveFilters
                  ? "Coba longgarkan filter kelompok, minggu, tanggal, atau kata kunci pencarian."
                  : "Belum ada slot ketersediaan terbuka dari warga untuk waktu mendatang."}
              </p>
            </div>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex cursor-pointer items-center gap-2 rounded-[11px] bg-gradient-to-r from-[#4B6982] to-[#73B0D0] px-4 py-2 font-mono text-xs font-bold text-white shadow-sm transition-all hover:brightness-105"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset Filter</span>
              </button>
            )}
          </section>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {slots.map((slot) => (
              <MabaSlotCard
                key={slot.id}
                slot={slot}
                weekNumber={weekNumberMap.get(slot.mingguId)}
                onSelectSlot={handleSlotAction}
              />
            ))}
          </div>
        )}
      </FolderPageFrame>

      <MabaSlotDetailModal
        slot={previewSlot}
        weekNumber={
          previewSlot ? weekNumberMap.get(previewSlot.mingguId) : undefined
        }
        open={previewSlot !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setPreviewSlot(null);
        }}
        onSubmitted={() => {
          setRefreshing(true);
          setManualNonce((n) => n + 1);
        }}
      />
    </>
  );
}
