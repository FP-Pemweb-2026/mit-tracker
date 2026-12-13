"use client";

import {
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  MapPin,
  Users,
} from "lucide-react";
import { computeSafePercent, padTwo } from "@/lib/maba-dashboard-utils";
import {
  formatSlotDateLabel,
  formatSlotTimeRange,
} from "@/lib/maba-jadwal-utils";
import type { MabaJadwalSlot, MabaSlotStatus } from "@/types/maba-jadwal";

interface StatusBadgeConfig {
  label: string;
  buttonLabel: string;
  bg: string;
  color: string;
}

function getSlotStatusConfig(status: MabaSlotStatus): StatusBadgeConfig {
  switch (status) {
    case "AVAILABLE":
      return {
        label: "Tersedia",
        buttonLabel: "Lihat Detail",
        bg: "var(--sky-pale)",
        color: "var(--sky-deep)",
      };
    case "ALREADY_REQUESTED":
      return {
        label: "Sudah Diajukan",
        buttonLabel: "Menunggu ACC Warga",
        bg: "var(--pending-soft)",
        color: "var(--pending-text)",
      };
    case "ALREADY_MET":
      return {
        label: "Sudah Bertemu ✓",
        buttonLabel: "Sudah Bertemu ✓",
        bg: "var(--done-soft)",
        color: "var(--done)",
      };
    case "FULL":
    default:
      return {
        label: "Kuota Penuh",
        buttonLabel: "Kuota Penuh",
        bg: "var(--pill-bg)",
        color: "var(--text-secondary)",
      };
  }
}

export function MabaSlotCard({
  slot,
  weekNumber,
  onSelectSlot,
}: {
  slot: MabaJadwalSlot;
  weekNumber?: number;
  onSelectSlot: (slot: MabaJadwalSlot) => void;
}) {
  const statusCfg = getSlotStatusConfig(slot.mabaStatus);
  const isAvailable = slot.mabaStatus === "AVAILABLE";
  const fillPct = computeSafePercent(slot.terisi, slot.kuotaMaks);
  const dateLabel = formatSlotDateLabel(slot.tanggal);
  const timeRange = formatSlotTimeRange(slot.jamMulai, slot.jamSelesai);

  return (
    <article className="vec-card flex flex-col justify-between gap-4 p-4 sm:p-5">
      <div className="space-y-3">
        {/* Top Row: Status Badge + Week / Angkatan Chips */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            style={{ background: statusCfg.bg, color: statusCfg.color }}
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10.5px] font-bold uppercase tracking-wide"
          >
            {slot.mabaStatus === "ALREADY_MET" && (
              <CheckCircle2 className="h-3 w-3" />
            )}
            {slot.mabaStatus === "ALREADY_REQUESTED" && (
              <Clock className="h-3 w-3" />
            )}
            <span>{statusCfg.label}</span>
          </span>

          {weekNumber !== undefined && (
            <span className="font-mono text-[10.5px] font-bold text-[var(--text-secondary)] tabular-nums">
              WK {padTwo(weekNumber)}
            </span>
          )}
        </div>

        {/* Warga Identity */}
        <div className="space-y-1">
          <h3 className="truncate text-base font-bold leading-snug text-[var(--text-primary)]">
            {slot.warga.nama}
          </h3>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
            <span className="font-mono font-semibold text-[var(--sky-deep)] tabular-nums">
              {slot.warga.nimNrp}
            </span>
            {slot.warga.kelompok && (
              <>
                <span className="text-[var(--text-muted)]">·</span>
                <span className="inline-flex items-center gap-1 text-[var(--text-secondary)]">
                  <Users className="h-3 w-3 shrink-0 text-[var(--sky-logo)]" />
                  <span>{slot.warga.kelompok.namaKelompok}</span>
                </span>
              </>
            )}
          </div>
        </div>

        {/* Schedule Time & Location Box */}
        <div
          style={{
            background: "var(--card-soft-bg)",
            borderColor: "var(--border-soft)",
          }}
          className="space-y-1.5 rounded-[12px] border p-3 text-xs"
        >
          <div className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
            <CalendarClock className="h-3.5 w-3.5 shrink-0 text-[var(--sky-deep)]" />
            <span className="truncate">
              {dateLabel} · <span className="font-mono">{timeRange}</span>
            </span>
          </div>

          <div className="flex items-center gap-2 text-[var(--text-secondary)]">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--sky-logo)]" />
            <span className="truncate">
              {slot.lokasiDefault?.trim() || "Lokasi ditentukan saat ACC"}
            </span>
          </div>
        </div>

        {/* Quota Progress */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between font-mono text-[11px] font-bold tabular-nums">
            <span className="text-[var(--text-secondary)]">
              Terisi {slot.terisi}/{slot.kuotaMaks}
            </span>
            <span
              style={{
                color:
                  slot.sisaKuota > 0 ? "var(--sky-deep)" : "var(--text-muted)",
              }}
            >
              {slot.sisaKuota > 0 ? `Sisa ${slot.sisaKuota} slot` : "Penuh"}
            </span>
          </div>

          <div
            style={{ background: "var(--track-bg)" }}
            className="h-2 w-full overflow-hidden rounded-full"
          >
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${fillPct}%`,
                background:
                  slot.sisaKuota === 0
                    ? "var(--muted-status)"
                    : "linear-gradient(90deg, #5295BB 0%, #8FCCEC 100%)",
              }}
            />
          </div>
        </div>

        {/* Optional Slot Note */}
        {slot.catatanSlot?.trim() && (
          <p className="line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
            &ldquo;{slot.catatanSlot}&rdquo;
          </p>
        )}
      </div>

      {/* Action Footer */}
      {isAvailable ? (
        <button
          type="button"
          onClick={() => onSelectSlot(slot)}
          className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-[11px] bg-gradient-to-r from-[#4B6982] to-[#73B0D0] px-4 py-2.5 font-mono text-xs font-bold text-white shadow-[0_8px_18px_-6px_rgba(74,141,179,0.45)] transition-all hover:brightness-105"
        >
          <span>{statusCfg.buttonLabel}</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </button>
      ) : (
        <button
          type="button"
          disabled
          style={{
            background: "var(--pill-bg)",
            borderColor: "var(--border-soft)",
            color:
              slot.mabaStatus === "ALREADY_MET"
                ? "var(--done)"
                : slot.mabaStatus === "ALREADY_REQUESTED"
                  ? "var(--pending-text)"
                  : "var(--text-muted)",
          }}
          className="inline-flex w-full cursor-not-allowed items-center justify-center gap-1.5 rounded-[11px] border px-4 py-2.5 font-mono text-xs font-bold opacity-85"
        >
          <span>{statusCfg.buttonLabel}</span>
        </button>
      )}
    </article>
  );
}
