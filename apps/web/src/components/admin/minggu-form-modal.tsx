"use client";

import { useState, type FormEvent } from "react";
import { AlertTriangle, CalendarRange, Loader2, Save } from "lucide-react";
import { ModalDialog, ModalDialogContent } from "@/components/ui/dialog";
import { isApiError } from "@/lib/api-client";
import {
  formatRentangMinggu,
  getSuggestedNextDateRange,
  getSuggestedNextWeekNumber,
  validateMingguForm,
  type MingguFormErrors,
  type MingguFormValues,
} from "@/lib/admin-minggu-validation";
import type {
  AdminMingguItem,
  CreateAdminMingguPayload,
  UpdateAdminMingguPayload,
} from "@/types/admin-minggu";

interface MingguFormModalProps {
  mode: "create" | "edit";
  open: boolean;
  existingItems: AdminMingguItem[];
  editingItem: AdminMingguItem | null;
  currentActiveWeek: AdminMingguItem | null;
  onOpenChange: (open: boolean) => void;
  onSubmitCreate: (payload: CreateAdminMingguPayload) => Promise<void>;
  onSubmitEdit: (id: number, payload: UpdateAdminMingguPayload) => Promise<void>;
}

function buildInitialValues(
  mode: "create" | "edit",
  existingItems: AdminMingguItem[],
  editingItem: AdminMingguItem | null,
): MingguFormValues {
  if (mode === "edit" && editingItem) {
    return {
      nomorMinggu: String(editingItem.nomorMinggu),
      tanggalMulai: editingItem.tanggalMulai,
      tanggalSelesai: editingItem.tanggalSelesai,
      targetMinWarga: String(editingItem.targetMinWarga),
      isActive: editingItem.isActive,
    };
  }

  const nextNomor = getSuggestedNextWeekNumber(existingItems);
  const nextDates = getSuggestedNextDateRange(existingItems);
  return {
    nomorMinggu: String(nextNomor),
    tanggalMulai: nextDates.tanggalMulai,
    tanggalSelesai: nextDates.tanggalSelesai,
    targetMinWarga: "8",
    isActive: existingItems.length === 0,
  };
}

export function MingguFormModal({
  mode,
  open,
  existingItems,
  editingItem,
  currentActiveWeek,
  onOpenChange,
  onSubmitCreate,
  onSubmitEdit,
}: MingguFormModalProps) {
  const [values, setValues] = useState<MingguFormValues>(() =>
    buildInitialValues(mode, existingItems, editingItem),
  );
  const [fieldErrors, setFieldErrors] = useState<MingguFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isConflictError, setIsConflictError] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const liveDateRangeError =
    values.tanggalMulai.trim() &&
    values.tanggalSelesai.trim() &&
    values.tanggalSelesai.trim() < values.tanggalMulai.trim()
      ? "Tanggal selesai tidak boleh lebih awal dari tanggal mulai."
      : undefined;

  const displayedTanggalSelesaiError =
    fieldErrors.tanggalSelesai ?? liveDateRangeError;

  const willReplaceActiveWeek =
    values.isActive &&
    currentActiveWeek !== null &&
    (mode === "create" || currentActiveWeek.id !== editingItem?.id);

  function updateField<K extends keyof MingguFormValues>(
    field: K,
    nextValue: MingguFormValues[K],
  ) {
    setValues((prev) => ({ ...prev, [field]: nextValue }));
    setFieldErrors((prev) => {
      if (field === "isActive") return prev;
      const copy = { ...prev };
      delete copy[field as keyof MingguFormErrors];
      if (field === "tanggalMulai") {
        delete copy.tanggalSelesai;
      }
      return copy;
    });
    setFormError(null);
    setIsConflictError(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const errors = validateMingguForm(values);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setSubmitting(true);
    setFieldErrors({});
    setFormError(null);
    setIsConflictError(false);

    const payload: CreateAdminMingguPayload = {
      nomorMinggu: Number(values.nomorMinggu),
      tanggalMulai: values.tanggalMulai.trim(),
      tanggalSelesai: values.tanggalSelesai.trim(),
      targetMinWarga: Number(values.targetMinWarga),
      isActive: values.isActive,
    };

    try {
      if (mode === "create") {
        await onSubmitCreate(payload);
      } else if (editingItem) {
        await onSubmitEdit(editingItem.id, payload);
      }
      onOpenChange(false);
    } catch (error) {
      if (isApiError(error)) {
        setIsConflictError(error.status === 409);
        if (error.errors.length > 0) {
          const mapped: MingguFormErrors = {};
          for (const item of error.errors) {
            if (
              item.field === "nomorMinggu" ||
              item.field === "tanggalMulai" ||
              item.field === "tanggalSelesai" ||
              item.field === "targetMinWarga"
            ) {
              mapped[item.field] = item.message;
            }
          }
          setFieldErrors(mapped);
        }
        setFormError(error.message);
      } else {
        setFormError("Terjadi kesalahan saat menyimpan periode minggu.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ModalDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!submitting) onOpenChange(nextOpen);
      }}
    >
      <ModalDialogContent
        title={
          mode === "create"
            ? "TAMBAH PERIODE MINGGU MIT"
            : `EDIT MINGGU ${editingItem?.nomorMinggu ?? ""}`
        }
        description="Atur nomor minggu, rentang tanggal, target minimal warga, dan status aktif."
        className="max-w-[520px]"
        bodyClassName="space-y-4"
      >
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {formError && (
            <div
              role="alert"
              style={{
                background: "var(--alert-soft)",
                borderColor: "var(--alert)",
                color: "var(--alert)",
              }}
              className="flex items-start gap-2.5 rounded-[11px] border px-3.5 py-2.5 text-xs font-medium"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="space-y-0.5">
                {isConflictError && (
                  <p className="font-mono text-[10.5px] font-bold uppercase tracking-wider">
                    Konflik Data (409)
                  </p>
                )}
                <p className="leading-relaxed">{formError}</p>
              </div>
            </div>
          )}

          {/* Nomor Minggu & Target Minimal */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="admin-minggu-nomor"
                className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
              >
                Nomor Minggu <span style={{ color: "var(--alert)" }}>*</span>
              </label>
              <input
                id="admin-minggu-nomor"
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                value={values.nomorMinggu}
                onChange={(e) => updateField("nomorMinggu", e.target.value)}
                style={
                  fieldErrors.nomorMinggu
                    ? { borderColor: "var(--alert)" }
                    : undefined
                }
                className="mit-input h-10 w-full px-3 text-sm font-semibold tabular-nums"
                required
              />
              {fieldErrors.nomorMinggu && (
                <p
                  style={{ color: "var(--alert)" }}
                  className="text-xs font-medium"
                >
                  {fieldErrors.nomorMinggu}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="admin-minggu-target"
                className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
              >
                Target Min. Warga{" "}
                <span style={{ color: "var(--alert)" }}>*</span>
              </label>
              <input
                id="admin-minggu-target"
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                value={values.targetMinWarga}
                onChange={(e) => updateField("targetMinWarga", e.target.value)}
                style={
                  fieldErrors.targetMinWarga
                    ? { borderColor: "var(--alert)" }
                    : undefined
                }
                className="mit-input h-10 w-full px-3 text-sm font-semibold tabular-nums"
                required
              />
              <p className="text-[11px] text-[var(--text-muted)]">
                Default: 8 warga per minggu.
              </p>
              {fieldErrors.targetMinWarga && (
                <p
                  style={{ color: "var(--alert)" }}
                  className="text-xs font-medium"
                >
                  {fieldErrors.targetMinWarga}
                </p>
              )}
            </div>
          </div>

          {/* Rentang Tanggal */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="admin-minggu-mulai"
                className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
              >
                Tanggal Mulai <span style={{ color: "var(--alert)" }}>*</span>
              </label>
              <input
                id="admin-minggu-mulai"
                type="date"
                value={values.tanggalMulai}
                onChange={(e) => updateField("tanggalMulai", e.target.value)}
                style={
                  fieldErrors.tanggalMulai
                    ? { borderColor: "var(--alert)" }
                    : undefined
                }
                className="mit-input h-10 w-full px-3 text-sm"
                required
              />
              {fieldErrors.tanggalMulai && (
                <p
                  style={{ color: "var(--alert)" }}
                  className="text-xs font-medium"
                >
                  {fieldErrors.tanggalMulai}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="admin-minggu-selesai"
                className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
              >
                Tanggal Selesai <span style={{ color: "var(--alert)" }}>*</span>
              </label>
              <input
                id="admin-minggu-selesai"
                type="date"
                value={values.tanggalSelesai}
                min={values.tanggalMulai || undefined}
                onChange={(e) => updateField("tanggalSelesai", e.target.value)}
                style={
                  displayedTanggalSelesaiError
                    ? { borderColor: "var(--alert)" }
                    : undefined
                }
                className="mit-input h-10 w-full px-3 text-sm"
                required
              />
              {displayedTanggalSelesaiError && (
                <p
                  role="alert"
                  style={{ color: "var(--alert)" }}
                  className="text-xs font-medium"
                >
                  {displayedTanggalSelesaiError}
                </p>
              )}
            </div>
          </div>

          {values.tanggalMulai &&
            values.tanggalSelesai &&
            !displayedTanggalSelesaiError && (
              <div
                style={{
                  background: "var(--card-soft-bg)",
                  borderColor: "var(--border-soft)",
                }}
                className="flex items-center gap-2 rounded-[10px] border px-3 py-2 text-xs text-[var(--text-secondary)]"
              >
                <CalendarRange className="h-3.5 w-3.5 shrink-0 text-[var(--sky-deep)]" />
                <span>
                  Rentang periode:{" "}
                  <strong className="text-[var(--text-primary)]">
                    {formatRentangMinggu(
                      values.tanggalMulai,
                      values.tanggalSelesai,
                    )}
                  </strong>
                </span>
              </div>
            )}

          {/* Active Week Toggle */}
          <div
            style={{
              background: "var(--subcard-bg)",
              borderColor: "var(--border-soft)",
            }}
            className="space-y-2 rounded-[12px] border p-3.5"
          >
            <label className="flex cursor-pointer items-start gap-2.5">
              <input
                type="checkbox"
                checked={values.isActive}
                onChange={(e) => updateField("isActive", e.target.checked)}
                className="mt-0.5 h-4 w-4 cursor-pointer accent-[var(--sky-deep)]"
              />
              <div className="space-y-0.5">
                <span className="block text-sm font-semibold text-[var(--text-primary)]">
                  Jadikan sebagai Minggu Aktif
                </span>
                <span className="block text-xs text-[var(--text-secondary)]">
                  Minggu aktif menjadi filter default di dashboard Maba, Warga,
                  dan Admin.
                </span>
              </div>
            </label>

            {willReplaceActiveWeek && currentActiveWeek && (
              <div
                style={{
                  background: "var(--pending-soft)",
                  color: "var(--pending-text)",
                }}
                className="rounded-[9px] px-3 py-2 text-xs font-medium"
              >
                Perhatian: Status aktif{" "}
                <strong>Minggu {currentActiveWeek.nomorMinggu}</strong> akan
                otomatis berpindah ke minggu ini setelah disimpan.
              </div>
            )}
          </div>

          {/* Footer Buttons */}
          <div
            style={{ borderColor: "var(--divider)" }}
            className="flex flex-wrap items-center justify-end gap-2 border-t pt-3.5"
          >
            <button
              type="button"
              disabled={submitting}
              onClick={() => onOpenChange(false)}
              className="vec-btn px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider disabled:cursor-not-allowed disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting || Boolean(liveDateRangeError)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[11px] bg-gradient-to-r from-[#4B6982] to-[#73B0D0] px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-[0_8px_18px_-6px_rgba(74,141,179,0.5)] transition-all hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>
                {submitting
                  ? "Menyimpan..."
                  : mode === "create"
                    ? "Simpan Periode"
                    : "Simpan Perubahan"}
              </span>
            </button>
          </div>
        </form>
      </ModalDialogContent>
    </ModalDialog>
  );
}
