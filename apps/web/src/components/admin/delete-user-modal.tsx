"use client";

import { useState } from "react";
import { AlertTriangle, Loader2, Trash2, X } from "lucide-react";
import { isApiError } from "@/lib/api-client";
import type { AdminUserItem } from "@/types/admin-users";

interface DeleteUserModalProps {
  user: AdminUserItem;
  onClose: () => void;
  onConfirmDelete: (id: number) => Promise<void>;
}

export function DeleteUserModal({
  user,
  onClose,
  onConfirmDelete,
}: DeleteUserModalProps) {
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleDelete() {
    if (submitting) return;
    setSubmitting(true);
    setErrorMessage(null);

    try {
      await onConfirmDelete(user.id);
      onClose();
    } catch (error) {
      const msg = isApiError(error)
        ? error.message
        : "Gagal menghapus akun pengguna. Silakan coba lagi.";
      setErrorMessage(msg);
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
      <div className="vec-card flex max-h-[90vh] w-full max-w-[440px] flex-col overflow-hidden">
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
                background: "var(--alert-soft)",
                color: "var(--alert)",
              }}
              className="flex h-8 w-8 items-center justify-center rounded-[10px]"
            >
              <Trash2 className="h-4 w-4" />
            </div>
            <h2
              id="delete-user-modal-title"
              className="text-base font-bold text-[var(--text-primary)]"
            >
              Hapus Akun Pengguna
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
          <p className="text-sm text-[var(--text-secondary)]">
            Apakah Anda yakin ingin menghapus akun berikut secara permanen?
          </p>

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
          <button
            type="button"
            disabled={submitting}
            onClick={handleDelete}
            style={{
              background: "var(--alert)",
              color: "#FFFFFF",
            }}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-[11px] px-4 py-2 font-mono text-xs font-bold transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>{submitting ? "Menghapus..." : "Ya, Hapus Akun"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
