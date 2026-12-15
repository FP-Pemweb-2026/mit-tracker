"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  FileSignature,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import { CelestialBackdrop } from "@/components/ui/celestial-backdrop";
import { FolderPageFrame } from "@/components/ui/folder-page-frame";
import { adminReportingApi } from "@/lib/admin-reporting-api";
import { isApiError } from "@/lib/api-client";
import {
  computeSafePercent,
  isValidSignaturePreviewUrl,
  padTwo,
} from "@/lib/maba-dashboard-utils";
import { getSafeMapsUrl } from "@/lib/todo-date";
import type {
  ReportingMabaDetailResponse,
  ReportingMingguBrief,
} from "@/types/admin-reporting";

const FULL_DATETIME_ID = new Intl.DateTimeFormat("id-ID", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

function formatDateTimeWib(raw: string | null): string {
  if (!raw) return "Terverifikasi";
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return "Terverifikasi";
  return `${FULL_DATETIME_ID.format(parsed)} WIB`;
}

function parsePositiveInt(raw: string | string[] | null | undefined): number | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value || !/^\d+$/.test(value.trim())) return null;
  const num = Number(value.trim());
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

export function AdminReportingMabaDetailManager() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();

  const mabaId = parsePositiveInt(params?.id);
  const initialMingguParam = parsePositiveInt(searchParams.get("mingguId"));

  const [mingguList, setMingguList] = useState<ReportingMingguBrief[]>([]);
  const [selectedMingguId, setSelectedMingguId] = useState<string>(
    initialMingguParam ? String(initialMingguParam) : "",
  );

  const [detail, setDetail] = useState<ReportingMabaDetailResponse | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  // Filter & audit TTD controls on full detail page
  const [searchQuery, setSearchQuery] = useState("");
  const [angkatanFilter, setAngkatanFilter] = useState<string>("");
  const [mingguRowFilter, setMingguRowFilter] = useState<string>("");
  const [expandedSigIds, setExpandedSigIds] = useState<Set<number>>(new Set());

  const activeMingguId = useMemo(
    () => (selectedMingguId ? parsePositiveInt(selectedMingguId) ?? undefined : undefined),
    [selectedMingguId],
  );

  const requestKey = mabaId ? `${mabaId}:${activeMingguId ?? "active"}:${reloadNonce}` : null;

  // Load Minggu options for period switcher
  useEffect(() => {
    let active = true;
    adminReportingApi
      .listMinggu()
      .then((list) => {
        if (active) setMingguList(list);
      })
      .catch(() => {
        // Non-blocking: backend falls back to active minggu automatically
      });
    return () => {
      active = false;
    };
  }, []);

  // Fetch Maba detail by dynamic URL param :id
  useEffect(() => {
    if (!mabaId || !requestKey) {
      return;
    }

    let active = true;
    const targetMabaId = mabaId;
    const currentKey = requestKey;

    async function loadDetail() {
      try {
        const data = await adminReportingApi.getMabaDetail(targetMabaId, activeMingguId);
        if (!active) return;
        setDetail(data);
        setError(null);
        setLoadedKey(currentKey);
      } catch (err) {
        if (!active) return;
        setError(
          isApiError(err) ? err.message : "Gagal memuat detail progres Maba.",
        );
        setLoadedKey(currentKey);
      } finally {
        if (active) {
          setRefreshing(false);
        }
      }
    }

    void loadDetail();

    return () => {
      active = false;
    };
  }, [mabaId, activeMingguId, requestKey]);

  const availableAngkatan = useMemo(() => {
    if (!detail) return [];
    const set = new Set<number>();
    for (const item of detail.riwayatSelesai) {
      if (item.warga.angkatan !== null) {
        set.add(item.warga.angkatan);
      }
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [detail]);

  const availableMingguNomor = useMemo(() => {
    if (!detail) return [];
    const set = new Set<number>();
    for (const item of detail.riwayatSelesai) {
      set.add(item.nomorMinggu);
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [detail]);

  const filteredRiwayat = useMemo(() => {
    if (!detail) return [];
    const q = searchQuery.trim().toLowerCase();
    return detail.riwayatSelesai.filter((row) => {
      if (angkatanFilter && String(row.warga.angkatan ?? "") !== angkatanFilter) {
        return false;
      }
      if (mingguRowFilter && String(row.nomorMinggu) !== mingguRowFilter) {
        return false;
      }
      if (q) {
        const haystack = [
          row.warga.nama,
          row.warga.nimNrp,
          row.warga.kelompok?.namaKelompok ?? "",
          row.lokasiFinal ?? "",
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [detail, searchQuery, angkatanFilter, mingguRowFilter]);

  const previewableFilteredIds = useMemo(
    () =>
      filteredRiwayat
        .filter((row) => isValidSignaturePreviewUrl(row.ttdDigitalUrl))
        .map((row) => row.id),
    [filteredRiwayat],
  );

  const allSignaturesExpanded =
    previewableFilteredIds.length > 0 &&
    previewableFilteredIds.every((id) => expandedSigIds.has(id));

  function toggleSignature(id: number) {
    setExpandedSigIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function toggleAllSignatures() {
    if (allSignaturesExpanded) {
      setExpandedSigIds(new Set());
    } else {
      setExpandedSigIds(new Set(previewableFilteredIds));
    }
  }

  function handleResetRiwayatFilters() {
    setSearchQuery("");
    setAngkatanFilter("");
    setMingguRowFilter("");
  }

  const hasActiveRiwayatFilter = Boolean(
    searchQuery.trim() || angkatanFilter || mingguRowFilter,
  );

  const isLoadingView = mabaId !== null && loadedKey !== requestKey && !detail;

  return (
    <FolderPageFrame title="DETAIL REPORTING MABA">
      {/* Back navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/admin/reporting"
          className="vec-btn inline-flex items-center gap-1.5 px-3 py-1.5 font-mono text-xs font-bold"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Kembali ke Reporting Maba</span>
        </Link>

        {mabaId !== null && (
          <span className="font-mono text-[11px] font-semibold text-[var(--text-muted)]">
            ID Maba: #{mabaId}
          </span>
        )}
      </div>

      {mabaId === null ? (
        <div className="vec-card flex flex-col items-center justify-center gap-3 p-8 text-center">
          <div
            style={{ background: "var(--alert-soft)", color: "var(--alert)" }}
            className="flex h-12 w-12 items-center justify-center rounded-full"
          >
            <AlertCircle className="h-6 w-6" />
          </div>
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            Parameter ID Maba Tidak Valid
          </h2>
          <p className="max-w-md text-xs text-[var(--text-secondary)]">
            URL detail harus menggunakan ID numerik mahasiswa baru yang valid (contoh: /admin/reporting/1).
          </p>
          <Link
            href="/admin/reporting"
            className="inline-flex items-center gap-1.5 rounded-[11px] bg-gradient-to-r from-[#4B6982] to-[#73B0D0] px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Kembali ke Daftar</span>
          </Link>
        </div>
      ) : isLoadingView ? (
        <div className="space-y-4" role="status" aria-label="Memuat halaman detail Maba">
          <div className="h-36 w-full animate-pulse rounded-[16px] bg-[var(--track-bg)]" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-24 animate-pulse rounded-[14px] bg-[var(--track-bg)]"
              />
            ))}
          </div>
          <div className="h-44 w-full animate-pulse rounded-[14px] bg-[var(--track-bg)]" />
          <div className="h-64 w-full animate-pulse rounded-[14px] bg-[var(--track-bg)]" />
        </div>
      ) : error && !detail ? (
        <div className="vec-card flex flex-col items-center justify-center gap-3 p-8 text-center">
          <div
            style={{ background: "var(--alert-soft)", color: "var(--alert)" }}
            className="flex h-12 w-12 items-center justify-center rounded-full"
          >
            <AlertCircle className="h-6 w-6" />
          </div>
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            Gagal Memuat Detail Progres Maba
          </h2>
          <p className="max-w-md text-xs text-[var(--text-secondary)]">{error}</p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => {
                setRefreshing(true);
                setError(null);
                setReloadNonce((n) => n + 1);
              }}
              className="vec-btn inline-flex items-center gap-1.5 px-3.5 py-2 font-mono text-xs font-bold"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Coba Lagi</span>
            </button>
            <Link
              href="/admin/reporting"
              className="vec-btn inline-flex items-center gap-1.5 px-3.5 py-2 font-mono text-xs font-bold"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Kembali</span>
            </Link>
          </div>
        </div>
      ) : detail ? (
        <>
          {error && (
            <div
              role="alert"
              style={{
                background: "var(--alert-soft)",
                borderColor: "var(--alert)",
                color: "var(--alert)",
              }}
              className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border px-4 py-3 text-xs font-semibold"
            >
              <span className="inline-flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  setRefreshing(true);
                  setReloadNonce((n) => n + 1);
                }}
                className="underline font-mono uppercase"
              >
                Coba Lagi
              </button>
            </div>
          )}

          {/* Hero Profile Card */}
          <section className="vec-card relative overflow-hidden p-5 sm:p-6">
            <CelestialBackdrop compact />
            <div className="relative z-10 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    style={{
                      background: "var(--sky-pale)",
                      color: "var(--sky-deep)",
                    }}
                    className="rounded-full px-2.5 py-1 font-mono text-[10.5px] font-bold uppercase tracking-wider"
                  >
                    AUDIT DETAIL MABA · {detail.maba.nimNrp}
                  </span>
                  {detail.minggu && (
                    <span
                      style={{
                        background: "var(--done-soft)",
                        color: "var(--done)",
                      }}
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-mono text-[10.5px] font-bold uppercase"
                    >
                      <Calendar className="h-3 w-3" />
                      <span>
                        Minggu {padTwo(detail.minggu.nomorMinggu)}
                        {detail.minggu.isActive ? " · Aktif" : ""}
                      </span>
                    </span>
                  )}
                </div>

                <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
                  {detail.maba.nama}
                </h1>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--text-secondary)]">
                  <span className="inline-flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5 text-[var(--sky-logo)]" />
                    <span>{detail.maba.email}</span>
                  </span>
                  {detail.maba.noKontak?.trim() && (
                    <span className="inline-flex items-center gap-1.5 font-mono">
                      <Phone className="h-3.5 w-3.5 text-[var(--sky-logo)]" />
                      <span>{detail.maba.noKontak}</span>
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {mingguList.length > 0 && (
                  <select
                    aria-label="Pilih periode minggu MIT"
                    value={selectedMingguId || (detail.minggu ? String(detail.minggu.id) : "")}
                    onChange={(e) => {
                      setRefreshing(true);
                      setSelectedMingguId(e.target.value);
                    }}
                    style={{
                      background: "var(--subcard-bg)",
                      borderColor: "var(--border-soft)",
                    }}
                    className="rounded-[11px] border px-3 py-2 font-mono text-xs font-bold text-[var(--text-primary)] outline-none focus:border-[var(--sky-logo)]"
                  >
                    {mingguList.map((m) => (
                      <option key={m.id} value={m.id}>
                        Minggu {padTwo(m.nomorMinggu)}
                        {m.isActive ? " (Aktif)" : ""}
                      </option>
                    ))}
                  </select>
                )}

                <button
                  type="button"
                  disabled={refreshing}
                  onClick={() => {
                    setRefreshing(true);
                    setReloadNonce((n) => n + 1);
                  }}
                  className="vec-btn inline-flex items-center gap-1.5 px-3.5 py-2 font-mono text-xs font-bold disabled:opacity-60"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
                  />
                  <span>Muat Ulang</span>
                </button>
              </div>
            </div>
          </section>

          {/* 3 Summary Metrics */}
          <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="vec-card p-4">
              <p className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Total TTD Sah
              </p>
              <p className="mt-1.5 text-3xl font-bold text-[var(--text-primary)] tabular-nums">
                {detail.ringkasan.totalTtdSah}
                {detail.ringkasan.totalTargetThreshold > 0 && (
                  <span className="font-mono text-sm font-semibold text-[var(--text-muted)]">
                    /{detail.ringkasan.totalTargetThreshold}
                  </span>
                )}
              </p>
              <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                Warga unik yang sudah menandatangani MIT
              </p>
            </div>

            <div className="vec-card p-4">
              <p className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Target Mingguan{" "}
                {detail.minggu ? `(WK ${padTwo(detail.minggu.nomorMinggu)})` : ""}
              </p>
              <div className="mt-1.5 flex items-baseline justify-between gap-2">
                <span className="text-3xl font-bold text-[var(--text-primary)] tabular-nums">
                  {detail.ringkasan.mingguTercapai}
                  <span className="font-mono text-sm font-semibold text-[var(--text-muted)]">
                    /{detail.ringkasan.mingguTarget}
                  </span>
                </span>
                <span
                  style={
                    detail.ringkasan.memenuhiMinggu
                      ? { background: "var(--done-soft)", color: "var(--done)" }
                      : { background: "var(--alert-soft)", color: "var(--alert)" }
                  }
                  className="rounded-full px-2.5 py-0.5 font-mono text-[10.5px] font-bold uppercase"
                >
                  {detail.ringkasan.memenuhiMinggu ? "Memenuhi" : "Belum Memenuhi"}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                Minimal {detail.ringkasan.mingguTarget} warga terverifikasi per minggu
              </p>
            </div>

            <div className="vec-card p-4">
              <p className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Status Threshold Angkatan
              </p>
              <div className="mt-2">
                <span
                  style={
                    detail.ringkasan.memenuhiThreshold
                      ? { background: "var(--done-soft)", color: "var(--done)" }
                      : {
                          background: "var(--pending-soft)",
                          color: "var(--pending-text)",
                        }
                  }
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-xs font-bold uppercase"
                >
                  {detail.ringkasan.memenuhiThreshold ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Lengkap</span>
                    </>
                  ) : (
                    <span>Belum Lengkap</span>
                  )}
                </span>
              </div>
              <p className="mt-2 text-[11px] text-[var(--text-secondary)]">
                Seluruh threshold minimal tiap angkatan warga
              </p>
            </div>
          </section>

          {/* Breakdown Threshold per Angkatan (Full View) */}
          <section className="vec-card p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Breakdown Threshold per Angkatan ({detail.thresholdAngkatan.length})
              </h2>
            </div>

            {detail.thresholdAngkatan.length === 0 ? (
              <p className="rounded-[12px] border border-[var(--border-soft)] p-4 text-xs text-[var(--text-secondary)]">
                Belum ada threshold angkatan yang dikonfigurasi panitia.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {detail.thresholdAngkatan.map((k) => {
                  const pct = computeSafePercent(k.tercapai, k.target);
                  return (
                    <div
                      key={k.angkatan}
                      style={{
                        background: "var(--subcard-bg)",
                        borderColor: "var(--border-soft)",
                      }}
                      className="rounded-[12px] border p-3.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2 font-mono text-xs font-bold">
                        <span className="text-[var(--text-primary)]">
                          Angkatan {k.angkatan}
                        </span>
                        <span
                          style={{
                            color: k.terpenuhi
                              ? "var(--done)"
                              : "var(--pending-text)",
                          }}
                          className="text-[11px]"
                        >
                          {k.terpenuhi ? "Terpenuhi ✓" : `Kurang ${k.kekurangan}`}
                        </span>
                      </div>

                      <div className="mt-1.5 flex items-baseline justify-between font-mono text-xs tabular-nums">
                        <span className="text-base font-bold text-[var(--text-primary)]">
                          {k.tercapai}
                          <span className="text-xs font-semibold text-[var(--text-muted)]">
                            /{k.target} warga
                          </span>
                        </span>
                        <span className="text-[11px] text-[var(--text-secondary)]">
                          {pct}%
                        </span>
                      </div>

                      <div
                        style={{ background: "var(--track-bg)" }}
                        className="mt-2 h-2 overflow-hidden rounded-full"
                      >
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${pct}%`,
                            background: k.terpenuhi
                              ? "var(--done)"
                              : "linear-gradient(90deg, #5295BB, #8FCCEC)",
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Audit Riwayat Pertemuan Selesai & TTD Digital */}
          <section className="vec-card p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  Audit Riwayat Pertemuan Selesai &amp; TTD Digital (
                  {filteredRiwayat.length}
                  {hasActiveRiwayatFilter ? ` / ${detail.riwayatSelesai.length}` : ""})
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  Verifikasi seluruh warga yang telah ditemui beserta bukti tanda tangan digital sah.
                </p>
              </div>

              {previewableFilteredIds.length > 0 && (
                <button
                  type="button"
                  onClick={toggleAllSignatures}
                  className="vec-btn inline-flex items-center gap-1.5 px-3 py-1.5 font-mono text-[11px] font-bold"
                >
                  {allSignaturesExpanded ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" />
                      <span>Sembunyikan Semua TTD</span>
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" />
                      <span>Tampilkan Semua TTD</span>
                    </>
                  )}
                </button>
              )}
            </div>

            {detail.riwayatSelesai.length > 0 && (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nama warga, NRP, kelompok..."
                    style={{
                      background: "var(--subcard-bg)",
                      borderColor: "var(--border-soft)",
                    }}
                    className="w-full rounded-[11px] border py-2 pl-9 pr-8 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-[var(--sky-logo)]"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      aria-label="Hapus pencarian"
                      onClick={() => setSearchQuery("")}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <select
                  aria-label="Filter angkatan warga"
                  value={angkatanFilter}
                  onChange={(e) => setAngkatanFilter(e.target.value)}
                  style={{
                    background: "var(--subcard-bg)",
                    borderColor: "var(--border-soft)",
                  }}
                  className="rounded-[11px] border px-3 py-2 text-xs font-medium text-[var(--text-primary)] outline-none focus:border-[var(--sky-logo)]"
                >
                  <option value="">Semua Angkatan Warga</option>
                  {availableAngkatan.map((ang) => (
                    <option key={ang} value={String(ang)}>
                      Angkatan {ang}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter minggu riwayat"
                  value={mingguRowFilter}
                  onChange={(e) => setMingguRowFilter(e.target.value)}
                  style={{
                    background: "var(--subcard-bg)",
                    borderColor: "var(--border-soft)",
                  }}
                  className="rounded-[11px] border px-3 py-2 text-xs font-medium text-[var(--text-primary)] outline-none focus:border-[var(--sky-logo)]"
                >
                  <option value="">Semua Minggu</option>
                  {availableMingguNomor.map((nomor) => (
                    <option key={nomor} value={String(nomor)}>
                      Minggu {padTwo(nomor)}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {detail.riwayatSelesai.length === 0 ? (
              <div
                style={{
                  background: "var(--card-soft-bg)",
                  borderColor: "var(--border-soft)",
                }}
                className="rounded-[12px] border p-6 text-center text-xs text-[var(--text-secondary)]"
              >
                Maba ini belum memiliki tanda tangan sah yang terverifikasi.
              </div>
            ) : filteredRiwayat.length === 0 ? (
              <div
                style={{
                  background: "var(--card-soft-bg)",
                  borderColor: "var(--border-soft)",
                }}
                className="flex flex-col items-center justify-center gap-2.5 rounded-[12px] border p-6 text-center text-xs text-[var(--text-secondary)]"
              >
                <p>Tidak ada riwayat pertemuan yang cocok dengan filter aktif.</p>
                <button
                  type="button"
                  onClick={handleResetRiwayatFilters}
                  className="vec-btn inline-flex items-center gap-1.5 px-3 py-1.5 font-mono text-[11px] font-bold"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Reset Filter</span>
                </button>
              </div>
            ) : (
              <div
                style={{ borderColor: "var(--border-soft)" }}
                className="divide-y divide-[var(--divider)] rounded-[12px] border"
              >
                {filteredRiwayat.map((row) => {
                  const mapsUrl = getSafeMapsUrl(row.gmapsUrlFinal);
                  const sigUrl = isValidSignaturePreviewUrl(row.ttdDigitalUrl);
                  const isSigOpen = expandedSigIds.has(row.id);

                  return (
                    <div key={row.id} className="space-y-2.5 p-3.5 text-xs">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              style={{
                                background: "var(--sky-pale)",
                                color: "var(--sky-deep)",
                              }}
                              className="rounded-full px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums"
                            >
                              WK {padTwo(row.nomorMinggu)}
                            </span>
                            <span className="text-sm font-bold text-[var(--text-primary)]">
                              {row.warga.nama}
                            </span>
                            <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                              {row.warga.nimNrp}
                            </span>
                            {row.warga.angkatan && (
                              <span
                                style={{
                                  background: "var(--pill-bg)",
                                  color: "var(--pill-text)",
                                }}
                                className="rounded-full px-2 py-0.5 font-mono text-[10px] font-bold"
                              >
                                Angkatan {row.warga.angkatan}
                              </span>
                            )}
                            {row.warga.kelompok && (
                              <span
                                style={{
                                  background: "var(--pill-bg)",
                                  color: "var(--pill-text)",
                                }}
                                className="rounded-full px-2 py-0.5 font-mono text-[10px] font-bold"
                              >
                                {row.warga.kelompok.namaKelompok}
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--text-secondary)]">
                            <span className="font-mono">
                              {formatDateTimeWib(
                                row.completedAt ?? row.waktuPertemuanFinal,
                              )}
                            </span>
                            {row.lokasiFinal?.trim() && (
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="h-3 w-3 shrink-0 text-[var(--sky-logo)]" />
                                <span>{row.lokasiFinal}</span>
                              </span>
                            )}
                            {mapsUrl && (
                              <a
                                href={mapsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-0.5 font-mono font-bold text-[var(--sky-deep)] hover:underline"
                              >
                                <span>Buka Maps</span>
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>
                        </div>

                        {sigUrl && (
                          <button
                            type="button"
                            onClick={() => toggleSignature(row.id)}
                            className="vec-btn inline-flex shrink-0 items-center gap-1.5 px-3 py-1.5 font-mono text-[10.5px] font-bold"
                          >
                            <FileSignature className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
                            <span>{isSigOpen ? "Tutup TTD" : "Lihat TTD"}</span>
                          </button>
                        )}
                      </div>

                      {sigUrl && isSigOpen && (
                        <div className="flex flex-col items-center justify-center gap-1.5 rounded-[10px] border border-[var(--border-soft)] bg-white p-4">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={sigUrl}
                            alt={`Tanda tangan digital ${row.warga.nama}`}
                            className="max-h-40 w-auto object-contain"
                          />
                          <span className="font-mono text-[10px] text-slate-500">
                            TTD Sah · {row.warga.nama} ({row.warga.nimNrp})
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </>
      ) : null}
    </FolderPageFrame>
  );
}
