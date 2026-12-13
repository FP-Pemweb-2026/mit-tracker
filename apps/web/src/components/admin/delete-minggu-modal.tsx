"use client";

import { useState } from "react";
import { AlertTriangle, Loader2, Trash2 } from "lucide-react";
import { ModalDialog, ModalDialogContent } from "@/components/ui/dialog";
import { isApiError } from "@/lib/api-client";
import { formatRentangMinggu } from "@/lib/admin-minggu-validation";
import type { AdminMingguItem } from "@/types/admin-minggu";

interface DeleteMingguModalProps {
  targetWeek: AdminMingguItem;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirmDelete: (id: number) => Promise<void>;
}

export function DeleteMingguModal({
  targetWeek,
  open,
  onOpenChange,
  onConfirmDelete,
}: DeleteMingguModalProps) {
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isConflict, setIsConflict] = useState(false);

  async function handleConfirm() {
    setSubmitting(true);
    setErrorMessage(null);
    setIsConflict(false);
    try {
      await onConfirmDelete(targetWeek.id);
      onOpenChange(false);
    } catch (error) {
      if (isApiError(error)) {
        setIsConflict(error.status === 409);
        setErrorMessage(error.message);
      } else {
        setErrorMessage("Gagal menghapus periode minggu.");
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
        title="HAPUS PERIODE MINGGU"
        description={`Konfirmasi penghapusan Minggu ${targetWeek.nomorMinggu}`}
        className="max-w-[470px]"
        bodyClassName="space-y-4"
      >
        <div className="flex items-start gap-3">
          <div
            style={{
              background: "var(--alert-soft)",
              color: "var(--alert)",
            }}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px]"
          >
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-bold text-[var(--text-primary)]">
              Hapus Minggu {targetWeek.nomorMinggu}?
            </p>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              Periode minggu yang masih berstatus aktif atau sudah memiliki
              jadwal/permintaan MIT tidak dapat dihapus oleh sistem.
            </p>
          </div>
        </div>

        <div
          style={{
            background: "var(--card-soft-bg)",
            borderColor: "var(--border-soft)",
          }}
          className="space-y-1 rounded-[12px] border p-3.5 text-xs"
        >
          <p className="font-bold text-[var(--text-primary)]">
            Minggu {targetWeek.nomorMinggu}
          </p>
          <p className="font-mono text-[11px] font-semibold text-[var(--sky-deep)]">
            {formatRentangMinggu(
              targetWeek.tanggalMulai,
              targetWeek.tanggalSelesai,
            )}
          </p>
          <p className="text-[var(--text-secondary)]">
            Target minimal: {targetWeek.targetMinWarga} warga
          </p>
        </div>

        {errorMessage && (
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
                  Tidak Dapat Dihapus (409)
                </p>
              )}
              <p className="leading-relaxed">{errorMessage}</p>
            </div>
          </div>
        )}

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
            type="button"
            disabled={submitting}
            onClick={() => void handleConfirm()}
            style={{ background: "var(--alert)", color: "#FFFFFF" }}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-[11px] px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider transition-all hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-55"
          >
            {submitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Trash2 className="h-3.5 w-3.5" />
            )}
            <span>{submitting ? "Menghapus..." : "Ya, Hapus Minggu"}</span>
          </button>
        </div>
      </ModalDialogContent>
    </ModalDialog>
  );
}
