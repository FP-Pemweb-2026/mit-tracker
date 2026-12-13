"use client";

import type { ReactNode } from "react";
import {
  CalendarClock,
  MapPin,
  MessageSquareText,
  Users,
} from "lucide-react";
import {
  ModalDialog,
  ModalDialogClose,
  ModalDialogContent,
} from "@/components/ui/dialog";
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
  renderFooter,
}: {
  slot: MabaJadwalSlot | null;
  weekNumber?: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  renderFooter?: (slot: MabaJadwalSlot) => ReactNode;
}) {
  if (!slot) {
    return (
      <ModalDialog open={false} onOpenChange={onOpenChange}>
        <ModalDialogContent title="DETAIL JADWAL WARGA">
          <div />
        </ModalDialogContent>
      </ModalDialog>
    );
  }

  const dateLabel = formatSlotDateLabel(slot.tanggal);
  const timeRange = formatSlotTimeRange(slot.jamMulai, slot.jamSelesai);

  return (
    <ModalDialog open={open} onOpenChange={onOpenChange}>
      <ModalDialogContent
        title={
          weekNumber !== undefined
            ? `DETAIL JADWAL · MINGGU ${weekNumber}`
            : "DETAIL JADWAL WARGA"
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
            className="shrink-0 rounded-full px-2.5 py-1 font-mono text-[10.5px] font-bold uppercase"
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
          <div className="flex justify-end pt-1">
            <ModalDialogClose>Tutup</ModalDialogClose>
          </div>
        )}
      </ModalDialogContent>
    </ModalDialog>
  );
}
