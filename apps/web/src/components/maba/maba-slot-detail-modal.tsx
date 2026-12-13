"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import {
  AlertCircle,
  CalendarClock,
  Loader2,
  MapPin,
  MessageSquareText,
  Send,
  Users,
} from "lucide-react";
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
import type { MabaJadwalSlot } from "@/types/maba-jadwal";

export function MabaSlotDetailModal({
  slot,
  weekNumber,
  open,
  onOpenChange,
  onSubmitted,
  renderFooter,
}: {
  slot: MabaJadwalSlot | null;
  weekNumber?: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmitted?: () => void;
  renderFooter?: (slot: MabaJadwalSlot) => ReactNode;
}) {
  const { showToast } = useToast();
  const [catatanMaba, setCatatanMaba] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  function handleOpenChange(nextOpen: boolean) {
    if (submitting) return;
    if (!nextOpen) {
      setCatatanMaba("");
      setSubmitError(null);
    }
    onOpenChange(nextOpen);
  }

  if (!slot) {
    return (
      <ModalDialog open={false} onOpenChange={handleOpenChange}>
        <ModalDialogContent title="AJUKAN PERTEMUAN MIT">
          <div />
        </ModalDialogContent>
      </ModalDialog>
    );
  }

  const dateLabel = formatSlotDateLabel(slot.tanggal);
  const timeRange = formatSlotTimeRange(slot.jamMulai, slot.jamSelesai);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!slot || submitting) return;

    setSubmitting(true);
    setSubmitError(null);

    try {
      const trimmedNote = catatanMaba.trim();
      await mabaPermintaanApi.create({
        jadwalId: slot.id,
        catatanMaba: trimmedNote.length > 0 ? trimmedNote : null,
      });

      showToast(
        `Permintaan MIT ke ${slot.warga.nama} berhasil diajukan.`,
        "success",
      );
      setCatatanMaba("");
      onOpenChange(false);
      onSubmitted?.();
    } catch (err) {
      const message = isApiError(err)
        ? err.message
        : "Gagal mengajukan permintaan MIT. Coba lagi.";
      setSubmitError(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ModalDialog open={open} onOpenChange={handleOpenChange}>
      <ModalDialogContent
        title={
          weekNumber !== undefined
            ? `AJUKAN MIT · MINGGU ${weekNumber}`
            : "AJUKAN PERTEMUAN MIT"
        }
        bodyClassName="space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 space-y-1">
            <h3 className="text-xl font-bold leading-snug text-[var(--text-primary)]">
              {slot.warga.nama}
            </h3>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-mono font-semibold text-[var(--sky-deep)]">
                {slot.warga.nimNrp}
              </span>
            </div>
          </div>

          <span
            style={{
              background: "var(--sky-pale)",
              color: "var(--sky-deep)",
            }}
            className="shrink-0 rounded-full px-2.5 py-1 font-mono text-[10.5px] font-bold uppercase tabular-nums"
          >
            Sisa {slot.sisaKuota} / {slot.kuotaMaks}
          </span>
        </div>

        <div
          style={{
            background: "var(--card-soft-bg)",
            borderColor: "var(--border-soft)",
          }}
          className="space-y-2.5 rounded-[13px] border p-3.5 text-xs"
        >
          {slot.warga.kelompok && (
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 text-[var(--text-secondary)]">
                <Users className="h-3.5 w-3.5 shrink-0 text-[var(--sky-deep)]" />
                <span>Kelompok Warga</span>
              </span>
              <strong className="font-mono font-bold text-[var(--text-primary)]">
                {slot.warga.kelompok.namaKelompok}
              </strong>
            </div>
          )}

          <div
            style={{ borderColor: "var(--divider)" }}
            className={
              slot.warga.kelompok
                ? "flex items-start justify-between gap-3 border-t pt-2.5"
                : "flex items-start justify-between gap-3"
            }
          >
            <span className="inline-flex items-center gap-2 text-[var(--text-secondary)]">
              <CalendarClock className="h-3.5 w-3.5 shrink-0 text-[var(--sky-deep)]" />
              <span>Tanggal &amp; Jam</span>
            </span>
            <strong className="text-right font-semibold text-[var(--text-primary)]">
              {dateLabel} · {timeRange}
            </strong>
          </div>

          <div
            style={{ borderColor: "var(--divider)" }}
            className="flex items-start justify-between gap-3 border-t pt-2.5"
          >
            <span className="inline-flex items-center gap-2 text-[var(--text-secondary)]">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--sky-deep)]" />
              <span>Lokasi Default</span>
            </span>
            <strong className="text-right font-semibold text-[var(--text-primary)]">
              {slot.lokasiDefault?.trim() || "Ditentukan saat ACC"}
            </strong>
          </div>
        </div>

        {slot.catatanSlot?.trim() && (
          <div
            style={{
              background: "var(--subcard-bg)",
              borderColor: "var(--border-strong)",
            }}
            className="space-y-1.5 rounded-[13px] border border-dashed p-3.5 text-xs"
          >
            <div className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              <MessageSquareText className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
              <span>Catatan Slot Warga</span>
            </div>
            <p className="text-sm leading-relaxed text-[var(--text-primary)]">
              &ldquo;{slot.catatanSlot}&rdquo;
            </p>
          </div>
        )}

        {renderFooter ? (
          renderFooter(slot)
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5 pt-1">
            <div className="space-y-1.5">
              <label
                htmlFor="catatan-maba-input"
                className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
              >
                Catatan untuk Warga (Opsional)
              </label>
              <textarea
                id="catatan-maba-input"
                rows={3}
                maxLength={1000}
                value={catatanMaba}
                onChange={(e) => setCatatanMaba(e.target.value)}
                disabled={submitting}
                placeholder="Contoh: Halo kak, izin mengajukan MIT di jam ini..."
                className="mit-input w-full resize-none px-3 py-2.5 text-sm"
              />
            </div>

            {submitError && (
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
                <span>{submitError}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2">
              <ModalDialogClose>Batal</ModalDialogClose>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-[11px] bg-gradient-to-r from-[#4B6982] to-[#73B0D0] px-4 py-2.5 font-mono text-xs font-bold text-white shadow-[0_8px_18px_-6px_rgba(74,141,179,0.5)] transition-all hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Mengirim...</span>
                  </>
                ) : (
                  <>
                    <Send className="h-3.5 w-3.5" />
                    <span>Kirim Pengajuan MIT</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </ModalDialogContent>
    </ModalDialog>
  );
}
