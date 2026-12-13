"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  Calendar,
  CheckCircle2,
  Download,
  Eye,
  Layers,
  RefreshCw,
  RotateCcw,
  Search,
  Users,
  X,
} from "lucide-react";
import { MabaReportingDetailModal } from "@/components/admin/maba-reporting-detail-modal";
import { CelestialBackdrop } from "@/components/ui/celestial-backdrop";
import { FolderPageFrame } from "@/components/ui/folder-page-frame";
import { adminReportingApi } from "@/lib/admin-reporting-api";
import { isApiError } from "@/lib/api-client";
import { computeSafePercent, padTwo } from "@/lib/maba-dashboard-utils";
import type {
  ReportingMabaFilterParams,
  ReportingMabaResponse,
  ReportingMingguBrief,
} from "@/types/admin-reporting";

type BoolFilterValue = "" | "true" | "false";

function formatShortDateId(iso: string): string {
  const parts = iso.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return iso;
  const date = new Date(parts[0]!, parts[1]! - 1, parts[2]!);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function AdminReportingMabaManager({
  renderExportActions,
}: {
  renderExportActions?: (activeFilters: ReportingMabaFilterParams) => ReactNode;
}) {
  const [mingguList, setMingguList] = useState<ReportingMingguBrief[]>([]);
  const [selectedMingguId, setSelectedMingguId] = useState<string>("");
  const [memenuhiMingguFilter, setMemenuhiMingguFilter] =
    useState<BoolFilterValue>("");
  const [memenuhiThresholdFilter, setMemenuhiThresholdFilter] =
    useState<BoolFilterValue>("");
  const [exportingFormat, setExportingFormat] = useState<"csv" | "xlsx" | null>(
    null,
  );
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [report, setReport] = useState<ReportingMabaResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const [selectedMabaId, setSelectedMabaId] = useState<number | null>(null);

  // Debounce search (~300ms) -> backend ?search=
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Load Minggu options
  useEffect(() => {
    let active = true;
    async function loadMinggu() {
      try {
        const list = await adminReportingApi.listMinggu();
        if (!active) return;
        setMingguList(list);
      } catch {
        // Non-blocking: backend falls back to active minggu automatically
      }
    }
    void loadMinggu();
    return () => {
      active = false;
    };
  }, []);

  const activeFilters = useMemo<ReportingMabaFilterParams>(() => {
    return {
      mingguId: selectedMingguId ? Number(selectedMingguId) : undefined,
      memenuhiMinggu:
        memenuhiMingguFilter === ""
          ? undefined
          : memenuhiMingguFilter === "true",
      memenuhiThreshold:
        memenuhiThresholdFilter === ""
          ? undefined
          : memenuhiThresholdFilter === "true",
      search: debouncedSearch || undefined,
    };
  }, [
    selectedMingguId,
    memenuhiMingguFilter,
    memenuhiThresholdFilter,
    debouncedSearch,
  ]);

  // Fetch reporting Maba table + KPI summary from backend
  useEffect(() => {
    let active = true;

    async function loadReport() {
      try {
        const data = await adminReportingApi.listMaba(activeFilters);
        if (!active) return;
        setReport(data);
        setError(null);
      } catch (err) {
        if (!active) return;
        setError(
          isApiError(err)
            ? err.message
            : "Gagal memuat data reporting progres Maba.",
        );
      } finally {
        if (active) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    }

    void loadReport();

    return () => {
      active = false;
    };
  }, [activeFilters, reloadNonce]);

  const summary = report?.summary ?? {
    totalMaba: 0,
    memenuhiMingguIni: 0,
    belumMemenuhi: 0,
    thresholdLengkap: 0,
    totalTargetThreshold: 0,
  };
  const items = report?.items ?? [];
  const activeMinggu = report?.minggu ?? null;

  const hasActiveFilters =
    selectedMingguId !== "" ||
    memenuhiMingguFilter !== "" ||
    memenuhiThresholdFilter !== "" ||
    searchInput.trim().length > 0;

  function handleResetFilters() {
    setSelectedMingguId("");
    setMemenuhiMingguFilter("");
    setMemenuhiThresholdFilter("");
    setSearchInput("");
    setDebouncedSearch("");
    setLoading(true);
  }

  async function handleExport(format: "csv" | "xlsx") {
    setExportingFormat(format);
    try {
      await adminReportingApi.exportMaba(activeFilters, format);
    } catch (err) {
      setError(
        isApiError(err) ? err.message : "Gagal mengekspor data reporting Maba.",
      );
    } finally {
      setExportingFormat(null);
    }
  }

  function handleRefresh() {
    setRefreshing(true);
    setReloadNonce((n) => n + 1);
  }

  return (
    <>
      <FolderPageFrame title="REPORTING MABA">
        {/* Header Card (consistent with all Admin pages) */}
        <section className="vec-card relative overflow-hidden p-5 sm:p-6">
          <CelestialBackdrop compact />
          <div className="relative z-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="vec-badge font-mono text-[11px] font-bold uppercase tracking-wider">
                  <BarChart3 className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
                  <span>ADMIN · REPORTING PROGRES MABA</span>
                </span>
                {activeMinggu && (
                  <span
                    style={{
                      background: activeMinggu.isActive
                        ? "var(--done-soft)"
                        : "var(--pill-bg)",
                      color: activeMinggu.isActive
                        ? "var(--done)"
                        : "var(--pill-text)",
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[11px] font-bold"
                  >
                    <Calendar className="h-3 w-3" />
                    <span>
                      Minggu {padTwo(activeMinggu.nomorMinggu)}
                      {activeMinggu.isActive ? " · Aktif" : ""}
                    </span>
                  </span>
                )}
              </div>

              <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)] sm:text-2xl">
                Reporting Progres MIT Maba
              </h1>
              <p className="max-w-2xl text-sm text-[var(--text-secondary)]">
                Pantau pemenuhan target mingguan, threshold angkatan, dan riwayat
                TTD sah Maba
                {activeMinggu ? (
                  <>
                    {" "}
                    pada{" "}
                    <span className="font-semibold text-[var(--text-primary)]">
                      {formatShortDateId(activeMinggu.tanggalMulai)} –{" "}
                      {formatShortDateId(activeMinggu.tanggalSelesai)}
                    </span>
                    .
                  </>
                ) : (
                  "."
                )}
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {renderExportActions ? (
                renderExportActions(activeFilters)
              ) : (
                <>
                  <button
                    type="button"
                    disabled={exportingFormat !== null || loading}
                    onClick={() => handleExport("csv")}
                    className="vec-btn inline-flex items-center gap-1.5 px-3 py-2 font-mono text-xs font-bold disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
                    <span>{exportingFormat === "csv" ? "Export..." : "CSV"}</span>
                  </button>
                  <button
                    type="button"
                    disabled={exportingFormat !== null || loading}
                    onClick={() => handleExport("xlsx")}
                    className="vec-btn inline-flex items-center gap-1.5 px-3 py-2 font-mono text-xs font-bold disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
                    <span>{exportingFormat === "xlsx" ? "Export..." : "XLSX"}</span>
                  </button>
                </>
              )}
              <button
                type="button"
                disabled={refreshing || loading}
                onClick={handleRefresh}
                className="vec-btn inline-flex items-center gap-2 px-3.5 py-2 font-mono text-xs font-bold disabled:opacity-50"
              >
                <RefreshCw
                  className={
                    refreshing ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"
                  }
                />
                <span>Muat Ulang</span>
              </button>
            </div>
          </div>
        </section>

        {/* 4 KPI Summary Cards */}
        <section
          aria-label="Ringkasan progres Maba"
          className="grid grid-cols-2 gap-3.5 lg:grid-cols-4"
        >
          <div className="vec-card p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Total Maba
              </span>
              <Users className="h-4 w-4 text-[var(--sky-deep)]" />
            </div>
            <p className="mt-2 text-3xl font-bold text-[var(--text-primary)] tabular-nums">
              {loading ? "—" : padTwo(summary.totalMaba)}
            </p>
            <p className="mt-1 font-mono text-[10.5px] text-[var(--text-secondary)]">
              Peserta terdaftar
            </p>
          </div>

          <div className="vec-card p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Memenuhi Target
              </span>
              <CheckCircle2 className="h-4 w-4 text-[var(--done)]" />
            </div>
            <p
              style={{ color: "var(--done)" }}
              className="mt-2 text-3xl font-bold tabular-nums"
            >
              {loading ? "—" : padTwo(summary.memenuhiMingguIni)}
            </p>
            <p className="mt-1 font-mono text-[10.5px] text-[var(--text-secondary)]">
              {activeMinggu
                ? `Minggu ${activeMinggu.nomorMinggu} (≥${activeMinggu.targetMinWarga} warga)`
                : "Target mingguan"}
            </p>
          </div>

          <div className="vec-card p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Belum Memenuhi
              </span>
              <AlertTriangle className="h-4 w-4 text-[var(--alert)]" />
            </div>
            <p
              style={{ color: "var(--alert)" }}
              className="mt-2 text-3xl font-bold tabular-nums"
            >
              {loading ? "—" : padTwo(summary.belumMemenuhi)}
            </p>
            <p className="mt-1 font-mono text-[10.5px] text-[var(--text-secondary)]">
              Perlu tindak lanjut
            </p>
          </div>

          <div className="vec-card p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Threshold Lengkap
              </span>
              <Layers className="h-4 w-4 text-[var(--sky-deep)]" />
            </div>
            <p
              style={{ color: "var(--sky-deep)" }}
              className="mt-2 text-3xl font-bold tabular-nums"
            >
              {loading ? "—" : padTwo(summary.thresholdLengkap)}
            </p>
            <p className="mt-1 font-mono text-[10.5px] text-[var(--text-secondary)]">
              Semua angkatan terpenuhi ({summary.totalTargetThreshold} TTD)
            </p>
          </div>
        </section>

        {/* Filter & Search Toolbar */}
        <section className="vec-card overflow-hidden">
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
                  placeholder="Cari nama atau NIM/NRP..."
                  aria-label="Cari nama atau NIM/NRP Maba"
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

              {/* ?mingguId= */}
              <select
                value={selectedMingguId}
                onChange={(e) => {
                  setSelectedMingguId(e.target.value);
                  setLoading(true);
                }}
                aria-label="Filter periode minggu"
                className="mit-input h-10 w-full cursor-pointer px-3 text-sm"
              >
                <option value="">Minggu Aktif (Default)</option>
                {mingguList.map((m) => (
                  <option key={m.id} value={String(m.id)}>
                    Minggu {m.nomorMinggu}
                    {m.isActive ? " (Aktif)" : ""}
                  </option>
                ))}
              </select>

              {/* ?memenuhiMinggu= */}
              <select
                value={memenuhiMingguFilter}
                onChange={(e) => {
                  setMemenuhiMingguFilter(e.target.value as BoolFilterValue);
                  setLoading(true);
                }}
                aria-label="Filter status target mingguan"
                className="mit-input h-10 w-full cursor-pointer px-3 text-sm"
              >
                <option value="">Semua Status Mingguan</option>
                <option value="true">Memenuhi Target Mingguan</option>
                <option value="false">Belum Memenuhi Target</option>
              </select>

              {/* ?memenuhiThreshold= */}
              <select
                value={memenuhiThresholdFilter}
                onChange={(e) => {
                  setMemenuhiThresholdFilter(e.target.value as BoolFilterValue);
                  setLoading(true);
                }}
                aria-label="Filter status threshold angkatan"
                className="mit-input h-10 w-full cursor-pointer px-3 text-sm"
              >
                <option value="">Semua Status Threshold</option>
                <option value="true">Threshold Lengkap</option>
                <option value="false">Threshold Belum Lengkap</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-bold text-[var(--text-secondary)] tabular-nums">
                {loading
                  ? "Memuat data Maba..."
                  : `Menampilkan ${items.length} dari ${summary.totalMaba} Maba`}
              </span>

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
        </section>

        {/* Data Table / Responsive Cards */}
        <section className="vec-card overflow-hidden">
          {loading ? (
            <div className="space-y-2.5 p-4 sm:p-5" role="status" aria-label="Memuat tabel reporting">
              {[0, 1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  style={{ background: "var(--card-soft-bg)" }}
                  className="h-14 animate-pulse rounded-[10px]"
                />
              ))}
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center gap-3 p-8 text-center">
              <div
                style={{ background: "var(--alert-soft)", color: "var(--alert)" }}
                className="flex h-11 w-11 items-center justify-center rounded-full"
              >
                <AlertCircle className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  Gagal memuat reporting Maba
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">{error}</p>
              </div>
              <button
                type="button"
                onClick={handleRefresh}
                className="vec-btn px-4 py-2 font-mono text-xs font-bold"
              >
                Coba Lagi
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3.5 p-10 text-center">
              <div
                style={{
                  background: "var(--sky-pale)",
                  color: "var(--sky-deep)",
                  borderColor: "var(--badge-border)",
                }}
                className="flex h-12 w-12 items-center justify-center rounded-2xl border"
              >
                <Users className="h-5 w-5" />
              </div>
              <div className="max-w-sm space-y-1">
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  Tidak ada data Maba yang cocok
                </h2>
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  {hasActiveFilters
                    ? "Coba ubah filter status mingguan, threshold angkatan, periode minggu, atau kata kunci pencarian."
                    : "Belum ada akun mahasiswa baru yang terdaftar di sistem."}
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
            </div>
          ) : (
            <>
              {/* Desktop Straight 0deg Table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr
                      style={{
                        background: "var(--card-soft-bg)",
                        borderColor: "var(--divider)",
                      }}
                      className="border-b font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
                    >
                      <th className="px-5 py-3.5">Mahasiswa Baru</th>
                      <th className="px-4 py-3.5">
                        Progres {activeMinggu ? `Minggu ${activeMinggu.nomorMinggu}` : "Mingguan"}
                      </th>
                      <th className="px-4 py-3.5">Status Mingguan</th>
                      <th className="px-4 py-3.5 text-center">Total TTD Sah</th>
                      <th className="px-4 py-3.5">Threshold Angkatan</th>
                      <th className="px-5 py-3.5 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--divider)]">
                    {items.map((row) => {
                      const pct = computeSafePercent(
                        row.mingguTercapai,
                        row.mingguTarget,
                      );
                      return (
                        <tr
                          key={row.mabaId}
                          onClick={() => setSelectedMabaId(row.mabaId)}
                          className="cursor-pointer transition-colors hover:bg-[var(--todo-nearest-bg)]"
                        >
                          <td className="px-5 py-3.5">
                            <p className="font-bold text-[var(--text-primary)]">
                              {row.nama}
                            </p>
                            <p className="font-mono text-xs text-[var(--text-secondary)] tabular-nums">
                              {row.nimNrp} · {row.email}
                            </p>
                          </td>

                          <td className="px-4 py-3.5">
                            <div className="w-36 space-y-1.5">
                              <div className="flex items-baseline justify-between font-mono text-xs font-bold tabular-nums">
                                <span className="text-[var(--text-primary)]">
                                  {row.mingguTercapai}/{row.mingguTarget}
                                </span>
                                <span className="text-[11px] text-[var(--text-secondary)]">
                                  {pct}%
                                </span>
                              </div>
                              <div
                                style={{ background: "var(--track-bg)" }}
                                className="h-2 w-full overflow-hidden rounded-full"
                              >
                                <div
                                  className="h-full rounded-full"
                                  style={{
                                    width: `${pct}%`,
                                    background: row.memenuhiMinggu
                                      ? "var(--done)"
                                      : "linear-gradient(90deg, #5295BB, #8FCCEC)",
                                  }}
                                />
                              </div>
                            </div>
                          </td>

                          <td className="px-4 py-3.5">
                            <span
                              style={
                                row.memenuhiMinggu
                                  ? {
                                      background: "var(--done-soft)",
                                      color: "var(--done)",
                                    }
                                  : {
                                      background: "var(--alert-soft)",
                                      color: "var(--alert)",
                                    }
                              }
                              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-mono text-[10.5px] font-bold uppercase whitespace-nowrap"
                            >
                              {row.memenuhiMinggu ? "Memenuhi ✓" : "Belum Memenuhi"}
                            </span>
                          </td>

                          <td className="px-4 py-3.5 text-center font-mono text-base font-bold text-[var(--text-primary)] tabular-nums">
                            {row.totalTtdSah}
                            {row.totalTargetThreshold > 0 && (
                              <span className="text-xs font-semibold text-[var(--text-muted)]">
                                /{row.totalTargetThreshold}
                              </span>
                            )}
                          </td>

                          <td className="px-4 py-3.5">
                            <div className="space-y-1.5">
                              <span
                                style={
                                  row.memenuhiThreshold
                                    ? {
                                        background: "var(--done-soft)",
                                        color: "var(--done)",
                                      }
                                    : {
                                        background: "var(--pending-soft)",
                                        color: "var(--pending-text)",
                                      }
                                }
                                className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10.5px] font-bold uppercase whitespace-nowrap"
                              >
                                {row.memenuhiThreshold
                                  ? "Lengkap ✓"
                                  : "Belum Lengkap"}
                              </span>
                              {row.thresholdProgress.length > 0 && (
                                <div className="flex flex-wrap gap-1">
                                  {row.thresholdProgress.map((tp) => (
                                    <span
                                      key={tp.angkatan}
                                      style={
                                        tp.memenuhi
                                          ? {
                                              background: "var(--done-soft)",
                                              color: "var(--done)",
                                            }
                                          : {
                                              background: "var(--pill-bg)",
                                              color: "var(--pill-text)",
                                            }
                                      }
                                      className="rounded px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums"
                                    >
                                      &apos;{String(tp.angkatan).slice(-2)}:{" "}
                                      {tp.tercapai}/{tp.target}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          </td>

                          <td
                            className="px-5 py-3.5 text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => setSelectedMabaId(row.mabaId)}
                              className="vec-btn inline-flex items-center gap-1.5 px-3 py-1.5 font-mono text-[11px] font-bold"
                            >
                              <Eye className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
                              <span>Detail</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Stacked Cards */}
              <div className="divide-y divide-[var(--divider)] md:hidden">
                {items.map((row) => {
                  const pct = computeSafePercent(
                    row.mingguTercapai,
                    row.mingguTarget,
                  );
                  return (
                    <div
                      key={row.mabaId}
                      onClick={() => setSelectedMabaId(row.mabaId)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedMabaId(row.mabaId);
                        }
                      }}
                      className="space-y-2.5 p-4 transition-colors hover:bg-[var(--todo-nearest-bg)]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate font-bold text-[var(--text-primary)]">
                            {row.nama}
                          </p>
                          <p className="font-mono text-xs text-[var(--sky-deep)] tabular-nums">
                            {row.nimNrp}
                          </p>
                        </div>
                        <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs font-bold text-[var(--sky-deep)]">
                          <span>Detail</span>
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          style={
                            row.memenuhiMinggu
                              ? {
                                  background: "var(--done-soft)",
                                  color: "var(--done)",
                                }
                              : {
                                  background: "var(--alert-soft)",
                                  color: "var(--alert)",
                                }
                          }
                          className="rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase"
                        >
                          Mingguan: {row.mingguTercapai}/{row.mingguTarget} ({pct}%)
                        </span>
                        <span
                          style={
                            row.memenuhiThreshold
                              ? {
                                  background: "var(--done-soft)",
                                  color: "var(--done)",
                                }
                              : {
                                  background: "var(--pending-soft)",
                                  color: "var(--pending-text)",
                                }
                          }
                          className="rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase"
                        >
                          {row.memenuhiThreshold
                            ? "Threshold ✓"
                            : "Threshold Belum"}
                        </span>
                        <span
                          style={{
                            background: "var(--pill-bg)",
                            color: "var(--pill-text)",
                          }}
                          className="rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold tabular-nums"
                        >
                          Total TTD: {row.totalTtdSah}
                          {row.totalTargetThreshold > 0
                            ? `/${row.totalTargetThreshold}`
                            : ""}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </section>
      </FolderPageFrame>

      {/* Modal Detail Progres Maba */}
      <MabaReportingDetailModal
        mabaId={selectedMabaId}
        mingguId={activeFilters.mingguId ?? activeMinggu?.id}
        open={selectedMabaId !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setSelectedMabaId(null);
        }}
      />
    </>
  );
}
