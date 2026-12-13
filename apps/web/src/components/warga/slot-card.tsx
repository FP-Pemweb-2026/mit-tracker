"use client";

import {
  AlertTriangle,
  Clock,
  ExternalLink,
  Loader2,
  Lock,
  MapPin,
  Pencil,
  Trash2,
  Unlock,
} from "lucide-react";
import { formatTanggalLengkap, padTwoDigits } from "@/lib/warga-jadwal-validation";
import type { JadwalStatus, WargaJadwalSlot } from "@/types/warga-jadwal";

interface SlotCardProps {
  slot: WargaJadwalSlot;
  index: number;
  isToggling: boolean;
  onEdit: (slot: WargaJadwalSlot) => void;
  onToggleStatus: (slot: WargaJadwalSlot) => void;
  onRequestDelete: (slot: WargaJadwalSlot) => void;
}

const STATUS_META: Record<
  JadwalStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  OPEN: {
    label: "Buka",
    badgeClass:
      "border-[#B6E2D1] bg-[#E6F5EF] text-[#176B4E] dark:border-[#2EAD7D]/35 dark:bg-[#1F8A65]/20 dark:text-[#5CE0B0]",
    dotClass: "bg-[#1F8A65] dark:bg-[#2EAD7D]",
  },
  FULL: {
    label: "Penuh",
    badgeClass:
      "border-[#D4E0EC] bg-[#EEF2F6] text-[#5E748C] dark:border-white/10 dark:bg-white/5 dark:text-[#8FA6BC]",
    dotClass: "bg-[#7B8FA3]",
  },
  CLOSED: {
    label: "Tutup",
    badgeClass:
      "border-[#D4E0EC] bg-[#EEF2F6] text-[#5E748C] dark:border-white/10 dark:bg-white/5 dark:text-[#8FA6BC]",
    dotClass: "bg-[#7B8FA3]",
  },
};

export function SlotCard({
  slot,
  index,
  isToggling,
  onEdit,
  onToggleStatus,
  onRequestDelete,
}: SlotCardProps) {
  const statusMeta = STATUS_META[slot.status];
  const hasApprovedParticipants = slot.terisi > 0;
  const isClosed = slot.status === "CLOSED";
  const progressPct =
    slot.kuotaMaks > 0
      ? Math.min(100, Math.round((slot.terisi / slot.kuotaMaks) * 100))
      : 0;
  const tooltipId = `hapus-tooltip-${slot.id}`;

  return (
    <article className="mit-card flex flex-col justify-between p-4 sm:p-5">
      {/* Header Row */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)] tabular-nums">
            SLOT #{padTwoDigits(index + 1)}
          </span>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase tracking-wider ${statusMeta.badgeClass}`}
          >
            <span
              aria-hidden="true"
              className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`}
            />
            {statusMeta.label}
          </span>
        </div>

        {/* Date & Time */}
        <div>
          <h3 className="text-lg font-bold leading-snug text-[var(--ink)]">
            {formatTanggalLengkap(slot.tanggal)}
          </h3>
          <p className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-soft)] px-2.5 py-0.5 font-mono text-xs font-bold text-[var(--brand)] tabular-nums">
            <Clock className="h-3.5 w-3.5 shrink-0" />
            <span>
              {slot.jamMulai} – {slot.jamSelesai} WIB
            </span>
          </p>
        </div>

        {/* Quota Progress Box */}
        <div className="mit-subcard p-3">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-mono font-bold uppercase tracking-wider text-[var(--ink)] tabular-nums">
              Terisi {slot.terisi}/{slot.kuotaMaks}
            </span>
            <span className="font-mono text-[11px] font-bold text-[var(--text-secondary)] tabular-nums">
              Sisa {slot.sisaKuota}
            </span>
          </div>
          <div
            aria-label={`Kuota terisi ${slot.terisi} dari ${slot.kuotaMaks}`}
            className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--border)]/50"
          >
            <div
              className={`h-full rounded-full transition-all duration-150 ${
                slot.status === "OPEN" ? "bg-[var(--brand)]" : "bg-[#7B8FA3]"
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Location & Maps */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[var(--ink)]">
          <MapPin className="h-4 w-4 shrink-0 text-[var(--brand)]" />
          <span
            className={
              slot.lokasiDefault ? "font-medium" : "text-[var(--text-secondary)]"
            }
          >
            {slot.lokasiDefault ?? "Lokasi belum diatur"}
          </span>
          {slot.gmapsUrlDefault && (
            <a
              href={slot.gmapsUrlDefault}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-mono text-xs font-bold text-[var(--brand)] underline underline-offset-2 hover:opacity-80"
            >
              <span>Maps</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>

        {/* Optional Note Sub-Card */}
        {slot.catatanSlot && (
          <div className="mit-subcard px-3 py-2 text-xs text-[var(--ink)]">
            <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Catatan Slot
            </p>
            <p className="mt-0.5 leading-relaxed">{slot.catatanSlot}</p>
          </div>
        )}

        {/* ACC Participant Notice */}
        {hasApprovedParticipants && (
          <div className="flex items-start gap-2 rounded-xl border border-[#F4D69B] bg-[#FEF5E3] px-3 py-2 text-xs font-medium text-[#9A5E08] dark:border-[#F2B341]/35 dark:bg-[#D98A16]/20 dark:text-[#F6C86A]">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              Sudah ada <strong className="tabular-nums">{slot.terisi}</strong>{" "}
              peserta ACC. Hapus dinonaktifkan &amp; kuota minimal{" "}
              <strong className="tabular-nums">{slot.terisi}</strong>.
            </span>
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className="mt-4 space-y-2 border-t border-[var(--border)] pt-3.5">
        <button
          type="button"
          disabled={isToggling}
          onClick={() => onToggleStatus(slot)}
          className={`flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-white transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${
            isClosed
              ? "bg-[#1F8A65] hover:bg-[#187051]"
              : "bg-[var(--brand)] hover:bg-[var(--brand-hover)]"
          }`}
        >
          {isToggling ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : isClosed ? (
            <Unlock className="h-3.5 w-3.5" />
          ) : (
            <Lock className="h-3.5 w-3.5" />
          )}
          <span>
            {isToggling
              ? "Memproses..."
              : isClosed
                ? "Buka Slot"
                : "Tutup Slot"}
          </span>
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onEdit(slot)}
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--card-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)] transition-colors duration-150 hover:bg-[var(--card-soft)]"
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>Edit</span>
          </button>

          <div className="group relative">
            <button
              type="button"
              disabled={hasApprovedParticipants}
              aria-disabled={hasApprovedParticipants}
              aria-describedby={hasApprovedParticipants ? tooltipId : undefined}
              title={
                hasApprovedParticipants
                  ? `Slot sudah memiliki ${slot.terisi} peserta ACC dan tidak dapat dihapus.`
                  : "Hapus slot ketersediaan"
              }
              onClick={() => {
                if (!hasApprovedParticipants) {
                  onRequestDelete(slot);
                }
              }}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#D9483B]/40 bg-transparent px-3 py-1.5 text-xs font-semibold text-[#D9483B] transition-colors duration-150 hover:bg-[#D9483B]/10 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Hapus</span>
            </button>

            {hasApprovedParticipants && (
              <div
                id={tooltipId}
                role="tooltip"
                className="pointer-events-none invisible absolute right-0 bottom-full z-30 mb-2 w-56 rounded-lg border border-[var(--border)] bg-[#101B27] px-2.5 py-2 text-[11px] font-medium leading-snug text-[#F1F5F9] shadow-lg group-hover:visible group-focus-within:visible"
              >
                Slot sudah memiliki {slot.terisi} peserta ACC, sehingga tidak
                dapat dihapus.
              </div>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
