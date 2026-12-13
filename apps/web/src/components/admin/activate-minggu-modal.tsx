"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";
import { ModalDialog, ModalDialogContent } from "@/components/ui/dialog";
import { isApiError } from "@/lib/api-client";
import { formatRentangMinggu } from "@/lib/admin-minggu-validation";
import type { AdminMingguItem } from "@/types/admin-minggu";

interface ActivateMingguModalProps {
  targetWeek: AdminMingguItem;
  currentActiveWeek: AdminMingguItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirmActivate: (id: number) => Promise<void>;
}

export function ActivateMingguModal({
  targetWeek,
  currentActiveWeek,
  open,
  onOpenChange,
  onConfirmActivate,
}: ActivateMingguModalProps) {
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleConfirm() {
    setSubmitting(true);
    setErrorMessage(null);
    try {
      await onConfirmActivate(targetWeek.id);
      onOpenChange(false);
    } catch (error) {
      const msg = isApiError(error)
        ? error.message
        : "Gagal mengubah Minggu Aktif.";
      setErrorMessage(msg);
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
        title="KONFIRMASI PINDAH MINGGU AKTIF"
        description={`Aktifkan Minggu ${targetWeek.nomorMinggu} sebagai periode berjalan`}
        className="max-w-[470px]"
        bodyClassName="space-y-4"
      >
        <div className="flex items-start gap-3">
          <div
            style={{
              background: "var(--done-soft)",
              color: "var(--done)",
            }}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px]"
          >
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-bold text-[var(--text-primary)]">
              Jadikan Minggu {targetWeek.nomorMinggu} sebagai Minggu Aktif?
            </p>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              Perubahan ini akan memengaruhi{" "}
              <strong className="text-[var(--text-primary)]">
                filter default pada dashboard Maba, Warga, dan Admin
              </strong>
              .
              {currentActiveWeek && currentActiveWeek.id !== targetWeek.id && (
                <>
                  {" "}
                  Status aktif{" "}
                  <strong className="text-[var(--text-primary)]">
                    Minggu {currentActiveWeek.nomorMinggu}
                  </strong>{" "}
                  akan otomatis dinonaktifkan.
                </>
              )}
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
            className="flex items-start gap-2 rounded-[10px] border px-3 py-2 text-xs font-medium"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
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
            style={{ background: "var(--done)", color: "#FFFFFF" }}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-[11px] px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider shadow-[0_8px_18px_-6px_rgba(59,140,117,0.5)] transition-all hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-55"
          >
            {submitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5" />
            )}
            <span>
              {submitting ? "Mengaktifkan..." : "Ya, Aktifkan Minggu Ini"}
            </span>
          </button>
        </div>
      </ModalDialogContent>
    </ModalDialog>
  );
}
