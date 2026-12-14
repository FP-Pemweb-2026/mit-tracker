"use client";

import type { ReactNode } from "react";
import {
  CalendarClock,
  CheckCircle2,
  Clock,
  ExternalLink,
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
  const kelompokName = item.kelompok?.namaKelompok ?? null;
  const dateLabel = formatMeetingDateLabel(item);
  const timeRange = formatMeetingTimeRange(item);
  const leadMaba =
    item.pesertaMaba.find((m) => m.isPengaju) ?? item.pesertaMaba[0];

  const headerTitle =
    viewerRole === "WARGA"
      ? leadMaba
        ? item.pesertaMaba.length > 1
          ? `${leadMaba.nama} (+${item.pesertaMaba.length - 1} Maba)`
          : leadMaba.nama
        : "Pertemuan MIT"
      : kelompokName ?? "Pertemuan MIT";

  const signedMabaSet = new Set(item.signedMabaIds ?? []);
  const signedWargaSet = new Set(item.signedWargaIds ?? []);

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
              {headerTitle}
            </h3>

            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
              <span>{item.pesertaMaba.length} Maba</span>
              <span className="text-[var(--text-muted)]">·</span>
              <span>{item.pesertaWarga.length} Warga</span>
              {kelompokName && (
                <>
                  <span className="text-[var(--text-muted)]">·</span>
                  <span className="font-mono font-semibold text-[var(--sky-deep)]">
                    {kelompokName}
                  </span>
                </>
              )}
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
          <div className="flex items-start justify-between gap-3">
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
              {item.lokasiFinal?.trim() || item.lokasiUsulan?.trim() || "Belum ditentukan"}
            </strong>
          </div>
        </div>

        {/* Peserta Maba */}
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
            <Users className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
            <span>Peserta Maba ({item.pesertaMaba.length})</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {item.pesertaMaba.map((m) => {
              const isSigned = viewerRole === "WARGA" && signedMabaSet.has(m.id);
              return (
                <div
                  key={m.id}
                  style={{
                    background: isSigned ? "var(--done-soft)" : "var(--subcard-bg)",
                    borderColor: "var(--border-soft)",
                  }}
                  className="inline-flex items-center gap-1.5 rounded-[10px] border px-2.5 py-1.5 text-xs"
                >
                  {isSigned && (
                    <CheckCircle2 className="h-3.5 w-3.5 text-[var(--done)]" />
                  )}
                  <span className="font-semibold text-[var(--text-primary)]">
                    {m.nama}
                  </span>
                  <span className="font-mono text-[10.5px] text-[var(--text-secondary)]">
                    {m.nimNrp}
                  </span>
                  {m.isPengaju && (
                    <span className="rounded bg-[var(--sky-pale)] px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-[var(--sky-deep)]">
                      Pengaju
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Peserta Warga */}
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
            <Users className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
            <span>Warga Hadir ({item.pesertaWarga.length})</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {item.pesertaWarga.map((w) => {
              const isSigned = viewerRole === "MABA" && signedWargaSet.has(w.id);
              return (
                <div
                  key={w.id}
                  style={{
                    background: isSigned ? "var(--done-soft)" : "var(--subcard-bg)",
                    borderColor: "var(--border-soft)",
                  }}
                  className="inline-flex items-center gap-1.5 rounded-[10px] border px-2.5 py-1.5 text-xs"
                >
                  {viewerRole === "MABA" &&
                    (isSigned ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-[var(--done)]" />
                    ) : (
                      <Clock className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                    ))}
                  <span className="font-semibold text-[var(--text-primary)]">
                    {w.nama}
                  </span>
                  {w.angkatan && (
                    <span
                      style={{
                        background: "var(--pill-bg)",
                        color: "var(--pill-text)",
                      }}
                      className="rounded px-1.5 py-0.5 font-mono text-[10px] font-bold"
                    >
                      {w.angkatan}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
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
            <span>Catatan</span>
          </div>
          <p className="text-sm leading-relaxed text-[var(--text-primary)]">
            {item.catatanWarga?.trim()
              ? `Warga: "${item.catatanWarga}"`
              : item.catatanMaba?.trim()
                ? `Maba: "${item.catatanMaba}"`
                : "Tidak ada catatan tambahan."}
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
