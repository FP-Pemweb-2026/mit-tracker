"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Moon,
  Sun,
  UserRound,
} from "lucide-react";
import { GuestOnlyRoute } from "@/components/auth/route-guard";
import { MitLogo } from "@/components/brand/mit-logo";
import { TypingTrackerBadge } from "@/components/layout/typing-tracker-badge";
import { CelestialBackdrop } from "@/components/ui/celestial-backdrop";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/context/auth-context";
import { useTheme } from "@/context/theme-context";
import { useToast } from "@/context/toast-context";
import { isApiError } from "@/lib/api-client";
import { getRoleHomePath } from "@/types/auth";

interface LoginFieldErrors {
  identifier?: string;
  password?: string;
}

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { showToast } = useToast();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;

    const trimmedIdentifier = identifier.trim();
    const nextErrors: LoginFieldErrors = {};

    if (!trimmedIdentifier) {
      nextErrors.identifier = "NIM/NRP atau email wajib diisi.";
    }
    if (!password) {
      nextErrors.password = "Password wajib diisi.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setFormError(null);
      return;
    }

    setFieldErrors({});
    setFormError(null);
    setIsSubmitting(true);

    try {
      const user = await login({
        identifier: trimmedIdentifier,
        password,
      });
      showToast(`Selamat datang kembali, ${user.nama}.`, "success");
      router.replace(getRoleHomePath(user.role));
    } catch (error) {
      if (isApiError(error)) {
        const mappedErrors: LoginFieldErrors = {};
        for (const item of error.errors) {
          if (item.field === "identifier" || item.field === "email" || item.field === "nimNrp") {
            mappedErrors.identifier = item.message;
          } else if (item.field === "password") {
            mappedErrors.password = item.message;
          }
        }
        if (Object.keys(mappedErrors).length > 0) {
          setFieldErrors(mappedErrors);
        }
        setFormError(error.message);
      } else {
        setFormError("Gagal masuk. Periksa koneksi jaringan Anda lalu coba lagi.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <GuestOnlyRoute>
      <main className="relative flex min-h-screen flex-col items-center justify-center px-4 py-6 sm:px-6 sm:py-10">
        <div className="vec-card w-full max-w-[920px] overflow-hidden grid grid-cols-1 md:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
          {/* LEFT / TOP: VECTOR CELESTIAL HERO PANEL */}
          <section className="relative flex min-h-[220px] flex-col justify-between overflow-hidden p-5 sm:p-8 md:min-h-[480px] border-b md:border-b-0 md:border-r border-[var(--border-soft)]">
            <CelestialBackdrop />

            <div className="relative z-10 flex items-center justify-between gap-2.5">
              <span
                style={{ background: "var(--topbar-grad)" }}
                className="inline-flex items-center gap-2 rounded-full pl-1.5 pr-3.5 py-1.5 shadow-sm"
              >
                <MitLogo variant="glass" size={26} />
                <span className="text-base font-bold leading-none tracking-tight text-white">
                  MIT
                </span>
                <TypingTrackerBadge className="h-[22px] min-w-[74px] text-[10px]" />
              </span>

              <button
                type="button"
                onClick={toggleTheme}
                aria-label={isDark ? "Ubah ke Day Mode" : "Ubah ke Moonlight Mode"}
                title={isDark ? "Ubah ke Day Mode" : "Ubah ke Moonlight Mode"}
                className="vec-btn inline-flex h-9 w-9 shrink-0 items-center justify-center"
              >
                {isDark ? (
                  <Sun className="h-4 w-4 text-[var(--sky-deep)]" />
                ) : (
                  <Moon className="h-4 w-4 text-[var(--sky-deep)]" />
                )}
              </button>
            </div>

            <div className="relative z-10 mt-8 md:mt-0 space-y-3">
              <span className="vec-badge font-mono text-[11px] font-bold uppercase tracking-wider">
                <span>MENTORING IT · 2026</span>
              </span>
              <h1 className="text-2xl sm:text-3xl font-bold leading-tight tracking-tight text-[var(--text-primary)]">
                Pantau progres &amp; jadwal MIT tanpa ribet.
              </h1>
              <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                Satu ruang kerja untuk Mahasiswa Baru, Warga, dan Panitia mengelola jadwal ketersediaan, pengajuan, dan tanda tangan sah secara real-time.
              </p>
            </div>

            <div className="relative z-10 mt-6 hidden md:flex items-center gap-2 font-mono text-[11px] text-[var(--text-muted)]">
              <span className="h-2 w-2 rounded-full bg-[var(--done)]" />
              <span>Akses otomatis diarahkan sesuai peran akun Anda</span>
            </div>
          </section>

          {/* RIGHT / BOTTOM: CLEAN LOGIN FORM */}
          <section className="flex flex-col justify-center bg-[var(--card-bg)] p-6 sm:p-8">
            <div className="space-y-1.5">
              <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--sky-deep)]">
                AUTENTIKASI AKUN
              </p>
              <h2 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
                Masuk ke MIT Tracker
              </h2>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
                Gunakan NIM/NRP atau email yang terdaftar untuk melanjutkan.
              </p>
            </div>

            {formError && (
              <div
                role="alert"
                style={{
                  background: "var(--alert-soft)",
                  borderColor: "var(--alert)",
                  color: "var(--alert)",
                }}
                className="mt-5 flex items-start gap-2.5 rounded-[12px] border px-3.5 py-3 text-xs font-medium leading-relaxed"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form
              onSubmit={(event) => {
                void handleSubmit(event);
              }}
              noValidate
              className="mt-6 space-y-4"
            >
              <div className="space-y-1.5">
                <label
                  htmlFor="login-identifier"
                  className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
                >
                  NIM / NRP atau Email
                </label>
                <div className="relative">
                  <UserRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                  <Input
                    id="login-identifier"
                    name="identifier"
                    type="text"
                    autoComplete="username"
                    placeholder="Contoh: 5025251001 atau nama@mit.local"
                    value={identifier}
                    disabled={isSubmitting}
                    hasError={Boolean(fieldErrors.identifier)}
                    onChange={(event) => {
                      setIdentifier(event.target.value);
                      if (fieldErrors.identifier) {
                        setFieldErrors((prev) => ({ ...prev, identifier: undefined }));
                      }
                    }}
                    className="pl-9"
                  />
                </div>
                {fieldErrors.identifier && (
                  <p className="text-xs font-medium text-[var(--alert)]">
                    {fieldErrors.identifier}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="login-password"
                  className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                  <Input
                    id="login-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Masukkan password Anda"
                    value={password}
                    disabled={isSubmitting}
                    hasError={Boolean(fieldErrors.password)}
                    onChange={(event) => {
                      setPassword(event.target.value);
                      if (fieldErrors.password) {
                        setFieldErrors((prev) => ({ ...prev, password: undefined }));
                      }
                    }}
                    className="pl-9 pr-10"
                  />
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {fieldErrors.password && (
                  <p className="text-xs font-medium text-[var(--alert)]">
                    {fieldErrors.password}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-[11px] bg-gradient-to-r from-[#4B6982] to-[#73B0D0] px-4 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-[0_8px_20px_-6px_rgba(74,141,179,0.55)] transition-all hover:brightness-105 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Memproses...</span>
                  </>
                ) : (
                  <span>Masuk</span>
                )}
              </button>
            </form>
          </section>
        </div>
      </main>
    </GuestOnlyRoute>
  );
}
