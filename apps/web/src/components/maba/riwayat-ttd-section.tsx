"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  FileSignature,
  MapPin,
  Search,
} from "lucide-react";
import {
  ModalDialog,
  ModalDialogClose,
  ModalDialogContent,
} from "@/components/ui/dialog";
import {
  formatCompletedTimestamp,
  isValidSignaturePreviewUrl,
  padTwo,
} from "@/lib/maba-dashboard-utils";
import { getSafeMapsUrl } from "@/lib/todo-date";
import type { MabaRiwayatTtdItem } from "@/types/maba-dashboard";

export function RiwayatTtdSection({
  items,
  loading,
  error,
  onRetry,
}: {
  items: MabaRiwayatTtdItem[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  const [selectedWeek, setSelectedWeek] = useState<number | "ALL">("ALL");
  const [query, setQuery] = useState("");
  const [previewItem, setPreviewItem] = useState<MabaRiwayatTtdItem | null>(null);

  const availableWeeks = useMemo(() => {
    const set = new Set<number>();
    for (const row of items) {
      set.add(row.nomorMinggu);
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((row) => {
      if (selectedWeek !== "ALL" && row.nomorMinggu !== selectedWeek) {
        return false;
      }
      if (!q) return true;
      return (
        row.warga.nama.toLowerCase().includes(q) ||
        row.warga.nimNrp.toLowerCase().includes(q) ||
        (row.warga.kelompok?.namaKelompok.toLowerCase().includes(q) ?? false) ||
        (row.lokasiFinal?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [items, selectedWeek, query]);

  const previewUrl = previewItem
    ? isValidSignaturePreviewUrl(previewItem.ttdDigitalUrl)
    : null;

  return (
    <>
      <section className="vec-card overflow-hidden">
        {/* Header Bar */}
        <div
          style={{
            background: "var(--card-soft-bg)",
            borderColor: "var(--divider)",
          }}
          className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3.5 sm:px-5"
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="vec-badge font-mono text-[11px] font-bold uppercase tracking-wider">
              <FileSignature className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
              <span>RIWAYAT TTD SAH</span>
            </span>
            <span className="font-mono text-[11px] font-bold text-[var(--text-secondary)] tabular-nums">
              {loading ? "..." : `${items.length} TERVERIFIKASI`}
            </span>
          </div>

          {!loading && items.length > 0 && (
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari warga, NRP, lokasi..."
                aria-label="Cari riwayat tanda tangan"
                className="mit-input h-9 w-full pl-8 pr-3 text-xs"
              />
            </div>
          )}
        </div>

        {/* Week Filter Pills */}
        {!loading && availableWeeks.length > 1 && (
          <div
            style={{ borderColor: "var(--divider)" }}
            className="flex flex-wrap items-center gap-1.5 border-b px-4 py-2.5 sm:px-5"
          >
            <button
              type="button"
              onClick={() => setSelectedWeek("ALL")}
              style={
                selectedWeek === "ALL"
                  ? {
                      background: "linear-gradient(90deg, #4B6982, #73B0D0)",
                      color: "#FFFFFF",
                    }
                  : {
                      background: "var(--pill-bg)",
                      color: "var(--pill-text)",
                    }
              }
              className="cursor-pointer rounded-full px-3 py-1 font-mono text-[11px] font-bold transition-colors"
            >
              Semua ({items.length})
            </button>
            {availableWeeks.map((weekNum) => (
              <button
                key={weekNum}
                type="button"
                onClick={() => setSelectedWeek(weekNum)}
                style={
                  selectedWeek === weekNum
                    ? {
                        background: "linear-gradient(90deg, #4B6982, #73B0D0)",
                        color: "#FFFFFF",
                      }
                    : {
                        background: "var(--pill-bg)",
                        color: "var(--pill-text)",
                      }
                }
                className="cursor-pointer rounded-full px-3 py-1 font-mono text-[11px] font-bold transition-colors"
              >
                Minggu {weekNum}
              </button>
            ))}
          </div>
        )}

        {/* Body */}
        {loading ? (
          <div className="space-y-2.5 p-4 sm:p-5">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                style={{
                  background: "var(--card-soft-bg)",
                  borderColor: "var(--border-soft)",
                }}
                className="h-16 animate-pulse rounded-[12px] border"
              />
            ))}
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center gap-3 p-6 text-center">
            <div
              style={{ background: "var(--alert-soft)", color: "var(--alert)" }}
              className="flex h-10 w-10 items-center justify-center rounded-full"
            >
              <AlertCircle className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-bold text-[var(--text-primary)]">
                Gagal memuat riwayat tanda tangan
              </p>
              <p className="text-xs text-[var(--text-secondary)]">{error}</p>
            </div>
            <button
              type="button"
              onClick={onRetry}
              className="vec-btn px-3.5 py-2 font-mono text-xs font-bold"
            >
              Coba Lagi
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 p-8 text-center">
            <div
              style={{
                background: "var(--sky-pale)",
                color: "var(--sky-deep)",
                borderColor: "var(--badge-border)",
              }}
              className="flex h-12 w-12 items-center justify-center rounded-2xl border"
            >
              <FileSignature className="h-5 w-5" />
            </div>
            <div className="max-w-sm space-y-1">
              <p className="text-sm font-bold text-[var(--text-primary)]">
                Belum ada tanda tangan sah
              </p>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                Setiap pertemuan MIT yang sudah dikonfirmasi selesai oleh Warga akan tercatat di sini.
              </p>
            </div>
            <Link
              href="/maba/cari"
              className="inline-flex items-center gap-2 rounded-[11px] bg-gradient-to-r from-[#4B6982] to-[#73B0D0] px-4 py-2 font-mono text-xs font-bold text-white shadow-sm transition-all hover:brightness-105"
            >
              <span>Cari Jadwal Warga</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="p-8 text-center text-xs text-[var(--text-secondary)]">
            Tidak ada riwayat yang cocok dengan filter pencarian.
          </div>
        ) : (
          <div className="divide-y divide-[var(--divider)]">
            {filteredItems.map((row) => {
              const sigUrl = isValidSignaturePreviewUrl(row.ttdDigitalUrl);
              const mapsUrl = getSafeMapsUrl(row.gmapsUrlFinal);

              return (
                <div
                  key={row.id}
                  className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        style={{
                          background: "var(--sky-pale)",
                          color: "var(--sky-deep)",
                        }}
                        className="rounded-full px-2 py-0.5 font-mono text-[10px] font-bold uppercase tabular-nums"
                      >
                        WK {padTwo(row.nomorMinggu)}
                      </span>
                      <h3 className="truncate text-sm font-bold text-[var(--text-primary)]">
                        {row.warga.nama}
                      </h3>
                      <span className="font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
                        {row.warga.nimNrp}
                      </span>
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

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-secondary)]">
                      <span className="font-mono text-[11px]">
                        {formatCompletedTimestamp(row)}
                      </span>
                      {row.lokasiFinal?.trim() && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--sky-logo)]" />
                          <span>{row.lokasiFinal}</span>
                        </span>
                      )}
                      {mapsUrl && (
                        <a
                          href={mapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 font-mono text-[11px] font-bold text-[var(--sky-deep)] hover:underline"
                        >
                          <span>Maps</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      style={{
                        background: "var(--done-soft)",
                        color: "var(--done)",
                      }}
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-mono text-[10.5px] font-bold uppercase"
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      <span>Sah</span>
                    </span>

                    {sigUrl && (
                      <button
                        type="button"
                        onClick={() => setPreviewItem(row)}
                        title={`Lihat pratinjau tanda tangan digital ${row.warga.nama}`}
                        className="vec-btn inline-flex items-center gap-2 px-2.5 py-1 font-mono text-[11px] font-bold"
                      >
                        <span
                          style={{ borderColor: "var(--border-soft)" }}
                          className="flex h-7 w-14 items-center justify-center overflow-hidden rounded-[6px] border bg-white px-1"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={sigUrl}
                            alt={`Pratinjau TTD ${row.warga.nama}`}
                            className="h-full w-full object-contain"
                          />
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <FileSignature className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
                          <span>Lihat TTD</span>
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Digital Signature Preview Modal */}
      <ModalDialog
        open={previewItem !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setPreviewItem(null);
        }}
      >
        <ModalDialogContent
          title={
            previewItem
              ? `BUKTI TTD SAH · MINGGU ${previewItem.nomorMinggu}`
              : "BUKTI TTD SAH"
          }
          bodyClassName="space-y-4"
        >
          {previewItem && (
            <>
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-[var(--text-primary)]">
                  {previewItem.warga.nama}
                </h3>
                <p className="font-mono text-xs text-[var(--text-secondary)]">
                  {previewItem.warga.nimNrp}
                  {previewItem.warga.kelompok
                    ? ` · ${previewItem.warga.kelompok.namaKelompok}`
                    : ""}
                </p>
                <p className="font-mono text-[11px] text-[var(--text-muted)]">
                  Diverifikasi: {formatCompletedTimestamp(previewItem)}
                </p>
              </div>

              {previewUrl && (
                <div className="flex items-center justify-center rounded-[14px] border border-[var(--border-soft)] bg-white p-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewUrl}
                    alt={`Tanda tangan digital ${previewItem.warga.nama}`}
                    className="max-h-56 w-auto object-contain"
                  />
                </div>
              )}

              <div className="flex justify-end">
                <ModalDialogClose>Tutup</ModalDialogClose>
              </div>
            </>
          )}
        </ModalDialogContent>
      </ModalDialog>
    </>
  );
}
