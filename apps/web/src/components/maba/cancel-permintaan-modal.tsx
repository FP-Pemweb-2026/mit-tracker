"use client";

import { useState, type FormEvent } from "react";
import { AlertCircle, AlertTriangle, Loader2 } from "lucide-react";
import {
  ModalDialog,
  ModalDialogClose,
  ModalDialogContent,
} from "@/components/ui/dialog";
import { useToast } from "@/context/toast-context";
import { isApiError } from "@/lib/api-client";
import { mabaPermintaanApi } from "@/lib/maba-permintaan-api";
import {
  formatSlotDateLabel,
  formatSlotTimeRange,
} from "@/lib/maba-jadwal-utils";
import type { MabaPermintaanItem } from "@/types/maba-permintaan";

const FULL_DATETIME_ID = new Intl.DateTimeFormat("id-ID", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

function formatIsoDateTimeWib(raw: string | null): string | null {
  if (!raw) return null;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  return `${FULL_DATETIME_ID.format(parsed)} WIB`;
}

export function CancelPermintaanModal({
  item,
  open,
  onOpenChange,
  onCancelled,
}: {
  item: MabaPermintaanItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCancelled: () => void;
}) {
  const { showToast } = useToast();
  const [alasan, setAlasan] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleOpenChange(nextOpen: boolean) {
    if (submitting) return;
    if (!nextOpen) {
      setAlasan("");
      setError(null);
    }
    onOpenChange(nextOpen);
  }

  if (!item) {
    return (
      <ModalDialog open={false} onOpenChange={handleOpenChange}>
        <ModalDialogContent title="BATALKAN PERMINTAAN MIT">
          <div />
        </ModalDialogContent>
      </ModalDialog>
    );
  }

  const isApproved = item.status === "APPROVED";
  const trimmedReason = alasan.trim();
  const canSubmit = !submitting && (!isApproved || trimmedReason.length > 0);

  const groupName = item.kelompok?.namaKelompok ?? "Kelompok Warga";
  const scheduleText =
    (isApproved ? formatIsoDateTimeWib(item.waktuPertemuanFinal) : null) ??
    `${formatSlotDateLabel(item.tanggalUsulan)} · ${formatSlotTimeRange(
      item.jamMulaiUsulan,
      item.jamSelesaiUsulan,
    )}`;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!item || submitting) return;

    if (isApproved && trimmedReason.length === 0) {
      setError("Alasan pembatalan wajib diisi untuk jadwal yang sudah disetujui.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      await mabaPermintaanApi.cancel(item.id, {
        alasan: trimmedReason.length > 0 ? trimmedReason : null,
      });

      showToast(
        isApproved
          ? `Jadwal MIT dengan ${groupName} berhasil dibatalkan.`
          : `Pengajuan MIT ke ${groupName} berhasil dibatalkan.`,
        "success",
      );
      setAlasan("");
      onOpenChange(false);
      onCancelled();
    } catch (err) {
      const msg = isApiError(err)
        ? err.message
        : "Gagal membatalkan permintaan MIT. Coba lagi.";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ModalDialog open={open} onOpenChange={handleOpenChange}>
      <ModalDialogContent
        title={
          isApproved ? "BATALKAN JADWAL DISETUJUI" : "BATALKAN PENGAJUAN MIT"
        }
        bodyClassName="space-y-4"
      >
        <div
          style={{
            background: isApproved ? "var(--alert-soft)" : "var(--card-soft-bg)",
            borderColor: isApproved ? "var(--alert)" : "var(--border-soft)",
          }}
          className="flex items-start gap-3 rounded-[13px] border p-3.5 text-xs"
        >
          <AlertTriangle
            style={{ color: isApproved ? "var(--alert)" : "var(--pending-text)" }}
            className="mt-0.5 h-4 w-4 shrink-0"
          />
          <div className="space-y-1">
            <p className="font-bold text-[var(--text-primary)]">
              {groupName} · {item.pesertaWarga.length} warga
            </p>
            <p className="font-mono text-[11px] text-[var(--text-secondary)]">
              {scheduleText}
            </p>
            {item.pesertaMaba.length > 0 && (
              <p className="text-[var(--text-secondary)]">
                Peserta: {item.pesertaMaba.map((m) => m.nama).join(", ")}
              </p>
            )}
            {isApproved && (
              <p className="pt-0.5 text-[var(--text-secondary)]">
                Jadwal ini sudah disetujui warga. Warga akan menerima notifikasi
                pembatalan beserta alasannya.
              </p>
            )}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="space-y-1.5">
            <label
              htmlFor="cancel-alasan-input"
              className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
            >
              {isApproved ? (
                <>
                  Alasan Pembatalan <span className="text-[var(--alert)]">*</span>
                </>
              ) : (
                "Alasan Pembatalan (Opsional)"
              )}
            </label>
            <textarea
              id="cancel-alasan-input"
              rows={3}
              maxLength={1000}
              required={isApproved}
              value={alasan}
              onChange={(e) => {
                setAlasan(e.target.value);
                if (error) setError(null);
              }}
              disabled={submitting}
              placeholder={
                isApproved
                  ? "Wajib diisi, misal: ada jadwal praktikum mendadak di jam yang sama."
                  : "Opsional: tuliskan alasan pembatalan jika diperlukan."
              }
              className="mit-input w-full resize-none px-3 py-2.5 text-sm"
            />
          </div>

          {error && (
            <div
              role="alert"
              style={{
                background: "var(--alert-soft)",
                borderColor: "var(--alert)",
                color: "var(--alert)",
              }}
              className="flex items-start gap-2 rounded-[11px] border px-3 py-2.5 text-xs font-medium"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <ModalDialogClose>Kembali</ModalDialogClose>
            <button
              type="submit"
              disabled={!canSubmit}
              style={{ background: "var(--alert)" }}
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-[11px] px-4 py-2.5 font-mono text-xs font-bold text-white shadow-sm transition-all hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-55"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Membatalkan...</span>
                </>
              ) : (
                <span>Ya, Batalkan</span>
              )}
            </button>
          </div>
        </form>
      </ModalDialogContent>
    </ModalDialog>
  );
}
