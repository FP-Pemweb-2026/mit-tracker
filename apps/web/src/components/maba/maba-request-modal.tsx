"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  Check,
  Loader2,
  MapPin,
  Plus,
  Search,
  Users,
  X,
} from "lucide-react";
import {
  ModalDialog,
  ModalDialogClose,
  ModalDialogContent,
} from "@/components/ui/dialog";
import { useToast } from "@/context/toast-context";
import { isApiError } from "@/lib/api-client";
import { mabaJadwalApi } from "@/lib/maba-jadwal-api";
import { mabaPermintaanApi } from "@/lib/maba-permintaan-api";
import {
  formatSlotDateLabel,
  getTodayIsoLocal,
} from "@/lib/maba-jadwal-utils";
import type {
  MabaDirectoryItem,
  MabaKetersediaanItem,
} from "@/types/maba-jadwal";

interface AturanConfig {
  warnMaxMabaPerForum: number;
  warnMaxMabaPerWargaMinggu: number;
  warnJamSelesaiMaks: string;
}

const DEFAULT_ATURAN: AturanConfig = {
  warnMaxMabaPerForum: 4,
  warnMaxMabaPerWargaMinggu: 12,
  warnJamSelesaiMaks: "22:00",
};

function clampDateToRange(iso: string, startIso: string, endIso: string): string {
  if (iso < startIso) return startIso;
  if (iso > endIso) return endIso;
  return iso;
}

export function MabaRequestModal({
  ketersediaan,
  open,
  onOpenChange,
  onSubmitted,
}: {
  ketersediaan: MabaKetersediaanItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmitted?: () => void;
}) {
  const { showToast } = useToast();

  const mingguStart = ketersediaan?.minggu.tanggalMulai ?? "";
  const mingguEnd = ketersediaan?.minggu.tanggalSelesai ?? "";

  const [aturan, setAturan] = useState<AturanConfig>(DEFAULT_ATURAN);

  const [tanggalUsulan, setTanggalUsulan] = useState(() =>
    clampDateToRange(getTodayIsoLocal(), mingguStart, mingguEnd),
  );
  const [jamMulaiUsulan, setJamMulaiUsulan] = useState("15:00");
  const [jamSelesaiUsulan, setJamSelesaiUsulan] = useState("16:00");
  const [lokasiUsulan, setLokasiUsulan] = useState(
    ketersediaan?.lokasiDefault ?? "",
  );
  const [catatanMaba, setCatatanMaba] = useState("");

  const [selectedMaba, setSelectedMaba] = useState<MabaDirectoryItem[]>([]);
  const [dirSearch, setDirSearch] = useState("");
  const [dirResults, setDirResults] = useState<MabaDirectoryItem[]>([]);
  const [dirLoading, setDirLoading] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load soft-warning rules when the modal opens
  useEffect(() => {
    if (!open) return;
    let active = true;
    mabaJadwalApi
      .getAturan()
      .then((res) => {
        if (active) setAturan(res);
      })
      .catch(() => {
        // Non-blocking: keep the defaults
      });
    return () => {
      active = false;
    };
  }, [open]);

  // Debounced directory search for other maba
  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      const q = dirSearch.trim();
      if (!q) {
        setDirResults([]);
        setDirLoading(false);
        return;
      }
      setDirLoading(true);
      try {
        const res = await mabaJadwalApi.searchMabaDirectory(q);
        if (active) setDirResults(res);
      } catch {
        if (active) setDirResults([]);
      } finally {
        if (active) setDirLoading(false);
      }
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [dirSearch]);

  const selectedIds = useMemo(
    () => new Set(selectedMaba.map((m) => m.id)),
    [selectedMaba],
  );

  const participantCount = 1 + selectedMaba.length;

  const liveWarnings = useMemo(() => {
    const warnings: string[] = [];
    if (participantCount > aturan.warnMaxMabaPerForum) {
      warnings.push(
        `Jumlah peserta (${participantCount} maba) melebihi anjuran maksimal ${aturan.warnMaxMabaPerForum} maba per forum.`,
      );
    }
    if (
      jamSelesaiUsulan &&
      jamSelesaiUsulan > aturan.warnJamSelesaiMaks
    ) {
      warnings.push(
        `Jam selesai (${jamSelesaiUsulan}) melewati batas anjuran ${aturan.warnJamSelesaiMaks} WIB.`,
      );
    }
    return warnings;
  }, [
    aturan.warnJamSelesaiMaks,
    aturan.warnMaxMabaPerForum,
    jamSelesaiUsulan,
    participantCount,
  ]);

  function addMaba(item: MabaDirectoryItem) {
    setSelectedMaba((prev) =>
      prev.some((m) => m.id === item.id) ? prev : [...prev, item],
    );
    setDirSearch("");
    setDirResults([]);
  }

  function removeMaba(id: number) {
    setSelectedMaba((prev) => prev.filter((m) => m.id !== id));
  }

  function handleOpenChange(nextOpen: boolean) {
    if (submitting) return;
    onOpenChange(nextOpen);
  }

  async function handleSubmit() {
    if (!ketersediaan) return;

    if (!tanggalUsulan) {
      setError("Tanggal usulan wajib diisi.");
      return;
    }
    if (tanggalUsulan < mingguStart || tanggalUsulan > mingguEnd) {
      setError(
        `Tanggal harus di antara ${formatSlotDateLabel(
          mingguStart,
        )} dan ${formatSlotDateLabel(mingguEnd)}.`,
      );
      return;
    }
    if (!jamMulaiUsulan || !jamSelesaiUsulan) {
      setError("Jam mulai dan jam selesai wajib diisi.");
      return;
    }
    if (jamSelesaiUsulan <= jamMulaiUsulan) {
      setError("Jam selesai harus lebih akhir dari jam mulai.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const res = await mabaPermintaanApi.create({
        ketersediaanId: ketersediaan.id,
        tanggalUsulan,
        jamMulaiUsulan,
        jamSelesaiUsulan,
        lokasiUsulan: lokasiUsulan.trim() || null,
        catatanMaba: catatanMaba.trim() || null,
        mabaIds: selectedMaba.map((m) => m.id),
      });

      if (res.warnings && res.warnings.length > 0) {
        for (const warning of res.warnings) {
          showToast(warning, "warning");
        }
      }
      showToast(
        `Pengajuan MIT ke ${ketersediaan.kelompok.namaKelompok} berhasil dikirim.`,
        "success",
      );
      onOpenChange(false);
      onSubmitted?.();
    } catch (err) {
      setError(
        isApiError(err)
          ? err.message
          : "Gagal mengajukan jadwal MIT. Coba lagi.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  const filteredDirResults = dirResults.filter((r) => !selectedIds.has(r.id));

  return (
    <ModalDialog open={open} onOpenChange={handleOpenChange}>
      <ModalDialogContent
        title="AJUKAN JADWAL MIT"
        description={
          ketersediaan
            ? `${ketersediaan.kelompok.namaKelompok} · Minggu ${ketersediaan.minggu.nomorMinggu}`
            : "Pilih kelompok ketersediaan"
        }
        className="max-w-[560px]"
        bodyClassName="space-y-4"
      >
        {ketersediaan && (
          <>
            {/* Availability summary */}
            <div
              style={{
                background: "var(--card-soft-bg)",
                borderColor: "var(--border-soft)",
              }}
              className="space-y-1.5 rounded-[12px] border p-3.5 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-1 font-mono text-[10.5px] font-bold uppercase text-[var(--text-secondary)]">
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
                  <span>{ketersediaan.wargaAvail.length} warga avail</span>
                </span>
                <span className="tabular-nums">
                  {formatSlotDateLabel(mingguStart)} –{" "}
                  {formatSlotDateLabel(mingguEnd)}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {ketersediaan.wargaAvail.map((w) => (
                  <span
                    key={w.id}
                    style={{
                      background: w.sudahTtdSah
                        ? "var(--done-soft)"
                        : "var(--pill-bg)",
                      color: w.sudahTtdSah
                        ? "var(--done)"
                        : "var(--pill-text)",
                    }}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium"
                  >
                    <span>{w.nama}</span>
                    {w.angkatan && (
                      <span className="font-mono text-[9.5px] font-bold opacity-80">
                        &apos;{String(w.angkatan).slice(-2)}
                      </span>
                    )}
                  </span>
                ))}
              </div>
              {ketersediaan.kelompok.rules?.trim() && (
                <p className="leading-relaxed text-[var(--text-secondary)]">
                  <span className="font-mono text-[10px] font-bold uppercase">
                    Rules:{" "}
                  </span>
                  {ketersediaan.kelompok.rules}
                </p>
              )}
            </div>

            {/* Date & time */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="block space-y-1">
                <span className="block font-mono text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  Tanggal Usulan *
                </span>
                <input
                  type="date"
                  min={mingguStart}
                  max={mingguEnd}
                  value={tanggalUsulan}
                  onChange={(e) => {
                    setTanggalUsulan(e.target.value);
                    setError(null);
                  }}
                  className="mit-input h-9 w-full px-2 text-xs"
                />
              </label>

              <label className="block space-y-1">
                <span className="block font-mono text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  Jam Mulai (WIB) *
                </span>
                <input
                  type="time"
                  value={jamMulaiUsulan}
                  onChange={(e) => {
                    setJamMulaiUsulan(e.target.value);
                    setError(null);
                  }}
                  className="mit-input h-9 w-full px-2 text-xs"
                />
              </label>

              <label className="block space-y-1">
                <span className="block font-mono text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  Jam Selesai (WIB) *
                </span>
                <input
                  type="time"
                  value={jamSelesaiUsulan}
                  onChange={(e) => {
                    setJamSelesaiUsulan(e.target.value);
                    setError(null);
                  }}
                  className="mit-input h-9 w-full px-2 text-xs"
                />
              </label>
            </div>

            {/* Location */}
            <label className="block space-y-1">
              <span className="inline-flex items-center gap-1 font-mono text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                <MapPin className="h-3 w-3 text-[var(--sky-logo)]" />
                <span>Usulan Lokasi (Opsional)</span>
              </span>
              <input
                type="text"
                value={lokasiUsulan}
                onChange={(e) => setLokasiUsulan(e.target.value)}
                placeholder="Mis. Kantin Teknik / Gazebo Departemen"
                className="mit-input h-9 w-full px-3 text-xs"
              />
            </label>

            {/* Other maba */}
            <div className="space-y-2">
              <span className="block font-mono text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Ajak Maba Lain ({selectedMaba.length} terpilih)
              </span>

              {selectedMaba.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {selectedMaba.map((m) => (
                    <span
                      key={m.id}
                      style={{
                        background: "var(--sky-pale)",
                        color: "var(--sky-deep)",
                      }}
                      className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium"
                    >
                      <span>{m.nama}</span>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => removeMaba(m.id)}
                        aria-label={`Hapus ${m.nama}`}
                        className="cursor-pointer rounded-sm hover:opacity-70 disabled:cursor-not-allowed"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  type="search"
                  value={dirSearch}
                  onChange={(e) => setDirSearch(e.target.value)}
                  placeholder="Cari nama / NRP maba untuk diajak..."
                  className="mit-input h-9 w-full pl-8 pr-3 text-xs"
                />
              </div>

              {dirSearch.trim().length > 0 && (
                <div
                  style={{
                    background: "var(--subcard-bg)",
                    borderColor: "var(--border-soft)",
                  }}
                  className="max-h-32 divide-y divide-[var(--divider)] overflow-y-auto rounded-[10px] border text-xs"
                >
                  {dirLoading ? (
                    <p className="p-2 text-[var(--text-muted)]">Mencari...</p>
                  ) : filteredDirResults.length === 0 ? (
                    <p className="p-2 text-[var(--text-muted)]">
                      Tidak ada maba lain yang cocok.
                    </p>
                  ) : (
                    filteredDirResults.map((cand) => (
                      <div
                        key={cand.id}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5"
                      >
                        <span className="truncate">
                          {cand.nama}{" "}
                          <span className="font-mono text-[10px] text-[var(--text-secondary)]">
                            {cand.nimNrp}
                          </span>
                        </span>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => addMaba(cand)}
                          className="vec-btn inline-flex items-center gap-1 px-2 py-0.5 font-mono text-[10px] font-bold"
                        >
                          <Plus className="h-3 w-3" />
                          <span>Tambah</span>
                        </button>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Notes */}
            <label className="block space-y-1">
              <span className="block font-mono text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Catatan untuk Warga (Opsional)
              </span>
              <textarea
                rows={2}
                value={catatanMaba}
                onChange={(e) => setCatatanMaba(e.target.value)}
                placeholder="Mis. mohon izin mengajak 2 teman satu kelompok."
                className="mit-input w-full px-3 py-2 text-xs"
              />
            </label>

            {/* Soft warnings (non-blocking) */}
            {liveWarnings.length > 0 && (
              <div
                style={{
                  background: "var(--pending-soft)",
                  borderColor: "var(--pending)",
                  color: "var(--pending-text)",
                }}
                className="flex items-start gap-2 rounded-[10px] border px-3 py-2.5 text-xs font-medium"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="space-y-0.5">
                  {liveWarnings.map((w, i) => (
                    <p key={i}>{w}</p>
                  ))}
                  <p className="opacity-80">
                    Catatan: peringatan ini bersifat informatif dan tetap bisa
                    diajukan.
                  </p>
                </div>
              </div>
            )}

            {error && (
              <div
                role="alert"
                style={{
                  background: "var(--alert-soft)",
                  borderColor: "var(--alert)",
                  color: "var(--alert)",
                }}
                className="flex items-start gap-2 rounded-[10px] border px-3 py-2 text-xs font-medium"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div
              style={{ borderColor: "var(--divider)" }}
              className="flex flex-wrap items-center justify-between gap-2 border-t pt-3.5"
            >
              <span className="inline-flex items-center gap-1 font-mono text-[10.5px] text-[var(--text-secondary)]">
                <CalendarClock className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
                <span>
                  {tanggalUsulan
                    ? `${formatSlotDateLabel(tanggalUsulan)} · ${jamMulaiUsulan}–${jamSelesaiUsulan}`
                    : "Pilih tanggal & jam"}
                </span>
              </span>

              <div className="flex items-center gap-2">
                <ModalDialogClose disabled={submitting}>Kembali</ModalDialogClose>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleSubmit()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-[11px] bg-gradient-to-r from-[#4B6982] to-[#73B0D0] px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-[0_8px_18px_-6px_rgba(74,141,179,0.5)] disabled:opacity-55"
                >
                  {submitting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Check className="h-3.5 w-3.5" />
                  )}
                  <span>{submitting ? "Mengirim..." : "Ajukan Jadwal"}</span>
                </button>
              </div>
            </div>
          </>
        )}
      </ModalDialogContent>
    </ModalDialog>
  );
}
