"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AlertTriangle, Loader2, X } from "lucide-react";
import { isApiError } from "@/lib/api-client";
import {
  formatRentangMinggu,
  getDefaultDateForMinggu,
  validateSlotForm,
  type SlotFormErrors,
  type SlotFormValues,
} from "@/lib/warga-jadwal-validation";
import type {
  CreateWargaJadwalPayload,
  MingguMitItem,
  UpdateWargaJadwalPayload,
  WargaJadwalSlot,
} from "@/types/warga-jadwal";

interface SlotFormModalProps {
  mode: "create" | "edit";
  mingguList: MingguMitItem[];
  defaultMingguId: number;
  editingSlot: WargaJadwalSlot | null;
  onClose: () => void;
  onSubmitCreate: (payload: CreateWargaJadwalPayload) => Promise<void>;
  onSubmitEdit: (id: number, payload: UpdateWargaJadwalPayload) => Promise<void>;
}

function buildInitialValues(
  mode: "create" | "edit",
  mingguList: MingguMitItem[],
  defaultMingguId: number,
  editingSlot: WargaJadwalSlot | null,
): SlotFormValues {
  if (mode === "edit" && editingSlot) {
    return {
      mingguId: editingSlot.mingguId,
      tanggal: editingSlot.tanggal,
      jamMulai: editingSlot.jamMulai,
      jamSelesai: editingSlot.jamSelesai,
      kuotaMaks: String(editingSlot.kuotaMaks),
      lokasiDefault: editingSlot.lokasiDefault ?? "",
      gmapsUrlDefault: editingSlot.gmapsUrlDefault ?? "",
      catatanSlot: editingSlot.catatanSlot ?? "",
    };
  }

  const targetMinggu =
    mingguList.find((m) => m.id === defaultMingguId) ?? mingguList[0];

  return {
    mingguId: targetMinggu?.id ?? defaultMingguId,
    tanggal: getDefaultDateForMinggu(targetMinggu),
    jamMulai: "10:00",
    jamSelesai: "11:00",
    kuotaMaks: "3",
    lokasiDefault: "",
    gmapsUrlDefault: "",
    catatanSlot: "",
  };
}

export function SlotFormModal({
  mode,
  mingguList,
  defaultMingguId,
  editingSlot,
  onClose,
  onSubmitCreate,
  onSubmitEdit,
}: SlotFormModalProps) {
  const [values, setValues] = useState<SlotFormValues>(() =>
    buildInitialValues(mode, mingguList, defaultMingguId, editingSlot),
  );
  const [fieldErrors, setFieldErrors] = useState<SlotFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !submitting) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [submitting, onClose]);

  const selectedMinggu = mingguList.find((m) => m.id === values.mingguId);
  const minKuotaTerisi = mode === "edit" && editingSlot ? editingSlot.terisi : 0;
  const minKuotaInput = Math.max(1, minKuotaTerisi);

  function updateField<K extends keyof SlotFormValues>(
    field: K,
    nextValue: SlotFormValues[K],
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

  function handleMingguChange(nextMingguId: number) {
    const nextMinggu = mingguList.find((m) => m.id === nextMingguId);
    setValues((prev) => {
      let nextTanggal = prev.tanggal;
      if (
        nextMinggu &&
        (!nextTanggal ||
          nextTanggal < nextMinggu.tanggalMulai ||
          nextTanggal > nextMinggu.tanggalSelesai)
      ) {
        nextTanggal = getDefaultDateForMinggu(nextMinggu);
      }
      return { ...prev, mingguId: nextMingguId, tanggal: nextTanggal };
    });
    setFieldErrors((prev) => {
      const copy = { ...prev };
      delete copy.mingguId;
      delete copy.tanggal;
      return copy;
    });
    setFormError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const errors = validateSlotForm(values, {
      minggu: selectedMinggu,
      mode,
      minKuotaTerisi,
    });

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setSubmitting(true);
    setFormError(null);
    setFieldErrors({});

    const kuotaNum = Number(values.kuotaMaks);
    const lokasi = values.lokasiDefault.trim() || null;
    const gmaps = values.gmapsUrlDefault.trim() || null;
    const catatan = values.catatanSlot.trim() || null;

    try {
      if (mode === "create") {
        await onSubmitCreate({
          mingguId: values.mingguId,
          tanggal: values.tanggal.trim(),
          jamMulai: values.jamMulai.trim(),
          jamSelesai: values.jamSelesai.trim(),
          kuotaMaks: kuotaNum,
          lokasiDefault: lokasi,
          gmapsUrlDefault: gmaps,
          catatanSlot: catatan,
        });
      } else if (editingSlot) {
        await onSubmitEdit(editingSlot.id, {
          mingguId: values.mingguId,
          tanggal: values.tanggal.trim(),
          jamMulai: values.jamMulai.trim(),
          jamSelesai: values.jamSelesai.trim(),
          kuotaMaks: kuotaNum,
          lokasiDefault: lokasi,
          gmapsUrlDefault: gmaps,
          catatanSlot: catatan,
        });
      }
      onClose();
    } catch (error) {
      if (isApiError(error)) {
        if (error.errors.length > 0) {
          const mapped: SlotFormErrors = {};
          for (const item of error.errors) {
            if (item.field in values) {
              mapped[item.field as keyof SlotFormValues] = item.message;
            }
          }
          setFieldErrors(mapped);
        }
        setFormError(error.message);
      } else {
        setFormError("Terjadi kesalahan saat menyimpan jadwal slot.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  function inputClass(hasError?: boolean) {
    return `mit-input h-10 w-full px-3 text-sm ${
      hasError ? "!border-[#D9483B]" : ""
    }`;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="slot-form-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1219]/60 p-4 backdrop-blur-[2px]"
      onClick={(event) => {
        if (event.target === event.currentTarget && !submitting) {
          onClose();
        }
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-[560px] flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] text-[var(--ink)] shadow-xl">
        {/* Modal Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-[var(--border)] px-5 py-4">
          <h2
            id="slot-form-modal-title"
            className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--ink)]"
          >
            {mode === "create"
              ? "Tambah Slot Ketersediaan"
              : "Edit Slot Ketersediaan"}
          </h2>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Tutup form slot"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors duration-150 hover:bg-[var(--card-soft)] hover:text-[var(--ink)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Inner Body */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5"
        >
          {formError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-[#F5C0BC] bg-[#FDECEB] px-3.5 py-2.5 text-xs font-medium text-[#B83227] dark:border-[#F06458]/35 dark:bg-[#D9483B]/20 dark:text-[#FF8A80]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {/* Minggu MIT */}
          <div className="space-y-1.5">
            <label
              htmlFor="slot-minggu"
              className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
            >
              Minggu MIT <span className="text-[#D9483B]">*</span>
            </label>
            <select
              id="slot-minggu"
              value={values.mingguId}
              onChange={(e) => handleMingguChange(Number(e.target.value))}
              className={inputClass(Boolean(fieldErrors.mingguId))}
            >
              {mingguList.map((m) => (
                <option key={m.id} value={m.id}>
                  Minggu {m.nomorMinggu} (
                  {formatRentangMinggu(m.tanggalMulai, m.tanggalSelesai)})
                  {m.isActive ? " · Aktif" : ""}
                </option>
              ))}
            </select>
            {fieldErrors.mingguId && (
              <p className="text-xs font-medium text-[#D9483B]">
                {fieldErrors.mingguId}
              </p>
            )}
          </div>

          {/* Tanggal & Kuota */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="slot-tanggal"
                className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
              >
                Tanggal <span className="text-[#D9483B]">*</span>
              </label>
              <input
                id="slot-tanggal"
                type="date"
                value={values.tanggal}
                min={selectedMinggu?.tanggalMulai}
                max={selectedMinggu?.tanggalSelesai}
                onChange={(e) => updateField("tanggal", e.target.value)}
                className={inputClass(Boolean(fieldErrors.tanggal))}
                required
              />
              {selectedMinggu && (
                <p className="font-mono text-[11px] text-[var(--text-secondary)]">
                  Rentang:{" "}
                  {formatRentangMinggu(
                    selectedMinggu.tanggalMulai,
                    selectedMinggu.tanggalSelesai,
                  )}
                </p>
              )}
              {fieldErrors.tanggal && (
                <p className="text-xs font-medium text-[#D9483B]">
                  {fieldErrors.tanggal}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="slot-kuota"
                className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
              >
                Kuota Maksimal <span className="text-[#D9483B]">*</span>
              </label>
              <input
                id="slot-kuota"
                type="number"
                inputMode="numeric"
                min={minKuotaInput}
                step={1}
                value={values.kuotaMaks}
                onChange={(e) => updateField("kuotaMaks", e.target.value)}
                className={inputClass(Boolean(fieldErrors.kuotaMaks))}
                required
              />
              {mode === "edit" && minKuotaTerisi > 0 && (
                <p className="flex items-start gap-1 text-xs font-medium text-[#9A5E08] dark:text-[#F6C86A]">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>
                    Sudah ada {minKuotaTerisi} peserta ACC. Kuota minimal{" "}
                    {minKuotaTerisi}.
                  </span>
                </p>
              )}
              {fieldErrors.kuotaMaks && (
                <p className="text-xs font-medium text-[#D9483B]">
                  {fieldErrors.kuotaMaks}
                </p>
              )}
            </div>
          </div>

          {/* Jam Mulai & Jam Selesai */}
          <div className="grid grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <label
                htmlFor="slot-jam-mulai"
                className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
              >
                Jam Mulai <span className="text-[#D9483B]">*</span>
              </label>
              <input
                id="slot-jam-mulai"
                type="time"
                value={values.jamMulai}
                onChange={(e) => updateField("jamMulai", e.target.value)}
                className={inputClass(Boolean(fieldErrors.jamMulai))}
                required
              />
              {fieldErrors.jamMulai && (
                <p className="text-xs font-medium text-[#D9483B]">
                  {fieldErrors.jamMulai}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="slot-jam-selesai"
                className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
              >
                Jam Selesai <span className="text-[#D9483B]">*</span>
              </label>
              <input
                id="slot-jam-selesai"
                type="time"
                value={values.jamSelesai}
                onChange={(e) => updateField("jamSelesai", e.target.value)}
                className={inputClass(Boolean(fieldErrors.jamSelesai))}
                required
              />
              {fieldErrors.jamSelesai && (
                <p className="text-xs font-medium text-[#D9483B]">
                  {fieldErrors.jamSelesai}
                </p>
              )}
            </div>
          </div>

          {/* Lokasi Default */}
          <div className="space-y-1.5">
            <label
              htmlFor="slot-lokasi"
              className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
            >
              Lokasi Default <span className="font-normal">(Opsional)</span>
            </label>
            <input
              id="slot-lokasi"
              type="text"
              maxLength={255}
              placeholder="Mis. Perpus Pusat lt. 2 meja pojok / Kantin Teknik"
              value={values.lokasiDefault}
              onChange={(e) => updateField("lokasiDefault", e.target.value)}
              className={inputClass(Boolean(fieldErrors.lokasiDefault))}
            />
            {fieldErrors.lokasiDefault && (
              <p className="text-xs font-medium text-[#D9483B]">
                {fieldErrors.lokasiDefault}
              </p>
            )}
          </div>

          {/* Link Google Maps */}
          <div className="space-y-1.5">
            <label
              htmlFor="slot-gmaps"
              className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
            >
              Link Google Maps{" "}
              <span className="font-normal">(Opsional, wajib https://)</span>
            </label>
            <input
              id="slot-gmaps"
              type="url"
              maxLength={500}
              placeholder="https://maps.google.com/?q=..."
              value={values.gmapsUrlDefault}
              onChange={(e) => updateField("gmapsUrlDefault", e.target.value)}
              className={inputClass(Boolean(fieldErrors.gmapsUrlDefault))}
            />
            {fieldErrors.gmapsUrlDefault && (
              <p className="text-xs font-medium text-[#D9483B]">
                {fieldErrors.gmapsUrlDefault}
              </p>
            )}
          </div>

          {/* Catatan Slot */}
          <div className="space-y-1.5">
            <label
              htmlFor="slot-catatan"
              className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
            >
              Catatan <span className="font-normal">(Opsional)</span>
            </label>
            <textarea
              id="slot-catatan"
              rows={3}
              maxLength={1000}
              placeholder="Contoh: Ketemu di meja pojok, bawa buku TTD ya."
              value={values.catatanSlot}
              onChange={(e) => updateField("catatanSlot", e.target.value)}
              className={`mit-input w-full px-3 py-2 text-sm ${
                fieldErrors.catatanSlot ? "!border-[#D9483B]" : ""
              }`}
            />
            {fieldErrors.catatanSlot && (
              <p className="text-xs font-medium text-[#D9483B]">
                {fieldErrors.catatanSlot}
              </p>
            )}
          </div>

          {/* Footer Buttons */}
          <div className="flex items-center justify-end gap-2.5 border-t border-[var(--border)] pt-4">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="cursor-pointer rounded-lg border border-[var(--border)] bg-[var(--card-bg)] px-4 py-2 text-xs font-semibold text-[var(--ink)] transition-colors duration-150 hover:bg-[var(--card-soft)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[var(--brand)] px-4 py-2 text-xs font-semibold text-white transition-colors duration-150 hover:bg-[var(--brand-hover)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>
                {submitting
                  ? "Menyimpan..."
                  : mode === "create"
                    ? "Simpan Slot"
                    : "Simpan Perubahan"}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
