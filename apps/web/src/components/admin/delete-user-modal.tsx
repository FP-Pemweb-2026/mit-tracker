"use client";

import { useState } from "react";
import { AlertTriangle, Loader2, ShieldAlert, Trash2, X } from "lucide-react";
import { isApiError } from "@/lib/api-client";
import type { AdminUserItem } from "@/types/admin-users";

interface DeleteUserModalProps {
  user: AdminUserItem;
  onClose: () => void;
  onConfirmDelete: (id: number, force?: boolean) => Promise<void>;
}

export function DeleteUserModal({
  user,
  onClose,
  onConfirmDelete,
}: DeleteUserModalProps) {
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [forceMode, setForceMode] = useState(false);
  const [historyMessage, setHistoryMessage] = useState<string | null>(null);
  const [acknowledged, setAcknowledged] = useState(false);

  async function handleDelete(force: boolean) {
    if (submitting) return;
    setSubmitting(true);
    setErrorMessage(null);

    try {
      await onConfirmDelete(user.id, force);
      onClose();
    } catch (error) {
      if (isApiError(error) && error.status === 409 && !force) {
        // First attempt blocked: switch to the stronger second warning.
        setForceMode(true);
        setHistoryMessage(error.message);
      } else {
        setErrorMessage(
          isApiError(error)
            ? error.message
            : "Gagal menghapus akun pengguna. Silakan coba lagi.",
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-user-modal-title"
      style={{ background: "var(--modal-backdrop)" }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div className="vec-card flex max-h-[90vh] w-full max-w-[460px] flex-col overflow-hidden">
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
                background: forceMode ? "var(--alert)" : "var(--alert-soft)",
                color: forceMode ? "#FFFFFF" : "var(--alert)",
              }}
              className="flex h-8 w-8 items-center justify-center rounded-[10px]"
            >
              {forceMode ? (
                <ShieldAlert className="h-4 w-4" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
            </div>
            <h2
              id="delete-user-modal-title"
              className="text-base font-bold text-[var(--text-primary)]"
            >
              {forceMode ? "Hapus Paksa Akun" : "Hapus Akun Pengguna"}
            </h2>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Tutup dialog"
            className="vec-btn flex h-8 w-8 items-center justify-center disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto px-5 py-4">
          <div
            style={{
              background: "var(--card-soft-bg)",
              borderColor: "var(--border-strong)",
            }}
            className="space-y-1 rounded-[12px] border p-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[var(--text-primary)]">
                {user.nama}
              </span>
              <span className="vec-badge font-mono text-[10px] font-bold uppercase">
                {user.role}
              </span>
            </div>
            <p className="font-mono text-xs text-[var(--text-secondary)]">
              {user.nimNrp} · {user.email}
            </p>
          </div>

          {!forceMode ? (
            <p className="text-sm text-[var(--text-secondary)]">
              Apakah Anda yakin ingin menghapus akun berikut secara permanen?
            </p>
          ) : (
            <>
              <div
                style={{
                  background: "var(--alert-soft)",
                  borderColor: "var(--alert)",
                  color: "var(--alert)",
                }}
                className="flex items-start gap-2.5 rounded-[12px] border px-3.5 py-3 text-xs font-medium"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="space-y-1">
                  <p className="font-mono text-[10.5px] font-bold uppercase tracking-wider">
                    Peringatan ke-2 · Tindakan Permanen
                  </p>
                  <p className="leading-relaxed">
                    {historyMessage ??
                      "Akun ini masih memiliki riwayat ketersediaan/pertemuan MIT."}
                  </p>
                </div>
              </div>

              <div
                style={{
                  background: "var(--card-soft-bg)",
                  borderColor: "var(--border-soft)",
                }}
                className="space-y-1.5 rounded-[12px] border p-3.5 text-xs text-[var(--text-secondary)]"
              >
                <p className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-primary)]">
                  Yang akan ikut terhapus permanen
                </p>
                <ul className="list-disc space-y-0.5 pl-4 leading-relaxed">
                  <li>Ketersediaan mingguan milik akun ini.</li>
                  <li>Pengajuan/pertemuan MIT yang melibatkan akun ini.</li>
                  <li>
                    Tanda tangan (TTD) miliknya, termasuk di pertemuan bersama
                    maba/warga lain.
                  </li>
                </ul>
                <p className="pt-0.5 text-[var(--alert)]">
                  Data yang terhapus tidak dapat dikembalikan dan dapat
                  mengurangi progres TTD maba/warga terkait.
                </p>
              </div>

              <label className="flex cursor-pointer items-start gap-2 text-xs text-[var(--text-secondary)]">
                <input
                  type="checkbox"
                  checked={acknowledged}
                  disabled={submitting}
                  onChange={(e) => setAcknowledged(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[var(--alert)]"
                />
                <span>
                  Saya mengerti dan setuju data terkait akan ikut terhapus
                  permanen.
                </span>
              </label>
            </>
          )}

          {errorMessage && (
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
              <span>{errorMessage}</span>
            </div>
          )}
        </div>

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

          {!forceMode ? (
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleDelete(false)}
              style={{ background: "var(--alert)", color: "#FFFFFF" }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[11px] px-4 py-2 font-mono text-xs font-bold transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{submitting ? "Memeriksa..." : "Ya, Hapus Akun"}</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting || !acknowledged}
              onClick={() => void handleDelete(true)}
              style={{ background: "var(--alert)", color: "#FFFFFF" }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[11px] px-4 py-2 font-mono text-xs font-bold transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <Trash2 className="h-3.5 w-3.5" />
              <span>
                {submitting ? "Menghapus..." : "Hapus Permanen + Data Terkait"}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
