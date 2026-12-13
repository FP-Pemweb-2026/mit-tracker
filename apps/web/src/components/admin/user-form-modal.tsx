"use client";

import { useState, type FormEvent } from "react";
import { AlertTriangle, Eye, EyeOff, Loader2, UserPlus, UserCog, X } from "lucide-react";
import { isApiError } from "@/lib/api-client";
import {
  validateUserForm,
  type UserFormErrors,
  type UserFormValues,
} from "@/lib/admin-users-validation";
import type {
  AdminUserItem,
  AdminUserKelompokRef,
  AdminUserRole,
  CreateAdminUserPayload,
  UpdateAdminUserPayload,
} from "@/types/admin-users";

interface UserFormModalProps {
  mode: "create" | "edit";
  initialUser: AdminUserItem | null;
  kelompokOptions: AdminUserKelompokRef[];
  onClose: () => void;
  onSubmitCreate: (payload: CreateAdminUserPayload) => Promise<void>;
  onSubmitEdit: (id: number, payload: UpdateAdminUserPayload) => Promise<void>;
}

const ROLE_OPTIONS: Array<{ value: AdminUserRole; label: string }> = [
  { value: "MABA", label: "Maba (Mahasiswa Baru)" },
  { value: "WARGA", label: "Warga (Mentor)" },
  { value: "ADMIN", label: "Admin" },
];

export function UserFormModal({
  mode,
  initialUser,
  kelompokOptions,
  onClose,
  onSubmitCreate,
  onSubmitEdit,
}: UserFormModalProps) {
  const [values, setValues] = useState<UserFormValues>(() => ({
    nimNrp: initialUser?.nimNrp ?? "",
    nama: initialUser?.nama ?? "",
    email: initialUser?.email ?? "",
    password: "",
    role: initialUser?.role ?? "MABA",
    angkatan:
      initialUser?.role === "WARGA" && initialUser.angkatan !== null
        ? String(initialUser.angkatan)
        : "",
    kelompokId:
      initialUser?.role === "WARGA" && initialUser.kelompokId !== null
        ? String(initialUser.kelompokId)
        : "",
    noKontak: initialUser?.noKontak ?? "",
  }));

  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<UserFormErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isWargaRole = values.role === "WARGA";

  function handleFieldChange<K extends keyof UserFormValues>(
    field: K,
    value: UserFormValues[K],
  ) {
    setValues((prev) => {
      const next = { ...prev, [field]: value };
      // Reset kelompokId whenever role changes away from WARGA
      if (field === "role" && value !== "WARGA") {
        next.kelompokId = "";
        next.angkatan = "";
      }
      return next;
    });
    setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    setServerError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const clientErrors = validateUserForm(values, mode);
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      return;
    }

    setSubmitting(true);
    setServerError(null);

    const parsedKelompokId =
      values.role === "WARGA" && values.kelompokId.trim() !== ""
        ? Number(values.kelompokId)
        : null;
    const parsedAngkatan =
      values.role === "WARGA" && values.angkatan.trim() !== ""
        ? Number(values.angkatan.trim())
        : null;
    const normalizedNoKontak = values.noKontak.trim() || null;

    try {
      if (mode === "create") {
        await onSubmitCreate({
          nimNrp: values.nimNrp.trim(),
          nama: values.nama.trim(),
          email: values.email.trim().toLowerCase(),
          password: values.password,
          role: values.role,
          angkatan: parsedAngkatan,
          kelompokId: parsedKelompokId,
          noKontak: normalizedNoKontak,
        });
      } else if (initialUser) {
        const payload: UpdateAdminUserPayload = {
          nimNrp: values.nimNrp.trim(),
          nama: values.nama.trim(),
          email: values.email.trim().toLowerCase(),
          role: values.role,
          angkatan: parsedAngkatan,
          kelompokId: parsedKelompokId,
          noKontak: normalizedNoKontak,
        };
        if (values.password.length > 0) {
          payload.password = values.password;
        }
        await onSubmitEdit(initialUser.id, payload);
      }
      onClose();
    } catch (error) {
      if (isApiError(error)) {
        const nextFieldErrors: UserFormErrors = {};
        for (const item of error.errors) {
          if (
            item.field === "nimNrp" ||
            item.field === "nama" ||
            item.field === "email" ||
            item.field === "password" ||
            item.field === "role" ||
            item.field === "angkatan" ||
            item.field === "kelompokId" ||
            item.field === "noKontak"
          ) {
            nextFieldErrors[item.field] = item.message;
          }
        }
        if (Object.keys(nextFieldErrors).length > 0) {
          setFieldErrors(nextFieldErrors);
        }
        setServerError(error.message);
      } else {
        setServerError("Gagal menyimpan data akun. Silakan coba lagi.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="user-form-modal-title"
      style={{ background: "var(--modal-backdrop)" }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div className="vec-card flex max-h-[90vh] w-full max-w-[540px] flex-col overflow-hidden">
        {/* Modal Header */}
        <div
          style={{
            background: "var(--card-soft-bg)",
            borderColor: "var(--divider)",
          }}
          className="flex shrink-0 items-center justify-between gap-3 border-b px-5 py-3.5"
        >
          <div className="flex items-center gap-2.5">
            <div
              style={{
                background: "var(--sky-pale)",
                color: "var(--sky-deep)",
              }}
              className="flex h-8 w-8 items-center justify-center rounded-[10px]"
            >
              {mode === "create" ? (
                <UserPlus className="h-4 w-4" />
              ) : (
                <UserCog className="h-4 w-4" />
              )}
            </div>
            <div>
              <h2
                id="user-form-modal-title"
                className="text-base font-bold text-[var(--text-primary)]"
              >
                {mode === "create" ? "Tambah Akun Peserta" : "Edit Akun Peserta"}
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                {mode === "create"
                  ? "Buat akun baru untuk Admin, Warga, atau Maba."
                  : `Perbarui data akun ${initialUser?.nama ?? ""}.`}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Tutup modal"
            className="vec-btn flex h-8 w-8 items-center justify-center disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <form
          onSubmit={handleSubmit}
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          <div className="space-y-4 overflow-y-auto px-5 py-4">
            {serverError && (
              <div
                role="alert"
                style={{
                  background: "var(--alert-soft)",
                  color: "var(--alert)",
                  borderColor: "var(--alert)",
                }}
                className="flex items-start gap-2.5 rounded-[12px] border px-3.5 py-2.5 text-xs font-medium"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{serverError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {/* NIM / NRP */}
              <div className="space-y-1">
                <label
                  htmlFor="user-nim-nrp"
                  className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
                >
                  NIM / NRP <span style={{ color: "var(--alert)" }}>*</span>
                </label>
                <input
                  id="user-nim-nrp"
                  type="text"
                  value={values.nimNrp}
                  onChange={(e) => handleFieldChange("nimNrp", e.target.value)}
                  placeholder="Contoh: 5027251001"
                  disabled={submitting}
                  className="mit-input h-10 w-full px-3 font-mono text-sm"
                />
                {fieldErrors.nimNrp && (
                  <p
                    className="text-xs font-medium"
                    style={{ color: "var(--alert)" }}
                  >
                    {fieldErrors.nimNrp}
                  </p>
                )}
              </div>

              {/* Role */}
              <div className="space-y-1">
                <label
                  htmlFor="user-role"
                  className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
                >
                  Role <span style={{ color: "var(--alert)" }}>*</span>
                </label>
                <select
                  id="user-role"
                  value={values.role}
                  onChange={(e) =>
                    handleFieldChange("role", e.target.value as AdminUserRole)
                  }
                  disabled={submitting}
                  className="mit-input h-10 w-full px-3 text-sm"
                >
                  {ROLE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                {fieldErrors.role && (
                  <p
                    className="text-xs font-medium"
                    style={{ color: "var(--alert)" }}
                  >
                    {fieldErrors.role}
                  </p>
                )}
              </div>
            </div>

            {/* Nama Lengkap */}
            <div className="space-y-1">
              <label
                htmlFor="user-nama"
                className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
              >
                Nama Lengkap <span style={{ color: "var(--alert)" }}>*</span>
              </label>
              <input
                id="user-nama"
                type="text"
                value={values.nama}
                onChange={(e) => handleFieldChange("nama", e.target.value)}
                placeholder="Nama lengkap peserta"
                disabled={submitting}
                className="mit-input h-10 w-full px-3 text-sm"
              />
              {fieldErrors.nama && (
                <p
                  className="text-xs font-medium"
                  style={{ color: "var(--alert)" }}
                >
                  {fieldErrors.nama}
                </p>
              )}
            </div>

            {/* Email */}
            <div className="space-y-1">
              <label
                htmlFor="user-email"
                className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
              >
                Email <span style={{ color: "var(--alert)" }}>*</span>
              </label>
              <input
                id="user-email"
                type="email"
                value={values.email}
                onChange={(e) => handleFieldChange("email", e.target.value)}
                placeholder="nama@its.ac.id"
                disabled={submitting}
                className="mit-input h-10 w-full px-3 text-sm"
              />
              {fieldErrors.email && (
                <p
                  className="text-xs font-medium"
                  style={{ color: "var(--alert)" }}
                >
                  {fieldErrors.email}
                </p>
              )}
            </div>

            {/* Angkatan & Kelompok Warga — ONLY visible & active when role === "WARGA" */}
            {isWargaRole && (
              <div
                style={{
                  background: "var(--card-soft-bg)",
                  borderColor: "var(--border-strong)",
                }}
                className="grid grid-cols-1 gap-3 rounded-[12px] border border-dashed p-3.5 sm:grid-cols-2"
              >
                <div className="space-y-1.5">
                  <label
                    htmlFor="user-angkatan"
                    className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
                  >
                    Angkatan Warga
                  </label>
                  <input
                    id="user-angkatan"
                    type="number"
                    min={2015}
                    max={2035}
                    value={values.angkatan}
                    onChange={(e) =>
                      handleFieldChange("angkatan", e.target.value)
                    }
                    placeholder="Otomatis dari NRP (mis. 2024)"
                    disabled={submitting}
                    className="mit-input h-10 w-full px-3 text-sm tabular-nums"
                  />
                  {fieldErrors.angkatan ? (
                    <p className="text-xs font-medium" style={{ color: "var(--alert)" }}>
                      {fieldErrors.angkatan}
                    </p>
                  ) : (
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Kosongkan untuk deteksi otomatis dari digit 5–6 NRP.
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="user-kelompok"
                    className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
                  >
                    Kelompok Warga
                  </label>
                  <select
                    id="user-kelompok"
                    value={values.kelompokId}
                    onChange={(e) =>
                      handleFieldChange("kelompokId", e.target.value)
                    }
                    disabled={submitting}
                    className="mit-input h-10 w-full px-3 text-sm"
                  >
                    <option value="">Belum Diatur / Tanpa Kelompok</option>
                    {kelompokOptions.map((k) => (
                      <option key={k.id} value={String(k.id)}>
                        {k.namaKelompok}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.kelompokId ? (
                    <p
                      className="text-xs font-medium"
                      style={{ color: "var(--alert)" }}
                    >
                      {fieldErrors.kelompokId}
                    </p>
                  ) : (
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Grup MIT warga (lintas angkatan).
                    </p>
                  )}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {/* Password */}
              <div className="space-y-1">
                <label
                  htmlFor="user-password"
                  className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
                >
                  Password{" "}
                  {mode === "create" ? (
                    <span style={{ color: "var(--alert)" }}>*</span>
                  ) : (
                    <span className="font-normal lowercase text-[var(--text-muted)]">
                      (opsional)
                    </span>
                  )}
                </label>
                <div className="relative">
                  <input
                    id="user-password"
                    type={showPassword ? "text" : "password"}
                    value={values.password}
                    onChange={(e) =>
                      handleFieldChange("password", e.target.value)
                    }
                    placeholder={
                      mode === "create"
                        ? "Minimal 8 karakter"
                        : "Kosongkan jika tetap"
                    }
                    disabled={submitting}
                    className="mit-input h-10 w-full pr-10 pl-3 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword
                        ? "Sembunyikan password"
                        : "Tampilkan password"
                    }
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {fieldErrors.password && (
                  <p
                    className="text-xs font-medium"
                    style={{ color: "var(--alert)" }}
                  >
                    {fieldErrors.password}
                  </p>
                )}
              </div>

              {/* No. Kontak */}
              <div className="space-y-1">
                <label
                  htmlFor="user-kontak"
                  className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
                >
                  No. Kontak{" "}
                  <span className="font-normal lowercase text-[var(--text-muted)]">
                    (opsional)
                  </span>
                </label>
                <input
                  id="user-kontak"
                  type="text"
                  value={values.noKontak}
                  onChange={(e) =>
                    handleFieldChange("noKontak", e.target.value)
                  }
                  placeholder="Contoh: 081234567890"
                  disabled={submitting}
                  className="mit-input h-10 w-full px-3 font-mono text-sm"
                />
                {fieldErrors.noKontak && (
                  <p
                    className="text-xs font-medium"
                    style={{ color: "var(--alert)" }}
                  >
                    {fieldErrors.noKontak}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div
            style={{
              background: "var(--card-soft-bg)",
              borderColor: "var(--divider)",
            }}
            className="flex shrink-0 items-center justify-end gap-2 border-t px-5 py-3.5"
          >
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="vec-btn px-4 py-2 font-mono text-xs font-bold disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[11px] bg-gradient-to-r from-[#4B6982] to-[#73B0D0] px-4 py-2 font-mono text-xs font-bold text-white shadow-[0_8px_18px_-6px_rgba(74,141,179,0.5)] transition-all hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>
                {submitting
                  ? "Menyimpan..."
                  : mode === "create"
                    ? "Simpan Akun"
                    : "Simpan Perubahan"}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
