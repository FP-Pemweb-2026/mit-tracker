"use client";

import { useEffect } from "react";
import { AlertTriangle, Loader2, X } from "lucide-react";
import { formatTanggalLengkap } from "@/lib/warga-jadwal-validation";
import type { WargaJadwalSlot } from "@/types/warga-jadwal";

interface DeleteConfirmModalProps {
  slot: WargaJadwalSlot | null;
  isDeleting: boolean;
  onCancel: () => void;
  onConfirm: (slot: WargaJadwalSlot) => void;
}

export function DeleteConfirmModal({
  slot,
  isDeleting,
  onCancel,
  onConfirm,
}: DeleteConfirmModalProps) {
  useEffect(() => {
    if (!slot) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !isDeleting) {
        onCancel();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [slot, isDeleting, onCancel]);

  if (!slot) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="hapus-slot-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1219]/60 p-4 backdrop-blur-[2px]"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isDeleting) {
          onCancel();
        }
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-[460px] flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] text-[var(--ink)] shadow-xl">
        <div className="flex shrink-0 items-center justify-between border-b border-[var(--border)] px-5 py-4">
          <h2
            id="hapus-slot-title"
            className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--ink)]"
          >
            Konfirmasi Hapus Slot
          </h2>
          <button
            type="button"
            disabled={isDeleting}
            onClick={onCancel}
            aria-label="Tutup dialog konfirmasi hapus"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors duration-150 hover:bg-[var(--card-soft)] hover:text-[var(--ink)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#F5C0BC] bg-[#FDECEB] text-[#B83227] dark:border-[#F06458]/35 dark:bg-[#D9483B]/20 dark:text-[#FF8A80]">
              <AlertTriangle className="h-4 w-4" />
            </div>
            <div className="space-y-1">
              <p className="text-base font-bold text-[var(--ink)]">
                Hapus jadwal slot ini?
              </p>
              <p className="text-sm text-[var(--text-secondary)]">
                Slot ketersediaan berikut akan dihapus permanen dari minggu
                terpilih:
              </p>
            </div>
          </div>

          <div className="mit-subcard p-3.5 text-sm">
            <p className="font-bold text-[var(--ink)]">
              {formatTanggalLengkap(slot.tanggal)}
            </p>
            <p className="mt-0.5 font-mono text-xs font-bold text-[var(--brand)] tabular-nums">
              {slot.jamMulai} – {slot.jamSelesai} WIB · Terisi {slot.terisi}/
              {slot.kuotaMaks}
            </p>
            {slot.lokasiDefault && (
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Lokasi: {slot.lokasiDefault}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-[var(--border)] pt-4">
            <button
              type="button"
              disabled={isDeleting}
              onClick={onCancel}
              className="cursor-pointer rounded-lg border border-[var(--border)] bg-[var(--card-bg)] px-4 py-2 text-xs font-semibold text-[var(--ink)] transition-colors duration-150 hover:bg-[var(--card-soft)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => onConfirm(slot)}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#D9483B] px-4 py-2 text-xs font-semibold text-white transition-colors duration-150 hover:bg-[#B83227] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isDeleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{isDeleting ? "Menghapus..." : "Ya, Hapus Slot"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
