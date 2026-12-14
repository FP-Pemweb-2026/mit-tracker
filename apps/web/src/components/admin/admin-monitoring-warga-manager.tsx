"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  Filter,
  RefreshCw,
  RotateCcw,
  Search,
  Users,
  XCircle,
} from "lucide-react";
import { AdminExportButtons } from "@/components/admin/admin-export-buttons";
import { CelestialBackdrop } from "@/components/ui/celestial-backdrop";
import { FolderPageFrame } from "@/components/ui/folder-page-frame";
import { adminMonitoringWargaApi } from "@/lib/admin-monitoring-warga-api";
import { isApiError } from "@/lib/api-client";
import type {
  KelompokFilterOption,
  MonitoringMingguInfo,
  MonitoringWargaResponse,
  WargaStatusMinggu,
} from "@/types/admin-monitoring-warga";

const EMPTY_SUMMARY = {
  totalWarga: 0,
  sudahBuka: 0,
  tidakAvail: 0,
  belumBuka: 0,
  totalSelesai: 0,
  warnMaxMabaPerWargaMinggu: 12,
};

function padTwoDigits(value: number): string {
  const safe = Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : 0;
  return String(safe).padStart(2, "0");
}

function formatDateId(dateStr: string): string {
  const parts = dateStr.split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return dateStr;
  }
  const [year, month, day] = parts;
  const date = new Date(year, month - 1, day);
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function formatMingguRange(minggu: MonitoringMingguInfo | null): string {
  if (!minggu) return "Periode minggu belum dipilih";
  return `${formatDateId(minggu.tanggalMulai)} – ${formatDateId(minggu.tanggalSelesai)}`;
}

function getStatusBadgeMeta(status: WargaStatusMinggu): {
  label: string;
  bg: string;
  color: string;
  dot: string;
} {
  switch (status) {
    case "OPEN":
      return {
        label: "Avail",
        bg: "var(--done-soft)",
        color: "var(--done)",
        dot: "var(--done)",
      };
    case "NOT_AVAILABLE":
      return {
        label: "Tidak Avail",
        bg: "var(--pending-soft)",
        color: "var(--pending)",
        dot: "var(--pending)",
      };
    case "NOT_OPENED":
      return {
        label: "Belum Set",
        bg: "var(--alert-soft)",
        color: "var(--alert)",
        dot: "var(--alert)",
      };
  }
}

export function AdminMonitoringWargaManager() {
  const [mingguOptions, setMingguOptions] = useState<MonitoringMingguInfo[]>(
    [],
  );
  const [kelompokOptions, setKelompokOptions] = useState<
    KelompokFilterOption[]
  >([]);
  const [bootstrapDone, setBootstrapDone] = useState(false);

  // Filter states
  const [activeMingguId, setActiveMingguId] = useState<number | undefined>(
    undefined,
  );
  const [selectedMingguId, setSelectedMingguId] = useState<number | undefined>(
    undefined,
  );
  const [selectedKelompokId, setSelectedKelompokId] = useState<
    number | undefined
  >(undefined);
  const [selectedAngkatan, setSelectedAngkatan] = useState<string>("");
  const [selectedStatus, setSelectedStatus] = useState<WargaStatusMinggu | "">(
    "",
  );
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [reloadNonce, setReloadNonce] = useState(0);

  // Data states
  const [monitoringData, setMonitoringData] =
    useState<MonitoringWargaResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [loadedQueryKey, setLoadedQueryKey] = useState<string | null>(null);

  // Debounce search input
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);
    return () => {
      window.clearTimeout(timer);
    };
  }, [searchInput]);

  // Bootstrap dropdown options & auto-select active week
  useEffect(() => {
    let active = true;

    Promise.allSettled([
      adminMonitoringWargaApi.listMinggu(),
      adminMonitoringWargaApi.listKelompok(),
    ]).then(([mingguRes, kelompokRes]) => {
      if (!active) return;

      if (mingguRes.status === "fulfilled") {
        const list = mingguRes.value;
        setMingguOptions(list);
        const activeWeek = list.find((m) => m.isActive) ?? list[0];
        if (activeWeek) {
          setActiveMingguId(activeWeek.id);
          setSelectedMingguId(activeWeek.id);
        }
      }

      if (kelompokRes.status === "fulfilled") {
        setKelompokOptions(kelompokRes.value);
      }

      setBootstrapDone(true);
    });

    return () => {
      active = false;
    };
  }, []);

  const currentQueryKey = useMemo(
    () =>
      JSON.stringify({
        mingguId: selectedMingguId ?? null,
        kelompokId: selectedKelompokId ?? null,
        angkatan: selectedAngkatan || null,
        status: selectedStatus || null,
        search: debouncedSearch || null,
        reloadNonce,
      }),
    [
      selectedMingguId,
      selectedKelompokId,
      selectedAngkatan,
      selectedStatus,
      debouncedSearch,
      reloadNonce,
    ],
  );

  // Fetch monitoring data whenever filters change (after bootstrap)
  useEffect(() => {
    if (!bootstrapDone) return;
    let active = true;

    adminMonitoringWargaApi
      .getMonitoring({
        mingguId: selectedMingguId,
        kelompokId: selectedKelompokId,
        angkatan: selectedAngkatan ? Number(selectedAngkatan) : undefined,
        status: selectedStatus || undefined,
        search: debouncedSearch || undefined,
      })
      .then((response) => {
        if (!active) return;
        setMonitoringData(response);
        setErrorMessage(null);
      })
      .catch((error) => {
        if (!active) return;
        const msg = isApiError(error)
          ? error.message
          : "Gagal memuat data monitoring keaktifan warga.";
        setErrorMessage(msg);
      })
      .finally(() => {
        if (!active) return;
        setLoadedQueryKey(currentQueryKey);
      });

    return () => {
      active = false;
    };
  }, [
    bootstrapDone,
    selectedMingguId,
    selectedKelompokId,
    selectedAngkatan,
    selectedStatus,
    debouncedSearch,
    currentQueryKey,
  ]);

  const isLoadingInitial = !bootstrapDone || loadedQueryKey === null;
  const isFetching = !bootstrapDone || loadedQueryKey !== currentQueryKey;

  const summary = monitoringData?.summary ?? EMPTY_SUMMARY;
  const items = monitoringData?.items ?? [];
  const displayedMinggu =
    mingguOptions.find((m) => m.id === selectedMingguId) ??
    monitoringData?.minggu ??
    null;

  const hasNonDefaultFilter =
    selectedKelompokId !== undefined ||
    selectedAngkatan !== "" ||
    selectedStatus !== "" ||
    searchInput.trim().length > 0 ||
    (activeMingguId !== undefined && selectedMingguId !== activeMingguId);

  function handleResetFilters() {
    setSelectedKelompokId(undefined);
    setSelectedAngkatan("");
    setSelectedStatus("");
    setSearchInput("");
    setDebouncedSearch("");
    if (activeMingguId !== undefined) {
      setSelectedMingguId(activeMingguId);
    }
  }

  function handleReload() {
    setReloadNonce((prev) => prev + 1);
  }

  return (
    <FolderPageFrame title="MONITORING WARGA">
      <div className="space-y-4">
        {/* Header Card */}
        <section className="vec-card relative overflow-hidden p-5 sm:p-6">
          <CelestialBackdrop compact />
          <div className="relative z-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="vec-badge font-mono text-[11px] font-bold uppercase tracking-wider">
                  <Activity className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
                  <span>ADMIN · MONITORING KEAKTIFAN WARGA</span>
                </span>
                {displayedMinggu && (
                  <span
                    style={{
                      background: displayedMinggu.isActive
                        ? "var(--done-soft)"
                        : "var(--pill-bg)",
                      color: displayedMinggu.isActive
                        ? "var(--done)"
                        : "var(--pill-text)",
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[11px] font-bold"
                  >
                    <Calendar className="h-3 w-3" />
                    <span>
                      Minggu {padTwoDigits(displayedMinggu.nomorMinggu)}
                      {displayedMinggu.isActive ? " · Aktif" : ""}
                    </span>
                  </span>
                )}
              </div>

              <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)] sm:text-2xl">
                Monitoring Keaktifan Warga
              </h1>
              <p className="max-w-2xl text-sm text-[var(--text-secondary)]">
                Pantau warga yang sudah set status Avail, Tidak Avail, atau
                belum set ketersediaan pada{" "}
                <span className="font-semibold text-[var(--text-primary)]">
                  {formatMingguRange(displayedMinggu)}
                </span>
                .
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2 self-start sm:self-center">
              <AdminExportButtons
                target="warga"
                filters={{
                  mingguId: selectedMingguId,
                  kelompokId: selectedKelompokId,
                  angkatan: selectedAngkatan
                    ? Number(selectedAngkatan)
                    : undefined,
                  status: selectedStatus || undefined,
                  search: debouncedSearch || undefined,
                }}
                mingguNomor={displayedMinggu?.nomorMinggu}
                disabled={isFetching}
              />
              <button
                type="button"
                disabled={isFetching}
                onClick={handleReload}
                className="vec-btn inline-flex items-center gap-1.5 px-3.5 py-2 font-mono text-xs font-bold disabled:cursor-not-allowed disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`}
                />
                <span>{isFetching ? "Memuat..." : "Muat Ulang"}</span>
              </button>
            </div>
          </div>
        </section>

        {/* 4 KPI Summary Cards (always rendered safely even when items is empty) */}
        <section
          aria-label="Ringkasan keaktifan warga"
          className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div className="vec-card p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Total Warga
              </p>
              <Users className="h-4 w-4 text-[var(--text-muted)]" />
            </div>
            <p className="mt-1.5 text-3xl font-bold text-[var(--text-primary)] tabular-nums">
              {isLoadingInitial ? "—" : padTwoDigits(summary.totalWarga)}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Seluruh warga terdaftar pada filter kelompok
            </p>
          </div>

          <div className="vec-card p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Sudah Buka Minggu Ini
              </p>
              <CheckCircle2
                className="h-4 w-4"
                style={{ color: "var(--done)" }}
              />
            </div>
            <p
              style={{ color: "var(--done)" }}
              className="mt-1.5 text-3xl font-bold tabular-nums"
            >
              {isLoadingInitial ? "—" : padTwoDigits(summary.sudahBuka)}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Warga berstatus Avail pada minggu ini
            </p>
          </div>

          <div className="vec-card p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Belum Set / Tidak Avail
              </p>
              <XCircle className="h-4 w-4" style={{ color: "var(--alert)" }} />
            </div>
            <p
              style={{ color: "var(--alert)" }}
              className="mt-1.5 text-3xl font-bold tabular-nums"
            >
              {isLoadingInitial
                ? "—"
                : padTwoDigits(summary.belumBuka + summary.tidakAvail)}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Belum set: {isLoadingInitial ? "—" : summary.belumBuka} · Tidak
              avail: {isLoadingInitial ? "—" : summary.tidakAvail}
            </p>
          </div>

          <div className="vec-card p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Total Pertemuan Selesai
              </p>
              <Clock className="h-4 w-4 text-[var(--sky-deep)]" />
            </div>
            <p className="mt-1.5 text-3xl font-bold text-[var(--sky-deep)] tabular-nums">
              {isLoadingInitial ? "—" : padTwoDigits(summary.totalSelesai)}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Total TTD sah terselesaikan di minggu ini
            </p>
          </div>
        </section>

        {/* Filter Bar + Table Container */}
        <section
          aria-label="Filter dan daftar monitoring warga"
          className="vec-card overflow-hidden"
        >
          {/* Filter Controls */}
          <div
            style={{
              background: "var(--card-soft-bg)",
              borderColor: "var(--divider)",
            }}
            className="space-y-3 border-b px-4 py-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="vec-badge font-mono text-[11px] font-bold uppercase tracking-wider">
                <Filter className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
                <span>FILTER MONITORING WARGA</span>
              </span>

              {hasNonDefaultFilter && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="vec-btn inline-flex items-center gap-1.5 px-3 py-1.5 font-mono text-[11px] font-bold"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset Filter</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
              {/* Filter Minggu MIT */}
              <label className="space-y-1">
                <span className="block font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  Minggu MIT
                </span>
                <select
                  aria-label="Filter Minggu MIT"
                  value={selectedMingguId ?? ""}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSelectedMingguId(val ? Number(val) : undefined);
                  }}
                  className="mit-input h-9 w-full px-3 text-xs"
                >
                  {mingguOptions.length === 0 ? (
                    <option value="">Minggu Aktif</option>
                  ) : (
                    mingguOptions.map((m) => (
                      <option key={m.id} value={m.id}>
                        Minggu {padTwoDigits(m.nomorMinggu)}
                        {m.isActive ? " (Aktif)" : ""}
                      </option>
                    ))
                  )}
                </select>
              </label>

              {/* Filter Kelompok Warga */}
              <label className="space-y-1">
                <span className="block font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  Kelompok Warga
                </span>
                <select
                  aria-label="Filter Kelompok Warga"
                  value={selectedKelompokId ?? ""}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSelectedKelompokId(val ? Number(val) : undefined);
                  }}
                  className="mit-input h-9 w-full px-3 text-xs"
                >
                  <option value="">Semua Kelompok</option>
                  {kelompokOptions.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.namaKelompok}
                    </option>
                  ))}
                </select>
              </label>

              {/* Filter Angkatan */}
              <label className="space-y-1">
                <span className="block font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  Angkatan
                </span>
                <input
                  type="number"
                  min={2000}
                  max={2100}
                  aria-label="Filter Angkatan"
                  value={selectedAngkatan}
                  onChange={(e) => setSelectedAngkatan(e.target.value)}
                  placeholder="Semua (mis. 2023)"
                  className="mit-input h-9 w-full px-3 text-xs"
                />
              </label>

              {/* Filter Status Ketersediaan */}
              <label className="space-y-1">
                <span className="block font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  Status Ketersediaan
                </span>
                <select
                  aria-label="Filter Status Ketersediaan"
                  value={selectedStatus}
                  onChange={(e) =>
                    setSelectedStatus(
                      e.target.value as WargaStatusMinggu | "",
                    )
                  }
                  className="mit-input h-9 w-full px-3 text-xs"
                >
                  <option value="">Semua Status</option>
                  <option value="OPEN">Avail</option>
                  <option value="NOT_AVAILABLE">Tidak Avail</option>
                  <option value="NOT_OPENED">Belum Set</option>
                </select>
              </label>

              {/* Pencarian Nama / NIM-NRP */}
              <label className="space-y-1">
                <span className="block font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  Cari Warga
                </span>
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input
                    type="search"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Cari nama atau NIM/NRP..."
                    className="mit-input h-9 w-full pr-3 pl-8 text-xs"
                  />
                </div>
              </label>
            </div>
          </div>

          {/* Table Content / States */}
          {isLoadingInitial ? (
            <div className="space-y-3 p-5">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  style={{ background: "var(--pill-bg)" }}
                  className="h-12 w-full animate-pulse rounded-[10px]"
                />
              ))}
            </div>
          ) : errorMessage ? (
            <div className="p-6">
              <div className="flex items-start gap-3">
                <div
                  style={{
                    background: "var(--alert-soft)",
                    color: "var(--alert)",
                  }}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px]"
                >
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div className="space-y-2">
                  <h2 className="text-base font-bold text-[var(--text-primary)]">
                    Gagal memuat data monitoring warga
                  </h2>
                  <p className="text-sm text-[var(--text-secondary)]">
                    {errorMessage}
                  </p>
                  <button
                    type="button"
                    onClick={handleReload}
                    className="vec-btn inline-flex items-center gap-1.5 px-3.5 py-2 font-mono text-xs font-bold"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Coba Lagi</span>
                  </button>
                </div>
              </div>
            </div>
          ) : items.length === 0 ? (
            <div className="p-8 text-center">
              <div
                style={{
                  background: "var(--card-soft-bg)",
                  borderColor: "var(--border-strong)",
                }}
                className="mx-auto flex max-w-md flex-col items-center gap-3 rounded-[14px] border border-dashed px-6 py-8"
              >
                <span className="vec-badge font-mono text-[11px] font-bold uppercase tracking-wider">
                  {hasNonDefaultFilter
                    ? "DATA TIDAK DITEMUKAN"
                    : "BELUM ADA DATA WARGA"}
                </span>
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  {hasNonDefaultFilter
                    ? "Tidak ada warga yang cocok dengan kombinasi filter saat ini."
                    : "Belum ada data warga yang tercatat pada minggu ini."}
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  {hasNonDefaultFilter
                    ? "Coba ubah filter kelompok, status ketersediaan, kata kunci pencarian, atau reset filter."
                    : "Tambahkan akun warga terlebih dahulu agar keaktifannya dapat dipantau."}
                </p>
                {hasNonDefaultFilter && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="vec-btn mt-1 inline-flex items-center gap-1.5 px-4 py-2 font-mono text-xs font-bold"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Reset Filter</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div
              className={`overflow-x-auto transition-opacity ${
                isFetching ? "opacity-60" : "opacity-100"
              }`}
            >
              <table className="w-full min-w-[760px] border-collapse text-left">
                <thead>
                  <tr
                    style={{
                      background: "var(--pill-bg)",
                      borderColor: "var(--divider)",
                    }}
                    className="border-b font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
                  >
                    <th className="px-4 py-3">Warga</th>
                    <th className="px-4 py-3">Angkatan</th>
                    <th className="px-4 py-3">Kelompok</th>
                    <th className="px-4 py-3">Status Ketersediaan</th>
                    <th className="px-4 py-3 text-right">Request Masuk</th>
                    <th className="px-4 py-3 text-right">ACC</th>
                    <th className="px-4 py-3 text-right">Selesai</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => {
                    const statusMeta = getStatusBadgeMeta(item.statusMinggu);
                    return (
                      <tr
                        key={item.wargaId}
                        style={{ borderColor: "var(--divider)" }}
                        className="border-b transition-colors last:border-b-0 hover:bg-[var(--sky-pale)]/40"
                      >
                        <td className="px-4 py-3.5">
                          <div className="font-semibold text-[var(--text-primary)]">
                            {item.nama}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
                            <span>{item.nimNrp}</span>
                            {item.noKontak && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{item.noKontak}</span>
                              </>
                            )}
                          </div>
                        </td>

                        <td className="px-4 py-3.5 text-sm">
                          {item.angkatan ? (
                            <span
                              style={{
                                background: "var(--pill-bg)",
                                color: "var(--pill-text)",
                              }}
                              className="inline-flex items-center rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold tabular-nums"
                            >
                              {item.angkatan}
                            </span>
                          ) : (
                            <span className="font-mono text-xs text-[var(--text-muted)]">
                              —
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-3.5 text-sm">
                          {item.kelompok ? (
                            <span className="font-medium text-[var(--text-primary)]">
                              {item.kelompok.namaKelompok}
                            </span>
                          ) : (
                            <span
                              style={{
                                background: "var(--pill-bg)",
                                color: "var(--text-muted)",
                              }}
                              className="inline-flex items-center rounded-md px-2 py-0.5 font-mono text-[11px] font-medium"
                            >
                              Belum Diatur
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-3.5">
                          <span
                            style={{
                              background: statusMeta.bg,
                              color: statusMeta.color,
                            }}
                            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[11px] font-bold"
                          >
                            <span
                              style={{ background: statusMeta.dot }}
                              className="h-2 w-2 rounded-full"
                              aria-hidden="true"
                            />
                            <span>{statusMeta.label}</span>
                          </span>
                        </td>

                        <td className="px-4 py-3.5 text-right font-mono text-sm font-bold text-[var(--text-primary)] tabular-nums">
                          {item.requestMasuk}
                        </td>

                        <td className="px-4 py-3.5 text-right font-mono text-sm font-bold text-[var(--sky-deep)] tabular-nums">
                          {item.totalAcc}
                        </td>

                        <td
                          style={{ color: "var(--done)" }}
                          className="px-4 py-3.5 text-right font-mono text-sm font-bold tabular-nums"
                        >
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {item.exceedsWeeklyWarning && (
                              <span
                                title={`Melebihi batas saran ${item.warnMaxMabaPerWargaMinggu} Maba/minggu`}
                                style={{
                                  background: "var(--pending-soft)",
                                  color: "var(--pending)",
                                }}
                                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-bold"
                              >
                                <AlertTriangle className="h-3 w-3" />
                                <span>&gt;{item.warnMaxMabaPerWargaMinggu}</span>
                              </span>
                            )}
                            <span>{item.totalSelesai}</span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Footer info */}
          {!isLoadingInitial && !errorMessage && items.length > 0 && (
            <div
              style={{
                background: "var(--card-soft-bg)",
                borderColor: "var(--divider)",
              }}
              className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2.5 font-mono text-[11px] text-[var(--text-secondary)]"
            >
              <span>
                Menampilkan{" "}
                <strong className="text-[var(--text-primary)] tabular-nums">
                  {items.length}
                </strong>{" "}
                warga
              </span>
              {displayedMinggu && (
                <span>
                  Target minimal minggu ini:{" "}
                  <strong className="text-[var(--text-primary)] tabular-nums">
                    {displayedMinggu.targetMinWarga} warga
                  </strong>
                </span>
              )}
            </div>
          )}
        </section>
      </div>
    </FolderPageFrame>
  );
}
