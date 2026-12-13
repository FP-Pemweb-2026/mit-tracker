"use client";

import { useRef, useState, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  PenTool,
  Phone,
  Save,
  ShieldCheck,
  Trash2,
  Users,
} from "lucide-react";
import {
  DigitalSignaturePad,
  type DigitalSignaturePadHandle,
} from "@/components/shared/digital-signature-pad";
import { FolderPageFrame } from "@/components/ui/folder-page-frame";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/context/auth-context";
import { useToast } from "@/context/toast-context";
import { isApiError } from "@/lib/api-client";
import { authApi } from "@/lib/auth-api";
import type { Role } from "@/types/auth";

interface PasswordFieldErrors {
  currentPassword?: string;
  newPassword?: string;
  confirmPassword?: string;
}

const ROLE_PASS_META: Record<Role, { passLabel: string; roleTitle: string }> = {
  MABA: { passLabel: "PARTICIPANT PASS", roleTitle: "Mahasiswa Baru" },
  WARGA: { passLabel: "WARGA PASS", roleTitle: "Warga Departemen" },
  ADMIN: { passLabel: "COMMITTEE PASS", roleTitle: "Panitia / Admin" },
};

function getInitials(nama?: string): string {
  if (!nama) return "MT";
  const parts = nama.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "MT";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

function buildBarcodeBars(seed: string): number[] {
  const source = seed || "5025261042";
  const bars: number[] = [];
  for (let i = 0; i < 28; i += 1) {
    const code = source.charCodeAt(i % source.length);
    const width = ((code + i * 7) % 3) + 1;
    bars.push(width);
  }
  return bars;
}

export default function ProfilPage() {
  const { user, logout, refreshSession } = useAuth();
  const { showToast } = useToast();
  const sigPadRef = useRef<DigitalSignaturePadHandle | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<PasswordFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  // Saved signature states (WARGA)
  const [editingSig, setEditingSig] = useState(false);
  const [hasSigStrokes, setHasSigStrokes] = useState(false);
  const [savingSig, setSavingSig] = useState(false);
  const [sigError, setSigError] = useState<string | null>(null);

  const role: Role = user?.role ?? "MABA";
  const passMeta = ROLE_PASS_META[role];
  const initials = getInitials(user?.nama);
  const barcodeBars = buildBarcodeBars(user?.nimNrp ?? "MIT2026");

  async function handleChangePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving) return;

    const nextErrors: PasswordFieldErrors = {};

    if (!currentPassword) {
      nextErrors.currentPassword = "Password saat ini wajib diisi.";
    }
    if (!newPassword) {
      nextErrors.newPassword = "Password baru wajib diisi.";
    } else if (newPassword.length < 8) {
      nextErrors.newPassword = "Password baru minimal 8 karakter.";
    } else if (currentPassword && newPassword === currentPassword) {
      nextErrors.newPassword = "Password baru tidak boleh sama dengan password saat ini.";
    }
    if (!confirmPassword) {
      nextErrors.confirmPassword = "Konfirmasi password baru wajib diisi.";
    } else if (newPassword !== confirmPassword) {
      nextErrors.confirmPassword = "Konfirmasi password baru tidak cocok.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setFormError(null);
      setFormSuccess(null);
      return;
    }

    setFieldErrors({});
    setFormError(null);
    setFormSuccess(null);
    setIsSaving(true);

    try {
      await authApi.changePassword({
        currentPassword,
        newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setFormSuccess("Password berhasil diperbarui.");
      showToast("Password akun berhasil diubah.", "success");
    } catch (error) {
      if (isApiError(error)) {
        const mapped: PasswordFieldErrors = {};
        for (const item of error.errors) {
          if (item.field === "currentPassword") mapped.currentPassword = item.message;
          if (item.field === "newPassword") mapped.newPassword = item.message;
        }
        if (Object.keys(mapped).length > 0) {
          setFieldErrors(mapped);
        }
        setFormError(error.message);
      } else {
        setFormError("Gagal mengubah password. Coba beberapa saat lagi.");
      }
    } finally {
      setIsSaving(false);
    }
  }

  async function handleLogout() {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await logout();
    } finally {
      setIsLoggingOut(false);
    }
  }

  return (
    <FolderPageFrame title="PROFIL">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.15fr)] items-start">
        {/* LEFT: VECTOR CAMPUS ID-CARD PASS */}
        <section className="space-y-4">
          <div className="relative pt-5">
            {/* Sleek Vector Lanyard Clip & Slot Accent */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-1/2 z-10 flex -translate-x-1/2 flex-col items-center"
            >
              <div className="h-5 w-8 rounded-t-lg border border-[var(--border-strong)] bg-gradient-to-b from-[#6B8AA4] to-[#4A657C] shadow-xs" />
              <div className="-mt-1.5 h-3.5 w-14 rounded-full border border-[var(--border-strong)] bg-[var(--folder-surface)] flex items-center justify-center">
                <div className="h-1.5 w-8 rounded-full bg-[var(--track-bg)]" />
              </div>
            </div>

            {/* ID-Card Main Surface */}
            <div className="vec-card overflow-hidden">
              {/* ID-Card Top Gradient Band */}
              <div
                style={{ background: "var(--topbar-grad)" }}
                className="relative px-5 pt-6 pb-4 text-white"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-serif text-base tracking-tight text-white">
                      MIT &apos;26
                    </span>
                    <span className="h-3.5 w-px bg-white/30" aria-hidden="true" />
                    <span className="font-mono text-[10.5px] font-bold uppercase tracking-[0.14em] text-white/85">
                      {passMeta.passLabel}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/16 border border-white/25 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-white">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#6AE0BE]" />
                    <span>{role}</span>
                  </span>
                </div>
              </div>

              {/* ID-Card Identity Body */}
              <div className="p-5 space-y-5">
                <div className="flex items-center gap-4">
                  {/* Vector Avatar Frame */}
                  <div
                    style={{
                      background: "var(--card-soft-bg)",
                      borderColor: "var(--badge-border)",
                    }}
                    className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border shadow-xs"
                  >
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-[#4D7797] to-[#7CC0E2] font-mono text-lg font-bold text-white shadow-inner">
                      {initials}
                    </div>
                  </div>

                  <div className="min-w-0 space-y-1">
                    <h1 className="truncate text-lg sm:text-xl font-bold tracking-tight text-[var(--text-primary)]">
                      {user?.nama ?? "Pengguna MIT"}
                    </h1>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        style={{
                          background: "var(--sky-pale)",
                          color: "var(--sky-deep)",
                        }}
                        className="rounded-md px-2 py-0.5 font-mono text-xs font-bold tabular-nums"
                      >
                        {user?.nimNrp ?? "-"}
                      </span>
                      <span className="text-xs font-medium text-[var(--text-secondary)]">
                        {passMeta.roleTitle}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Identity Fields from GET /auth/me */}
                <div
                  style={{
                    background: "var(--card-soft-bg)",
                    borderColor: "var(--border-soft)",
                  }}
                  className="rounded-[13px] border p-3.5 space-y-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-2 text-[var(--text-secondary)]">
                      <Mail className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
                      <span>Email</span>
                    </span>
                    <span className="truncate font-medium text-[var(--text-primary)]">
                      {user?.email ?? "-"}
                    </span>
                  </div>

                  <div
                    style={{ borderColor: "var(--divider)" }}
                    className="flex items-center justify-between gap-3 border-t pt-2.5"
                  >
                    <span className="inline-flex items-center gap-2 text-[var(--text-secondary)]">
                      <Phone className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
                      <span>No. Kontak</span>
                    </span>
                    <span className="font-mono text-[11.5px] font-medium text-[var(--text-primary)]">
                      {user?.noKontak?.trim() ? user.noKontak : "Belum diatur"}
                    </span>
                  </div>

                  {(role === "WARGA" || user?.kelompok?.namaKelompok) && (
                    <>
                      <div
                        style={{ borderColor: "var(--divider)" }}
                        className="flex items-center justify-between gap-3 border-t pt-2.5"
                      >
                        <span className="inline-flex items-center gap-2 text-[var(--text-secondary)]">
                          <Users className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
                          <span>Kelompok Warga</span>
                        </span>
                        <span className="font-mono text-[11.5px] font-bold text-[var(--sky-deep)]">
                          {user?.kelompok?.namaKelompok ?? "Belum diatur"}
                        </span>
                      </div>

                      <div
                        style={{ borderColor: "var(--divider)" }}
                        className="flex items-center justify-between gap-3 border-t pt-2.5"
                      >
                        <span className="inline-flex items-center gap-2 text-[var(--text-secondary)]">
                          <GraduationCap className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
                          <span>Angkatan</span>
                        </span>
                        <span className="font-mono text-[11.5px] font-bold text-[var(--text-primary)]">
                          {user?.angkatan ?? "Belum diatur"}
                        </span>
                      </div>
                    </>
                  )}

                  <div
                    style={{ borderColor: "var(--divider)" }}
                    className="flex items-center justify-between gap-3 border-t pt-2.5"
                  >
                    <span className="inline-flex items-center gap-2 text-[var(--text-secondary)]">
                      <ShieldCheck className="h-3.5 w-3.5 text-[var(--done)]" />
                      <span>Status Akun</span>
                    </span>
                    <span
                      style={{ background: "var(--done-soft)", color: "var(--done)" }}
                      className="rounded-full px-2 py-0.5 font-mono text-[10.5px] font-bold"
                    >
                      TERVERIFIKASI
                    </span>
                  </div>
                </div>

                {/* Decorative Geometric Vector Barcode Footer */}
                <div
                  style={{ borderColor: "var(--divider)" }}
                  className="flex items-center justify-between gap-3 border-t border-dashed pt-3.5"
                >
                  <div className="flex h-7 items-stretch gap-[2px] opacity-65" aria-hidden="true">
                    {barcodeBars.map((barWidth, idx) => (
                      <span
                        key={idx}
                        style={{
                          width: `${barWidth}px`,
                          background: "var(--text-secondary)",
                        }}
                        className="rounded-[1px]"
                      />
                    ))}
                  </div>
                  <span className="font-mono text-[10.5px] font-bold uppercase tracking-widest text-[var(--text-muted)]">
                    ID-{user?.nimNrp ?? "MIT26"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Logout Action Card */}
          <button
            type="button"
            disabled={isLoggingOut}
            onClick={() => {
              void handleLogout();
            }}
            style={{ color: "var(--alert)" }}
            className="vec-btn flex w-full items-center justify-center gap-2 px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-wider disabled:opacity-55"
          >
            {isLoggingOut ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Sedang Keluar...</span>
              </>
            ) : (
              <>
                <LogOut className="h-4 w-4" />
                <span>Keluar dari Akun</span>
              </>
            )}
          </button>
        </section>

        {/* RIGHT: CHANGE PASSWORD CARD */}
        <section className="vec-card p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3 border-b border-[var(--divider)] pb-4">
            <div className="space-y-1">
              <span className="vec-badge font-mono text-[11px] font-bold uppercase tracking-wider">
                <KeyRound className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
                <span>KEAMANAN AKUN</span>
              </span>
              <h2 className="pt-1 text-lg font-bold tracking-tight text-[var(--text-primary)]">
                Ganti Password
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Gunakan password baru minimal 8 karakter yang mudah diingat namun aman.
              </p>
            </div>
          </div>

          {formError && (
            <div
              role="alert"
              style={{
                background: "var(--alert-soft)",
                borderColor: "var(--alert)",
                color: "var(--alert)",
              }}
              className="mt-4 flex items-start gap-2.5 rounded-[12px] border px-3.5 py-3 text-xs font-medium leading-relaxed"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {formSuccess && (
            <div
              role="status"
              style={{
                background: "var(--done-soft)",
                borderColor: "var(--done)",
                color: "var(--done)",
              }}
              className="mt-4 flex items-start gap-2.5 rounded-[12px] border px-3.5 py-3 text-xs font-medium leading-relaxed"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{formSuccess}</span>
            </div>
          )}

          <form
            onSubmit={(event) => {
              void handleChangePassword(event);
            }}
            noValidate
            className="mt-5 space-y-4"
          >
            {/* Current Password */}
            <div className="space-y-1.5">
              <label
                htmlFor="current-password"
                className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
              >
                Password Saat Ini
              </label>
              <div className="relative">
                <Input
                  id="current-password"
                  type={showCurrent ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Masukkan password saat ini"
                  value={currentPassword}
                  disabled={isSaving}
                  hasError={Boolean(fieldErrors.currentPassword)}
                  onChange={(event) => {
                    setCurrentPassword(event.target.value);
                    if (fieldErrors.currentPassword) {
                      setFieldErrors((prev) => ({ ...prev, currentPassword: undefined }));
                    }
                  }}
                  className="pr-10"
                />
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setShowCurrent((prev) => !prev)}
                  aria-label={showCurrent ? "Sembunyikan password saat ini" : "Tampilkan password saat ini"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {fieldErrors.currentPassword && (
                <p className="text-xs font-medium text-[var(--alert)]">
                  {fieldErrors.currentPassword}
                </p>
              )}
            </div>

            {/* New Password */}
            <div className="space-y-1.5">
              <label
                htmlFor="new-password"
                className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
              >
                Password Baru
              </label>
              <div className="relative">
                <Input
                  id="new-password"
                  type={showNew ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Minimal 8 karakter"
                  value={newPassword}
                  disabled={isSaving}
                  hasError={Boolean(fieldErrors.newPassword)}
                  onChange={(event) => {
                    setNewPassword(event.target.value);
                    if (fieldErrors.newPassword) {
                      setFieldErrors((prev) => ({ ...prev, newPassword: undefined }));
                    }
                  }}
                  className="pr-10"
                />
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setShowNew((prev) => !prev)}
                  aria-label={showNew ? "Sembunyikan password baru" : "Tampilkan password baru"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {fieldErrors.newPassword && (
                <p className="text-xs font-medium text-[var(--alert)]">
                  {fieldErrors.newPassword}
                </p>
              )}
            </div>

            {/* Confirm New Password */}
            <div className="space-y-1.5">
              <label
                htmlFor="confirm-password"
                className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
              >
                Konfirmasi Password Baru
              </label>
              <div className="relative">
                <Input
                  id="confirm-password"
                  type={showConfirm ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Ulangi password baru"
                  value={confirmPassword}
                  disabled={isSaving}
                  hasError={Boolean(fieldErrors.confirmPassword)}
                  onChange={(event) => {
                    setConfirmPassword(event.target.value);
                    if (fieldErrors.confirmPassword) {
                      setFieldErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                    }
                  }}
                  className="pr-10"
                />
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setShowConfirm((prev) => !prev)}
                  aria-label={showConfirm ? "Sembunyikan konfirmasi password" : "Tampilkan konfirmasi password"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {fieldErrors.confirmPassword && (
                <p className="text-xs font-medium text-[var(--alert)]">
                  {fieldErrors.confirmPassword}
                </p>
              )}
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-[11px] bg-gradient-to-r from-[#4B6982] to-[#73B0D0] px-6 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-[0_8px_20px_-6px_rgba(74,141,179,0.55)] transition-all hover:brightness-105 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Menyimpan...</span>
                  </>
                ) : (
                  <span>Simpan Password Baru</span>
                )}
              </button>
            </div>
          </form>

          {role === "WARGA" && (
            <div
              style={{ borderColor: "var(--divider)" }}
              className="mt-6 space-y-3 border-t pt-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
                    <PenTool className="h-4 w-4 text-[var(--sky-deep)]" />
                    <span>Tanda Tangan Digital Tersimpan (Auto-Save)</span>
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)]">
                    TTD ini otomatis tersimpan saat kamu menandatangani pertemuan pertama dan bisa dipilih langsung dengan 1 klik.
                  </p>
                </div>
              </div>

              {sigError && (
                <div
                  role="alert"
                  style={{
                    background: "var(--alert-soft)",
                    borderColor: "var(--alert)",
                    color: "var(--alert)",
                  }}
                  className="rounded-[10px] border px-3 py-2 text-xs font-medium"
                >
                  {sigError}
                </div>
              )}

              {user?.savedTtdUrl && !editingSig ? (
                <div className="space-y-3">
                  <div className="inline-flex rounded-[12px] border border-[var(--border-soft)] bg-white p-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={user.savedTtdUrl}
                      alt="Tanda tangan digital tersimpan"
                      className="h-24 w-auto object-contain"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={savingSig}
                      onClick={() => {
                        setSigError(null);
                        setHasSigStrokes(false);
                        setEditingSig(true);
                      }}
                      className="vec-btn inline-flex items-center gap-1.5 px-3 py-1.5 font-mono text-[11px] font-bold"
                    >
                      <PenTool className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
                      <span>Ganti TTD</span>
                    </button>
                    <button
                      type="button"
                      disabled={savingSig}
                      onClick={async () => {
                        setSavingSig(true);
                        setSigError(null);
                        try {
                          await authApi.deleteSignature();
                          await refreshSession();
                          showToast("Tanda tangan tersimpan dihapus.", "info");
                        } catch (err) {
                          setSigError(
                            isApiError(err) ? err.message : "Gagal menghapus TTD.",
                          );
                        } finally {
                          setSavingSig(false);
                        }
                      }}
                      style={{ color: "var(--alert)" }}
                      className="vec-btn inline-flex items-center gap-1.5 px-3 py-1.5 font-mono text-[11px] font-bold"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Hapus TTD</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <DigitalSignaturePad
                    ref={sigPadRef}
                    disabled={savingSig}
                    optionalTag="(Auto-Save)"
                    onHasStrokesChange={setHasSigStrokes}
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={savingSig || !hasSigStrokes}
                      onClick={async () => {
                        const dataUrl = sigPadRef.current?.exportPngDataUrl();
                        if (!dataUrl) {
                          setSigError("Silakan gambar tanda tangan terlebih dahulu.");
                          return;
                        }
                        setSavingSig(true);
                        setSigError(null);
                        try {
                          await authApi.saveSignature(dataUrl);
                          await refreshSession();
                          setEditingSig(false);
                          showToast("Tanda tangan default berhasil disimpan.", "success");
                        } catch (err) {
                          setSigError(
                            isApiError(err) ? err.message : "Gagal menyimpan TTD.",
                          );
                        } finally {
                          setSavingSig(false);
                        }
                      }}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] bg-gradient-to-r from-[#4B6982] to-[#73B0D0] px-4 py-2 font-mono text-xs font-bold uppercase text-white disabled:opacity-50"
                    >
                      <Save className="h-3.5 w-3.5" />
                      <span>{savingSig ? "Menyimpan..." : "Simpan TTD Default"}</span>
                    </button>
                    {user?.savedTtdUrl && (
                      <button
                        type="button"
                        disabled={savingSig}
                        onClick={() => setEditingSig(false)}
                        className="vec-btn px-3.5 py-2 font-mono text-xs font-bold"
                      >
                        Batal
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </FolderPageFrame>
  );
}
