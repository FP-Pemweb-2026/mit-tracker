"use client";

import type { ReactNode } from "react";
import {
  CalendarClock,
  ExternalLink,
  MapPin,
  MessageSquareText,
  Phone,
  Users,
} from "lucide-react";
import {
  ModalDialog,
  ModalDialogClose,
  ModalDialogContent,
} from "@/components/ui/dialog";
import {
  formatMeetingDateLabel,
  formatMeetingTimeRange,
  getReminderBadge,
  getSafeMapsUrl,
} from "@/lib/todo-date";
import type { Role } from "@/types/auth";
import type { TodoItem } from "@/types/todo";

export function MeetingDetailModal({
  item,
  viewerRole,
  open,
  onOpenChange,
  renderActions,
}: {
  item: TodoItem | null;
  viewerRole: Role;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  renderActions?: (item: TodoItem) => ReactNode;
}) {
  if (!item) {
    return (
      <ModalDialog open={false} onOpenChange={onOpenChange}>
        <ModalDialogContent title="DETAIL PERTEMUAN">
          <div />
        </ModalDialogContent>
      </ModalDialog>
    );
  }

  const badge = getReminderBadge(item, new Date(), true);
  const safeMapsUrl = getSafeMapsUrl(item.gmapsUrlFinal);
  const counterpart = viewerRole === "WARGA" ? item.maba : item.warga;
  const counterpartRoleLabel = viewerRole === "WARGA" ? "Mahasiswa Baru" : "Warga";
  const kelompokName = item.warga.kelompok?.namaKelompok ?? null;
  const dateLabel = formatMeetingDateLabel(item);
  const timeRange = formatMeetingTimeRange(item);

  return (
    <ModalDialog open={open} onOpenChange={onOpenChange}>
      <ModalDialogContent
        title={`DETAIL PERTEMUAN · MINGGU ${item.minggu.nomorMinggu}`}
        bodyClassName="space-y-4"
      >
        {/* Header Identity & Reminder Badge */}
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <div className="min-w-0 space-y-1">
            <span
              style={
                badge.tone === "overdue"
                  ? { background: "var(--pending-soft)", color: "var(--pending-text)" }
                  : {
                      background: "linear-gradient(90deg, #4B667D, #6CA8CA)",
                      color: "#FFFFFF",
                    }
              }
              className="inline-flex items-center rounded-full px-2.5 py-0.5 font-mono text-[10.5px] font-bold uppercase tracking-wide"
            >
              {badge.label}
            </span>

            <h3 className="pt-0.5 text-xl font-bold leading-snug text-[var(--text-primary)]">
              {counterpart.nama}
            </h3>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-mono font-semibold text-[var(--sky-deep)]">
                {counterpart.nimNrp}
              </span>
              <span className="text-[var(--text-muted)]">·</span>
              <span className="text-[var(--text-secondary)]">
                {counterpartRoleLabel}
              </span>
            </div>
          </div>

          <span
            style={
              badge.isOverdue
                ? { background: "var(--pending-soft)", color: "var(--pending-text)" }
                : { background: "var(--done-soft)", color: "var(--done)" }
            }
            className="shrink-0 rounded-full px-2.5 py-1 font-mono text-[10.5px] font-bold uppercase tracking-wider"
          >
            {badge.isOverdue ? "Belum Dikonfirmasi" : "Disetujui"}
          </span>
        </div>

        {/* Core Schedule Details */}
        <div
          style={{
            background: "var(--card-soft-bg)",
            borderColor: "var(--border-soft)",
          }}
          className="space-y-2.5 rounded-[13px] border p-3.5 text-xs"
        >
          {kelompokName && (
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 text-[var(--text-secondary)]">
                <Users className="h-3.5 w-3.5 shrink-0 text-[var(--sky-deep)]" />
                <span>Kelompok Warga</span>
              </span>
              <strong className="text-right font-mono font-bold text-[var(--text-primary)]">
                {kelompokName}
              </strong>
            </div>
          )}

          <div
            style={{ borderColor: "var(--divider)" }}
            className={
              kelompokName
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
              <span>Tempat</span>
            </span>
            <strong className="text-right font-semibold text-[var(--text-primary)]">
              {item.lokasiFinal?.trim() ? item.lokasiFinal : "Belum ditentukan"}
            </strong>
          </div>

          {counterpart.noKontak?.trim() && (
            <div
              style={{ borderColor: "var(--divider)" }}
              className="flex items-center justify-between gap-3 border-t pt-2.5"
            >
              <span className="inline-flex items-center gap-2 text-[var(--text-secondary)]">
                <Phone className="h-3.5 w-3.5 shrink-0 text-[var(--sky-deep)]" />
                <span>Kontak</span>
              </span>
              <span className="font-mono font-medium text-[var(--text-primary)]">
                {counterpart.noKontak}
              </span>
            </div>
          )}
        </div>

        {/* Notes Section */}
        <div
          style={{
            background: "var(--subcard-bg)",
            borderColor: "var(--border-strong)",
          }}
          className="space-y-2 rounded-[13px] border border-dashed p-3.5 text-xs"
        >
          <div className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
            <MessageSquareText className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
            <span>Catatan Warga</span>
          </div>
          <p className="text-sm leading-relaxed text-[var(--text-primary)]">
            {item.catatanWarga?.trim()
              ? `"${item.catatanWarga}"`
              : "Tidak ada catatan tambahan dari warga."}
          </p>
        </div>

        {/* Google Maps Action + Close */}
        <div className="space-y-2.5 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            {safeMapsUrl ? (
              <a
                href={safeMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex flex-1 min-w-[190px] items-center justify-center gap-2 rounded-[11px] bg-gradient-to-r from-[#4B6982] to-[#73B0D0] px-4 py-2.5 font-mono text-xs font-bold text-white shadow-[0_8px_18px_-6px_rgba(74,141,179,0.5)] transition-all hover:brightness-105"
              >
                <span>Buka di Google Maps</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="flex-1 min-w-[190px] cursor-not-allowed rounded-[11px] border border-[var(--border-soft)] bg-[var(--pill-bg)] px-4 py-2.5 font-mono text-xs font-bold text-[var(--text-muted)] opacity-75"
              >
                Link maps belum tersedia
              </button>
            )}

            <ModalDialogClose>Tutup</ModalDialogClose>
          </div>

          {renderActions && (
            <div
              style={{ borderColor: "var(--divider)" }}
              className="border-t pt-3"
            >
              {renderActions(item)}
            </div>
          )}
        </div>
      </ModalDialogContent>
    </ModalDialog>
  );
}
