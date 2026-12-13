"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  Filter,
  Layers,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { MabaRequestModal } from "@/components/maba/maba-request-modal";
import { FolderPageFrame } from "@/components/ui/folder-page-frame";
import { isApiError } from "@/lib/api-client";
import { mabaJadwalApi } from "@/lib/maba-jadwal-api";
import { formatCassetteDateRange } from "@/lib/maba-dashboard-utils";
import type { MingguMitSummary } from "@/types/maba-dashboard";
import type {
  KelompokOption,
  MabaKetersediaanItem,
  MabaKetersediaanResponse,
} from "@/types/maba-jadwal";

function AngkatanBadge({ angkatan }: { angkatan: number | null }) {
  if (angkatan === null) return null;
  return (
    <span
      style={{ background: "var(--pill-bg)", color: "var(--pill-text)" }}
      className="shrink-0 rounded px-1 py-0.5 font-mono text-[9.5px] font-bold tabular-nums"
    >
      &apos;{String(angkatan).slice(-2)}
    </span>
  );
}

function KetersediaanCard({
  item,
  onRequest,
}: {
  item: MabaKetersediaanItem;
  onRequest: (item: MabaKetersediaanItem) => void;
}) {
  const blockedByPending = item.hasPendingRequest;
  const blockedByApproved = item.hasApprovedMeeting;
  const noWarga = item.wargaAvail.length === 0;
  const disabled = blockedByPending || blockedByApproved || noWarga;

  const pic = item.kelompok.pic;
  const kontak = pic?.noKontak ?? item.kelompok.kontakPic;

  return (
    <article className="vec-card flex flex-col justify-between gap-4 p-4 sm:p-5">
      <div className="space-y-3">
        {/* Header: kelompok + week */}
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 space-y-0.5">
            <h3 className="truncate text-base font-bold leading-snug text-[var(--text-primary)]">
              {item.kelompok.namaKelompok}
            </h3>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[var(--text-secondary)]">
              <span className="inline-flex items-center gap-1">
                <Users className="h-3 w-3 shrink-0 text-[var(--sky-logo)]" />
                <span>{item.wargaAvail.length} warga avail</span>
              </span>
              {pic && (
                <>
                  <span className="text-[var(--text-muted)]">·</span>
                  <span className="truncate">PIC: {pic.nama}</span>
                </>
              )}
            </div>
          </div>

          <span
            style={{ background: "var(--sky-pale)", color: "var(--sky-deep)" }}
            className="shrink-0 rounded-full px-2.5 py-0.5 font-mono text-[10.5px] font-bold tabular-nums"
          >
            WK {String(item.minggu.nomorMinggu).padStart(2, "0")}
          </span>
        </div>

        {/* Angkatan summary */}
        {item.angkatanSummary.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {item.angkatanSummary.map((a) => (
              <span
                key={a.angkatan}
                style={{
                  background: "var(--subcard-bg)",
                  color: "var(--text-secondary)",
                  borderColor: "var(--border-soft)",
                }}
                className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums"
              >
                <span>&apos;{String(a.angkatan).slice(-2)}</span>
                <span className="opacity-70">×{a.count}</span>
              </span>
            ))}
          </div>
        )}

        {/* Warga list */}
        <div
          style={{
            background: "var(--card-soft-bg)",
            borderColor: "var(--border-soft)",
          }}
          className="flex flex-wrap gap-1.5 rounded-[12px] border p-2.5"
        >
          {item.wargaAvail.length === 0 ? (
            <span className="text-xs text-[var(--text-muted)]">
              Belum ada warga avail.
            </span>
          ) : (
            item.wargaAvail.map((w) => (
              <span
                key={w.id}
                style={{
                  background: w.sudahTtdSah ? "var(--done-soft)" : "var(--subcard-bg)",
                  color: w.sudahTtdSah ? "var(--done)" : "var(--text-primary)",
                  borderColor: "var(--border-soft)",
                }}
                className="inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-medium"
                title={
                  w.sudahTtdSah
                    ? `${w.nama} · sudah TTD sah`
                    : `${w.nama}${w.kelompok ? ` · ${w.kelompok.namaKelompok}` : ""}`
                }
              >
                {w.sudahTtdSah && <CheckCircle2 className="h-3 w-3 shrink-0" />}
                <span className="truncate">{w.nama}</span>
                <AngkatanBadge angkatan={w.angkatan} />
              </span>
            ))
          )}
        </div>

        {/* Rules & notes */}
        {item.kelompok.rules?.trim() && (
          <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-[var(--text-secondary)]">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--sky-logo)]" />
            <span>{item.kelompok.rules}</span>
          </p>
        )}

        {item.catatanKetersediaan?.trim() && (
          <p className="text-[11px] italic leading-relaxed text-[var(--text-muted)]">
            &ldquo;{item.catatanKetersediaan}&rdquo;
          </p>
        )}

        {kontak && (
          <p className="font-mono text-[10.5px] text-[var(--text-secondary)]">
            Kontak PIC: {kontak}
          </p>
        )}

        {/* Status flags */}
        {item.allWargaMet && (
          <div
            style={{ background: "var(--done-soft)", color: "var(--done)" }}
            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase"
          >
            <CheckCircle2 className="h-3 w-3" />
            <span>Semua warga sudah TTD</span>
          </div>
        )}
        {blockedByApproved && (
          <div
            style={{ background: "var(--sky-pale)", color: "var(--sky-deep)" }}
            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase"
          >
            <CalendarCheck2 className="h-3 w-3" />
            <span>Sudah ada jadwal disetujui</span>
          </div>
        )}
        {blockedByPending && (
          <div
            style={{
              background: "var(--pending-soft)",
              color: "var(--pending-text)",
            }}
            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase"
          >
            <Clock className="h-3 w-3" />
            <span>Menunggu ACC</span>
          </div>
        )}
      </div>

      {/* Action */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => onRequest(item)}
        title={
          noWarga
            ? "Belum ada warga tersedia pada kelompok ini"
            : blockedByApproved
              ? "Sudah ada jadwal disetujui pada minggu ini"
              : blockedByPending
                ? "Sudah ada pengajuan yang menunggu ACC"
                : "Ajukan jadwal MIT"
        }
        className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-[11px] bg-gradient-to-r from-[#4B6982] to-[#73B0D0] px-3.5 py-2 font-mono text-xs font-bold text-white shadow-xs transition-all hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-55"
      >
        <Send className="h-3.5 w-3.5" />
        <span>Ajukan Jadwal</span>
      </button>
    </article>
  );
}

export function CariWargaExplorer({ refreshKey = 0 }: { refreshKey?: number }) {
  const [kelompokList, setKelompokList] = useState<KelompokOption[]>([]);
  const [mingguList, setMingguList] = useState<MingguMitSummary[]>([]);

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedKelompokId, setSelectedKelompokId] = useState<string>("");
  const [selectedMingguId, setSelectedMingguId] = useState<string>("");
  const [selectedAngkatan, setSelectedAngkatan] = useState<string>("");

  const [items, setItems] = useState<MabaKetersediaanItem[]>([]);
  const [mingguInfo, setMingguInfo] =
    useState<MabaKetersediaanResponse["minggu"]>(null);
  const [knownAngkatan, setKnownAngkatan] = useState<number[]>([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [manualNonce, setManualNonce] = useState(0);

  const [requestTarget, setRequestTarget] = useState<MabaKetersediaanItem | null>(
    null,
  );

  // Debounce search
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Load filter options
  useEffect(() => {
    let active = true;
    async function loadMeta() {
      const [kelompokRes, mingguRes] = await Promise.allSettled([
        mabaJadwalApi.listKelompok(),
        mabaJadwalApi.listMinggu(),
      ]);
      if (!active) return;
      if (kelompokRes.status === "fulfilled") setKelompokList(kelompokRes.value);
      if (mingguRes.status === "fulfilled") setMingguList(mingguRes.value);
    }
    void loadMeta();
    return () => {
      active = false;
    };
  }, []);

  // Load availability groups
  useEffect(() => {
    let active = true;

    async function loadItems() {
      try {
        const data = await mabaJadwalApi.listKetersediaan({
          kelompokId: selectedKelompokId ? Number(selectedKelompokId) : undefined,
          mingguId: selectedMingguId ? Number(selectedMingguId) : undefined,
          angkatan: selectedAngkatan ? Number(selectedAngkatan) : undefined,
          search: debouncedSearch || undefined,
        });
        if (!active) return;
        setItems(data.items);
        setMingguInfo(data.minggu);
        setKnownAngkatan((prev) => {
          const set = new Set(prev);
          for (const item of data.items) {
            for (const a of item.angkatanSummary) set.add(a.angkatan);
          }
          const next = Array.from(set).sort((a, b) => a - b);
          if (
            next.length === prev.length &&
            next.every((v, i) => v === prev[i])
          ) {
            return prev;
          }
          return next;
        });
        setError(null);
      } catch (err) {
        if (!active) return;
        setError(
          isApiError(err)
            ? err.message
            : "Gagal memuat daftar ketersediaan warga.",
        );
      } finally {
        if (active) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    }

    void loadItems();

    return () => {
      active = false;
    };
  }, [
    selectedKelompokId,
    selectedMingguId,
    selectedAngkatan,
    debouncedSearch,
    manualNonce,
    refreshKey,
  ]);

  // Keep a stable union of angkatan options seen so far
  const hasActiveFilters =
    searchInput.trim().length > 0 ||
    selectedKelompokId !== "" ||
    selectedMingguId !== "" ||
    selectedAngkatan !== "";

  function handleResetFilters() {
    setSearchInput("");
    setDebouncedSearch("");
    setSelectedKelompokId("");
    setSelectedMingguId("");
    setSelectedAngkatan("");
    setLoading(true);
  }

  function handleManualRefresh() {
    setRefreshing(true);
    setManualNonce((n) => n + 1);
  }

  const mingguLabel = useMemo(() => {
    if (!mingguInfo) return null;
    return `Minggu ${mingguInfo.nomorMinggu}${
      mingguInfo.isActive ? " (Aktif)" : ""
    } · ${formatCassetteDateRange(
      mingguInfo.tanggalMulai,
      mingguInfo.tanggalSelesai,
    )}`;
  }, [mingguInfo]);

  return (
    <>
      <FolderPageFrame title="CARI WARGA">
        <section className="vec-card overflow-hidden">
          <div
            style={{
              background: "var(--card-soft-bg)",
              borderColor: "var(--divider)",
            }}
            className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 sm:px-5"
          >
            <span className="vec-badge font-mono text-[11px] font-bold uppercase tracking-wider">
              <Layers className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
              <span>KETERSEDIAAN WARGA</span>
            </span>

            <div className="flex shrink-0 items-center gap-2">
              <span className="font-mono text-[11px] font-bold text-[var(--text-secondary)] tabular-nums">
                {loading ? "Memuat..." : `${items.length} kelompok`}
              </span>
              <button
                type="button"
                disabled={refreshing || loading}
                onClick={handleManualRefresh}
                aria-label="Muat ulang ketersediaan warga"
                title="Muat ulang"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--border-soft)] bg-[var(--btn-bg)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--btn-hover)] hover:text-[var(--text-primary)] disabled:opacity-50"
              >
                <RefreshCw
                  className={refreshing ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"}
                />
              </button>
            </div>
          </div>

          {/* Filters */}
          <div className="space-y-3 p-4 sm:p-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => {
                    setSearchInput(e.target.value);
                    setLoading(true);
                  }}
                  placeholder="Cari warga / kelompok..."
                  aria-label="Cari warga atau kelompok"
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

              <select
                value={selectedKelompokId}
                onChange={(e) => {
                  setSelectedKelompokId(e.target.value);
                  setLoading(true);
                }}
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

              <select
                value={selectedMingguId}
                onChange={(e) => {
                  setSelectedMingguId(e.target.value);
                  setLoading(true);
                }}
                aria-label="Filter minggu MIT"
                className="mit-input h-10 w-full cursor-pointer px-3 text-sm"
              >
                <option value="">Minggu Aktif</option>
                {mingguList.map((m) => (
                  <option key={m.id} value={String(m.id)}>
                    Minggu {m.nomorMinggu}
                    {m.isActive ? " (Aktif)" : ""}
                  </option>
                ))}
              </select>

              <select
                value={selectedAngkatan}
                onChange={(e) => {
                  setSelectedAngkatan(e.target.value);
                  setLoading(true);
                }}
                aria-label="Filter angkatan warga"
                className="mit-input h-10 w-full cursor-pointer px-3 text-sm"
              >
                <option value="">Semua Angkatan</option>
                {knownAngkatan.map((a) => (
                  <option key={a} value={String(a)}>
                    Angkatan {a}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <span className="font-mono text-[11px] font-bold text-[var(--text-secondary)]">
                {mingguLabel ?? "Pilih minggu untuk melihat ketersediaan"}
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

        {/* Results */}
        {loading ? (
          <div
            role="status"
            aria-label="Memuat ketersediaan warga"
            className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
          >
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="vec-card h-[280px] animate-pulse space-y-3 p-5">
                <div className="flex justify-between">
                  <div className="h-5 w-28 rounded-full bg-[var(--track-bg)]" />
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
                Gagal memuat ketersediaan warga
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
        ) : items.length === 0 ? (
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
                Tidak ada ketersediaan yang cocok
              </h2>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                {hasActiveFilters
                  ? "Coba longgarkan filter kelompok, minggu, angkatan, atau kata kunci pencarian."
                  : "Belum ada kelompok warga yang membuka ketersediaan untuk minggu ini."}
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
            {items.map((item) => (
              <KetersediaanCard
                key={item.id}
                item={item}
                onRequest={setRequestTarget}
              />
            ))}
          </div>
        )}
      </FolderPageFrame>

      <MabaRequestModal
        key={requestTarget?.id ?? "none"}
        ketersediaan={requestTarget}
        open={requestTarget !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setRequestTarget(null);
        }}
        onSubmitted={() => {
          setRefreshing(true);
          setManualNonce((n) => n + 1);
        }}
      />
    </>
  );
}
