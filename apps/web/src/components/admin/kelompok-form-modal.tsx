"use client";

import { useState, type FormEvent } from "react";
import { AlertTriangle, Loader2, Save } from "lucide-react";
import { ModalDialog, ModalDialogContent } from "@/components/ui/dialog";
import {
  validateKelompokForm,
  type KelompokFormErrors,
  type KelompokFormValues,
} from "@/lib/admin-kelompok-validation";
import { isApiError } from "@/lib/api-client";
import type {
  AdminKelompokItem,
  CreateAdminKelompokPayload,
  UpdateAdminKelompokPayload,
} from "@/types/admin-kelompok";

interface KelompokFormModalProps {
  mode: "create" | "edit";
  open: boolean;
  editingItem: AdminKelompokItem | null;
  onOpenChange: (open: boolean) => void;
  onSubmitCreate: (payload: CreateAdminKelompokPayload) => Promise<void>;
  onSubmitEdit: (
    id: number,
    payload: UpdateAdminKelompokPayload,
  ) => Promise<void>;
}

function buildInitialValues(
  mode: "create" | "edit",
  editingItem: AdminKelompokItem | null,
): KelompokFormValues {
  if (mode === "edit" && editingItem) {
    return {
      namaKelompok: editingItem.namaKelompok,
      deskripsi: editingItem.deskripsi ?? "",
      picUserId: editingItem.picUserId ? String(editingItem.picUserId) : "",
      kontakPic: editingItem.kontakPic ?? "",
      rules: editingItem.rules ?? "",
    };
  }

  return {
    namaKelompok: "",
    deskripsi: "",
    picUserId: "",
    kontakPic: "",
    rules: "",
  };
}

export function KelompokFormModal({
  mode,
  open,
  editingItem,
  onOpenChange,
  onSubmitCreate,
  onSubmitEdit,
}: KelompokFormModalProps) {
  const [values, setValues] = useState<KelompokFormValues>(() =>
    buildInitialValues(mode, editingItem),
  );
  const [fieldErrors, setFieldErrors] = useState<KelompokFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isConflict, setIsConflict] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const memberOptions = editingItem?.anggota ?? [];

  function updateField<K extends keyof KelompokFormValues>(
    field: K,
    nextValue: KelompokFormValues[K],
  ) {
    setValues((prev) => ({ ...prev, [field]: nextValue }));
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const copy = { ...prev };
      delete copy[field];
      return copy;
    });
    setFormError(null);
    setIsConflict(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const errors = validateKelompokForm(values);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setSubmitting(true);
    setFieldErrors({});
    setFormError(null);
    setIsConflict(false);

    const deskripsiTrimmed = values.deskripsi.trim();
    const kontakTrimmed = values.kontakPic.trim();
    const rulesTrimmed = values.rules.trim();
    const parsedPicId =
      values.picUserId.trim() !== "" ? Number(values.picUserId) : null;

    const payload: CreateAdminKelompokPayload = {
      namaKelompok: values.namaKelompok.trim(),
      deskripsi: deskripsiTrimmed || null,
      picUserId: parsedPicId,
      kontakPic: kontakTrimmed || null,
      rules: rulesTrimmed || null,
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
        setIsConflict(error.status === 409);
        if (error.errors.length > 0) {
          const mapped: KelompokFormErrors = {};
          for (const item of error.errors) {
            if (item.field in values) {
              mapped[item.field as keyof KelompokFormValues] = item.message;
            }
          }
          setFieldErrors(mapped);
        }
        setFormError(error.message);
      } else {
        setFormError("Terjadi kesalahan saat menyimpan kelompok warga.");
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
            ? "TAMBAH KELOMPOK WARGA"
            : `EDIT KELOMPOK · ${editingItem?.namaKelompok ?? ""}`
        }
        description="Kelompok warga lintas angkatan beserta PIC, kontak PIC, dan rules kelompok."
        className="max-w-[540px]"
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
                {isConflict && (
                  <p className="font-mono text-[10.5px] font-bold uppercase tracking-wider">
                    Konflik Data (409)
                  </p>
                )}
                <p className="leading-relaxed">{formError}</p>
              </div>
            </div>
          )}

          {/* Nama Kelompok */}
          <div className="space-y-1.5">
            <label
              htmlFor="admin-kelompok-nama"
              className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
            >
              Nama Kelompok <span style={{ color: "var(--alert)" }}>*</span>
            </label>
            <input
              id="admin-kelompok-nama"
              type="text"
              maxLength={100}
              placeholder="Mis. Kelompok 1 / Kelompok A"
              value={values.namaKelompok}
              onChange={(e) => updateField("namaKelompok", e.target.value)}
              style={
                fieldErrors.namaKelompok
                  ? { borderColor: "var(--alert)" }
                  : undefined
              }
              className="mit-input h-10 w-full px-3 text-sm font-medium"
              required
            />
            {fieldErrors.namaKelompok && (
              <p style={{ color: "var(--alert)" }} className="text-xs font-medium">
                {fieldErrors.namaKelompok}
              </p>
            )}
          </div>

          {/* PIC & Kontak PIC */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="admin-kelompok-pic"
                className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
              >
                PIC Kelompok{" "}
                <span className="font-normal text-[var(--text-muted)]">
                  (Opsional)
                </span>
              </label>
              <select
                id="admin-kelompok-pic"
                value={values.picUserId}
                onChange={(e) => updateField("picUserId", e.target.value)}
                disabled={mode === "create" || memberOptions.length === 0}
                className="mit-input h-10 w-full px-3 text-sm disabled:opacity-60"
              >
                <option value="">
                  {mode === "create"
                    ? "Atur warga setelah dibuat"
                    : memberOptions.length === 0
                      ? "Belum ada anggota"
                      : "Pilih PIC kelompok"}
                </option>
                {memberOptions.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nama} {m.angkatan ? `(${m.angkatan})` : ""}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="admin-kelompok-kontak"
                className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
              >
                Kontak PIC{" "}
                <span className="font-normal text-[var(--text-muted)]">
                  (Opsional)
                </span>
              </label>
              <input
                id="admin-kelompok-kontak"
                type="text"
                maxLength={120}
                placeholder="Mis. wa.me/628123456789 (Andi)"
                value={values.kontakPic}
                onChange={(e) => updateField("kontakPic", e.target.value)}
                className="mit-input h-10 w-full px-3 text-sm"
              />
            </div>
          </div>

          {/* Rules Kelompok */}
          <div className="space-y-1.5">
            <label
              htmlFor="admin-kelompok-rules"
              className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
            >
              Rules Khusus Kelompok{" "}
              <span className="font-normal text-[var(--text-muted)]">
                (Opsional)
              </span>
            </label>
            <textarea
              id="admin-kelompok-rules"
              rows={3}
              maxLength={3000}
              placeholder="Mis. 1. Weekdays setelah kuliah selesai&#10;2. Tidak merokok/ngevape&#10;3. Siapkan topik obrolan"
              value={values.rules}
              onChange={(e) => updateField("rules", e.target.value)}
              className="mit-input w-full px-3 py-2 text-sm"
            />
          </div>

          {/* Deskripsi */}
          <div className="space-y-1.5">
            <label
              htmlFor="admin-kelompok-deskripsi"
              className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
            >
              Deskripsi{" "}
              <span className="font-normal text-[var(--text-muted)]">
                (Opsional)
              </span>
            </label>
            <textarea
              id="admin-kelompok-deskripsi"
              rows={2}
              maxLength={500}
              placeholder="Mis. Kelompok warga lintas angkatan"
              value={values.deskripsi}
              onChange={(e) => updateField("deskripsi", e.target.value)}
              className="mit-input w-full px-3 py-2 text-sm"
            />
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
              disabled={submitting}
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
                    ? "Simpan Kelompok"
                    : "Simpan Perubahan"}
              </span>
            </button>
          </div>
        </form>
      </ModalDialogContent>
    </ModalDialog>
  );
}
