"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  Check,
  Loader2,
  Plus,
  Search,
  Users,
  X,
} from "lucide-react";
import { isApiError } from "@/lib/api-client";
import { wargaJadwalApi } from "@/lib/warga-jadwal-api";
import {
  buildApproveInitialValues,
  combineDateAndTimeToIso,
  formatSlotTanggal,
  validateApproveForm,
  type ApproveFormErrors,
  type ApproveFormValues,
} from "@/lib/warga-permintaan-validation";
import type { KetersediaanWargaLuarItem } from "@/types/warga-jadwal";
import type {
  ApprovePermintaanPayload,
  WargaPermintaanItem,
} from "@/types/warga-permintaan";

interface ApprovePermintaanModalProps {
  item: WargaPermintaanItem;
  onClose: () => void;
  onSubmitApprove: (
    id: number,
    payload: ApprovePermintaanPayload,
  ) => Promise<void>;
}

interface SelectableWarga {
  id: number;
  nama: string;
  nimNrp: string;
  angkatan: number | null;
  mingguLoad?: number;
  isOutside?: boolean;
}

export function ApprovePermintaanModal({
  item,
  onClose,
  onSubmitApprove,
}: ApprovePermintaanModalProps) {
  const [values, setValues] = useState<ApproveFormValues>(() =>
    buildApproveInitialValues(item),
  );
  const [fieldErrors, setFieldErrors] = useState<ApproveFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Flexible attending Warga selection
  const [selectedWargaIds, setSelectedWargaIds] = useState<number[]>(() =>
    item.pesertaWarga.map((w) => w.id),
  );
  const [candidatePool, setCandidatePool] = useState<SelectableWarga[]>(() =>
    item.pesertaWarga.map((w) => ({
      id: w.id,
      nama: w.nama,
      nimNrp: w.nimNrp,
      angkatan: w.angkatan,
      mingguLoad: w.mingguLoad,
      isOutside: !w.isFromKelompok,
    })),
  );

  const [dirSearch, setDirSearch] = useState("");
  const [dirResults, setDirResults] = useState<KetersediaanWargaLuarItem[]>([]);
  const [dirLoading, setDirLoading] = useState(false);

  // Load full group roster for this minggu so warga can freely toggle group members
  useEffect(() => {
    let active = true;
    wargaJadwalApi
      .getKetersediaan(item.mingguId)
      .then((res) => {
        if (!active) return;
        setCandidatePool((prev) => {
          const map = new Map<number, SelectableWarga>();
          for (const w of prev) {
            map.set(w.id, w);
          }
          for (const member of res.anggotaKelompok) {
            if (!map.has(member.id)) {
              map.set(member.id, {
                id: member.id,
                nama: member.nama,
                nimNrp: member.nimNrp,
                angkatan: member.angkatan,
                isOutside: false,
              });
            }
          }
          for (const outside of res.wargaLuar) {
            if (!map.has(outside.id)) {
              map.set(outside.id, {
                id: outside.id,
                nama: outside.nama,
                nimNrp: outside.nimNrp,
                angkatan: outside.angkatan,
                isOutside: true,
              });
            }
          }
          return Array.from(map.values());
        });
      })
      .catch(() => {
        // Fallback smoothly to initial item.pesertaWarga
      });
    return () => {
      active = false;
    };
  }, [item.mingguId]);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      if (!dirSearch.trim()) {
        setDirResults([]);
        return;
      }
      setDirLoading(true);
      try {
        const res = await wargaJadwalApi.searchDirectory(dirSearch);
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

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !submitting) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [submitting, onClose]);

  function updateField<K extends keyof ApproveFormValues>(
    field: K,
    nextValue: ApproveFormValues[K],
  ) {
    setValues((prev) => ({ ...prev, [field]: nextValue }));
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const copy = { ...prev };
      delete copy[field];
      return copy;
    });
    setFormError(null);
  }

  function toggleWarga(id: number) {
    setSelectedWargaIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function addOutsideCandidate(candidate: KetersediaanWargaLuarItem) {
    setCandidatePool((prev) =>
      prev.some((w) => w.id === candidate.id)
        ? prev
        : [
            ...prev,
            {
              id: candidate.id,
              nama: candidate.nama,
              nimNrp: candidate.nimNrp,
              angkatan: candidate.angkatan,
              isOutside: true,
            },
          ],
    );
    setSelectedWargaIds((prev) =>
      prev.includes(candidate.id) ? prev : [...prev, candidate.id],
    );
    setDirSearch("");
    setDirResults([]);
  }

  const liveWarnings = useMemo(() => {
    const warnings: string[] = [];
    const maxWargaLimit = item.aturanWarning?.maxMabaPerWargaMinggu ?? 12;
    const maxJamLimit = item.aturanWarning?.maxJamSelesai ?? "22:00";
    const mabaCount = item.pesertaMaba.length;

    if (values.jamFinal && values.jamFinal > maxJamLimit) {
      warnings.push(
        `Jam final (${values.jamFinal}) melebihi saran batas jam malam (${maxJamLimit}).`,
      );
    }

    const overloaded = candidatePool.filter(
      (w) =>
        selectedWargaIds.includes(w.id) &&
        (w.mingguLoad ?? 0) + mabaCount > maxWargaLimit,
    );
    if (overloaded.length > 0) {
      warnings.push(
        `Warga berikut berpotensi melebihi batas saran ${maxWargaLimit} Maba/minggu: ${overloaded
          .map((w) => w.nama)
          .join(", ")}.`,
      );
    }
    return warnings;
  }, [
    candidatePool,
    item.aturanWarning?.maxJamSelesai,
    item.aturanWarning?.maxMabaPerWargaMinggu,
    item.pesertaMaba.length,
    selectedWargaIds,
    values.jamFinal,
  ]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const errors = validateApproveForm(values);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    if (selectedWargaIds.length === 0) {
      setFormError("Pilih minimal 1 warga yang hadir pada pertemuan ini.");
      return;
    }

    setSubmitting(true);
    setFormError(null);
    setFieldErrors({});

    const gmapsTrimmed = values.gmapsUrlFinal.trim();
    const catatanTrimmed = values.catatanWarga.trim();
    const payload: ApprovePermintaanPayload = {
      waktuPertemuanFinal: combineDateAndTimeToIso(
        values.tanggalFinal,
        values.jamFinal,
      ),
      lokasiFinal: values.lokasiFinal.trim(),
      gmapsUrlFinal: gmapsTrimmed ? gmapsTrimmed : null,
      catatanWarga: catatanTrimmed ? catatanTrimmed : null,
      wargaIds: selectedWargaIds,
    };

    try {
      await onSubmitApprove(item.id, payload);
      onClose();
    } catch (error) {
      setFormError(
        isApiError(error)
          ? error.message
          : "Gagal menyetujui permintaan MIT.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="approve-permintaan-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "var(--modal-backdrop)" }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !submitting) {
          onClose();
        }
      }}
    >
      <div className="vec-card flex max-h-[90vh] w-full max-w-[600px] flex-col overflow-hidden">
        {/* Header */}
        <div
          style={{
            background: "var(--card-soft-bg)",
            borderColor: "var(--divider)",
          }}
          className="flex shrink-0 items-center justify-between border-b px-5 py-4"
        >
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--sky-deep)]">
              MINGGU {item.minggu.nomorMinggu} · ACC REQUEST MIT
            </p>
            <h2
              id="approve-permintaan-title"
              className="text-base font-bold text-[var(--text-primary)]"
            >
              Finalisasi Jadwal &amp; Warga Hadir
            </h2>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Tutup modal ACC"
            className="vec-btn flex h-8 w-8 items-center justify-center"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="space-y-4 overflow-y-auto px-5 py-4"
        >
          {/* Ringkasan Maba */}
          <div
            style={{
              background: "var(--subcard-bg)",
              borderColor: "var(--border-soft)",
            }}
            className="space-y-1.5 rounded-[12px] border p-3 text-xs"
          >
            <div className="flex items-center justify-between gap-2 font-mono text-[10.5px] font-bold uppercase text-[var(--text-secondary)]">
              <span className="inline-flex items-center gap-1">
                <Users className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
                <span>Peserta Maba ({item.pesertaMaba.length})</span>
              </span>
              <span>Usulan: {formatSlotTanggal(item.tanggalUsulan)}</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {item.pesertaMaba.map((m) => (
                <span
                  key={m.id}
                  style={{
                    background: "var(--pill-bg)",
                    color: "var(--pill-text)",
                  }}
                  className="rounded-md px-2 py-0.5 font-medium"
                >
                  {m.nama} ({m.nimNrp})
                </span>
              ))}
            </div>
          </div>

          {/* Waktu & Lokasi Final */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="block font-mono text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Tanggal Final *
              </span>
              <input
                type="date"
                value={values.tanggalFinal}
                onChange={(e) => updateField("tanggalFinal", e.target.value)}
                className="mit-input h-9 w-full px-3 text-xs"
              />
              {fieldErrors.tanggalFinal && (
                <span className="block text-xs font-semibold text-[var(--alert)]">
                  {fieldErrors.tanggalFinal}
                </span>
              )}
            </label>

            <label className="block space-y-1">
              <span className="block font-mono text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Jam Mulai Final (WIB) *
              </span>
              <input
                type="time"
                value={values.jamFinal}
                onChange={(e) => updateField("jamFinal", e.target.value)}
                className="mit-input h-9 w-full px-3 text-xs"
              />
              {fieldErrors.jamFinal && (
                <span className="block text-xs font-semibold text-[var(--alert)]">
                  {fieldErrors.jamFinal}
                </span>
              )}
            </label>
          </div>

          <label className="block space-y-1">
            <span className="block font-mono text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Lokasi Final *
            </span>
            <input
              type="text"
              value={values.lokasiFinal}
              onChange={(e) => updateField("lokasiFinal", e.target.value)}
              placeholder="Mis. Kantin Teknik / Gazebo Departemen"
              className="mit-input h-9 w-full px-3 text-xs"
            />
            {fieldErrors.lokasiFinal && (
              <span className="block text-xs font-semibold text-[var(--alert)]">
                {fieldErrors.lokasiFinal}
              </span>
            )}
          </label>

          <label className="block space-y-1">
            <span className="block font-mono text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Link Google Maps (Opsional, HTTPS)
            </span>
            <input
              type="url"
              value={values.gmapsUrlFinal}
              onChange={(e) => updateField("gmapsUrlFinal", e.target.value)}
              placeholder="https://maps.google.com/?q=..."
              className="mit-input h-9 w-full px-3 text-xs"
            />
            {fieldErrors.gmapsUrlFinal && (
              <span className="block text-xs font-semibold text-[var(--alert)]">
                {fieldErrors.gmapsUrlFinal}
              </span>
            )}
          </label>

          {/* Checklist Warga Hadir */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Warga yang Hadir ({selectedWargaIds.length} terpilih) *
              </span>
            </div>

            <div className="grid max-h-40 grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2">
              {candidatePool.map((w) => {
                const checked = selectedWargaIds.includes(w.id);
                return (
                  <label
                    key={w.id}
                    style={{
                      background: checked
                        ? "var(--sky-pale)"
                        : "var(--subcard-bg)",
                      borderColor: checked
                        ? "var(--sky-logo)"
                        : "var(--border-soft)",
                    }}
                    className="flex cursor-pointer items-center justify-between gap-2 rounded-[10px] border px-2.5 py-2 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleWarga(w.id)}
                        className="h-4 w-4 accent-[var(--sky-deep)]"
                      />
                      <div className="min-w-0">
                        <p className="truncate font-bold text-[var(--text-primary)]">
                          {w.nama}
                        </p>
                        <p className="font-mono text-[10px] text-[var(--text-secondary)]">
                          {w.nimNrp}
                        </p>
                      </div>
                    </div>
                    {w.angkatan && (
                      <span
                        style={{
                          background: "var(--pill-bg)",
                          color: "var(--pill-text)",
                        }}
                        className="shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold"
                      >
                        {w.angkatan}
                      </span>
                    )}
                  </label>
                );
              })}
            </div>

            {/* Tambah warga luar kelompok cepat */}
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="search"
                value={dirSearch}
                onChange={(e) => setDirSearch(e.target.value)}
                placeholder="Tambah warga luar kelompok (nama / NRP)..."
                className="mit-input h-8 w-full pl-8 pr-3 text-xs"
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
                ) : dirResults.length === 0 ? (
                  <p className="p-2 text-[var(--text-muted)]">
                    Tidak ada hasil.
                  </p>
                ) : (
                  dirResults.map((cand) => (
                    <div
                      key={cand.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5"
                    >
                      <span className="truncate">
                        {cand.nama} ({cand.angkatan ?? cand.nimNrp})
                      </span>
                      <button
                        type="button"
                        onClick={() => addOutsideCandidate(cand)}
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

          <label className="block space-y-1">
            <span className="block font-mono text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Catatan Warga untuk Maba (Opsional)
            </span>
            <textarea
              rows={2}
              value={values.catatanWarga}
              onChange={(e) => updateField("catatanWarga", e.target.value)}
              placeholder="Mis. Jangan lupa bawa buku TTD / tepat waktu ya."
              className="mit-input w-full px-3 py-2 text-xs"
            />
          </label>

          {/* Soft Warnings Banner (Non-blocking) */}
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
                  di-ACC.
                </p>
              </div>
            </div>
          )}

          {formError && (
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
              <span>{formError}</span>
            </div>
          )}

          <div
            style={{ borderColor: "var(--divider)" }}
            className="flex flex-wrap items-center justify-end gap-2 border-t pt-3.5"
          >
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="vec-btn px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[11px] bg-gradient-to-r from-[#4B6982] to-[#73B0D0] px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-[0_8px_18px_-6px_rgba(74,141,179,0.5)] disabled:opacity-55"
            >
              {submitting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Check className="h-3.5 w-3.5" />
              )}
              <span>{submitting ? "Memproses..." : "ACC Pertemuan"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
