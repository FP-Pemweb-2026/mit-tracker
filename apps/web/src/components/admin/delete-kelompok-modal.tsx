"use client";

import { useState } from "react";
import { AlertTriangle, Loader2, Trash2, Users } from "lucide-react";
import { ModalDialog, ModalDialogContent } from "@/components/ui/dialog";
import { isApiError } from "@/lib/api-client";
import type { AdminKelompokItem } from "@/types/admin-kelompok";

interface DeleteKelompokModalProps {
  targetItem: AdminKelompokItem;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirmDelete: (id: number) => Promise<void>;
  onOpenMembers: (item: AdminKelompokItem) => void;
}

export function DeleteKelompokModal({
  targetItem,
  open,
  onOpenChange,
  onConfirmDelete,
  onOpenMembers,
}: DeleteKelompokModalProps) {
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isConflict, setIsConflict] = useState(false);

  async function handleConfirm() {
    setSubmitting(true);
    setErrorMessage(null);
    setIsConflict(false);
    try {
      await onConfirmDelete(targetItem.id);
      onOpenChange(false);
    } catch (error) {
      // Keep dialog open so Admin clearly sees the 409/server error
      if (isApiError(error)) {
        setIsConflict(error.status === 409);
        setErrorMessage(error.message);
      } else {
        setErrorMessage("Gagal menghapus kelompok warga.");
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
        title="HAPUS KELOMPOK WARGA"
        description={`Konfirmasi penghapusan ${targetItem.namaKelompok}`}
        className="max-w-[480px]"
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
              Hapus kelompok &ldquo;{targetItem.namaKelompok}&rdquo;?
            </p>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              Kelompok yang masih memiliki warga terdaftar tidak dapat dihapus
              sebelum warganya dipindahkan terlebih dahulu.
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
            {targetItem.namaKelompok}
          </p>
          {targetItem.deskripsi && (
            <p className="text-[var(--text-secondary)]">
              {targetItem.deskripsi}
            </p>
          )}
          <p className="font-mono text-[11px] font-semibold text-[var(--sky-deep)] tabular-nums">
            {targetItem.jumlahWarga} warga terdaftar
            {targetItem.pic ? ` · PIC ${targetItem.pic.nama}` : ""}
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
            className="space-y-2 rounded-[11px] border px-3.5 py-3 text-xs font-medium"
          >
            <div className="flex items-start gap-2">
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

            {isConflict && (
              <button
                type="button"
                onClick={() => {
                  onOpenChange(false);
                  onOpenMembers(targetItem);
                }}
                className="vec-btn inline-flex items-center gap-1.5 px-3 py-1.5 font-mono text-[10.5px] font-bold uppercase"
              >
                <Users className="h-3.5 w-3.5" />
                <span>Pindahkan / Atur Warga Sekarang</span>
              </button>
            )}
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
            <span>{submitting ? "Menghapus..." : "Ya, Hapus Kelompok"}</span>
          </button>
        </div>
      </ModalDialogContent>
    </ModalDialog>
  );
}
