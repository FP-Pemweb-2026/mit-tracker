"use client";

import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileSignature,
  MapPin,
  Phone,
  Users,
  XCircle,
} from "lucide-react";
import {
  isValidSignaturePreviewUrl,
  padTwo,
} from "@/lib/maba-dashboard-utils";
import {
  formatSlotDateLabel,
  formatSlotTimeRange,
} from "@/lib/maba-jadwal-utils";
import { getSafeMapsUrl } from "@/lib/todo-date";
import type {
  MabaPermintaanItem,
  PermintaanStatus,
} from "@/types/maba-permintaan";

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

function isApprovedMeetingPast(item: MabaPermintaanItem): boolean {
  if (item.waktuPertemuanFinal) {
    const parsed = new Date(item.waktuPertemuanFinal);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.getTime() <= Date.now();
    }
  }
  const parts = item.tanggalUsulan.split("-").map(Number);
  const timeParts = item.jamMulaiUsulan.split(":").map(Number);
  if (parts.length === 3 && timeParts.length >= 2) {
    const dt = new Date(
      parts[0]!,
      parts[1]! - 1,
      parts[2]!,
      timeParts[0]!,
      timeParts[1]!,
      0,
      0,
    );
    if (!Number.isNaN(dt.getTime())) {
      return dt.getTime() <= Date.now();
    }
  }
  return false;
}

function getStatusBadge(status: PermintaanStatus): {
  label: string;
  bg: string;
  color: string;
} {
  switch (status) {
    case "PENDING":
      return {
        label: "Menunggu ACC",
        bg: "var(--pending-soft)",
        color: "var(--pending-text)",
      };
    case "APPROVED":
      return {
        label: "Disetujui",
        bg: "var(--sky-pale)",
        color: "var(--sky-deep)",
      };
    case "REJECTED":
      return {
        label: "Ditolak",
        bg: "var(--alert-soft)",
        color: "var(--alert)",
      };
    case "CANCELLED":
      return {
        label: "Dibatalkan",
        bg: "var(--pill-bg)",
        color: "var(--text-secondary)",
      };
    case "COMPLETED":
      return {
        label: "Selesai · TTD Sah",
        bg: "var(--done-soft)",
        color: "var(--done)",
      };
  }
}

export function MabaPermintaanCard({
  item,
  onRequestCancel,
  onPreviewSignature,
}: {
  item: MabaPermintaanItem;
  onRequestCancel: (item: MabaPermintaanItem) => void;
  onPreviewSignature: (item: MabaPermintaanItem) => void;
}) {
  const badge = getStatusBadge(item.status);
  const isFinalized = item.status === "APPROVED" || item.status === "COMPLETED";
  const mapsUrl = getSafeMapsUrl(isFinalized ? item.gmapsUrlFinal : null);

  const hasSignature =
    item.status === "COMPLETED" &&
    item.ttdList.some((t) => isValidSignaturePreviewUrl(t.ttdDigitalUrl));

  const finalTimeText = isFinalized
    ? formatIsoDateTimeWib(item.waktuPertemuanFinal)
    : null;
  const fallbackScheduleText = `${formatSlotDateLabel(item.tanggalUsulan)} · ${formatSlotTimeRange(
    item.jamMulaiUsulan,
    item.jamSelesaiUsulan,
  )}`;
  const lokasiText = isFinalized
    ? item.lokasiFinal?.trim() || item.lokasiUsulan?.trim() || "Belum ditentukan"
    : item.lokasiUsulan?.trim() || "Ditentukan saat ACC";

  const approvedPast = item.status === "APPROVED" && isApprovedMeetingPast(item);
  const completedTimeText =
    item.status === "COMPLETED" ? formatIsoDateTimeWib(item.completedAt) : null;

  const leadMaba =
    item.pesertaMaba.find((m) => m.isPengaju) ?? item.pesertaMaba[0] ?? null;
  const contactWarga = isFinalized
    ? item.pesertaWarga.find((w) => w.noKontak?.trim())?.noKontak
    : null;

  return (
    <article className="vec-card flex flex-col justify-between gap-4 p-4 sm:p-5">
      <div className="space-y-3">
        {/* Top Bar: Status Pill + Week */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            style={{ background: badge.bg, color: badge.color }}
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10.5px] font-bold uppercase tracking-wide"
          >
            {item.status === "PENDING" && <Clock className="h-3 w-3" />}
            {item.status === "COMPLETED" && <CheckCircle2 className="h-3 w-3" />}
            {item.status === "REJECTED" && <XCircle className="h-3 w-3" />}
            <span>{badge.label}</span>
          </span>

          <span className="font-mono text-[10.5px] font-bold text-[var(--text-secondary)] tabular-nums">
            WK {padTwo(item.minggu.nomorMinggu)}
          </span>
        </div>

        {/* Kelompok identity */}
        <div className="space-y-1">
          <h3 className="truncate text-base font-bold leading-snug text-[var(--text-primary)]">
            {item.kelompok?.namaKelompok ?? "Kelompok Warga"}
          </h3>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
            <span className="inline-flex items-center gap-1 text-[var(--text-secondary)]">
              <Users className="h-3 w-3 shrink-0 text-[var(--sky-logo)]" />
              <span>
                {item.pesertaWarga.length} warga
                {item.kelompok?.pic
                  ? ` · PIC ${item.kelompok.pic.nama}`
                  : ""}
              </span>
            </span>
          </div>
        </div>

        {/* Peserta Maba */}
        {item.pesertaMaba.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {item.pesertaMaba.map((m) => (
              <span
                key={m.id}
                style={{
                  background: m.isPengaju ? "var(--sky-pale)" : "var(--pill-bg)",
                  color: m.isPengaju ? "var(--sky-deep)" : "var(--pill-text)",
                }}
                className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium"
              >
                <span>{m.nama}</span>
                {m.isPengaju && (
                  <span className="font-mono text-[9px] font-bold uppercase">
                    pengaju
                  </span>
                )}
              </span>
            ))}
          </div>
        )}

        {/* Schedule & Location Details */}
        <div
          style={{
            background: "var(--card-soft-bg)",
            borderColor: "var(--border-soft)",
          }}
          className="space-y-1.5 rounded-[12px] border p-3 text-xs"
        >
          <div className="flex items-start gap-2 font-semibold text-[var(--text-primary)]">
            <CalendarClock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--sky-deep)]" />
            <span>{finalTimeText ?? fallbackScheduleText}</span>
          </div>

          <div className="flex items-start gap-2 text-[var(--text-secondary)]">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--sky-logo)]" />
            <span>{lokasiText}</span>
          </div>

          {contactWarga && (
            <div className="flex items-center gap-2 text-[var(--text-secondary)]">
              <Phone className="h-3.5 w-3.5 shrink-0 text-[var(--sky-logo)]" />
              <span className="font-mono">{contactWarga}</span>
            </div>
          )}

          {completedTimeText && (
            <p className="pt-1 font-mono text-[10.5px] text-[var(--done)]">
              Diverifikasi: {completedTimeText}
            </p>
          )}
        </div>

        {/* Catatan Warga (for APPROVED / COMPLETED) */}
        {isFinalized && item.catatanWarga?.trim() && (
          <div
            style={{
              background: "var(--subcard-bg)",
              borderColor: "var(--border-soft)",
            }}
            className="rounded-[11px] border px-3 py-2 text-xs"
          >
            <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Catatan Warga
            </p>
            <p className="mt-0.5 leading-relaxed text-[var(--text-primary)]">
              &ldquo;{item.catatanWarga}&rdquo;
            </p>
          </div>
        )}

        {/* Catatan Maba */}
        {item.catatanMaba?.trim() && (
          <div className="text-xs text-[var(--text-secondary)]">
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider">
              Catatan Anda:{" "}
            </span>
            <span>{item.catatanMaba}</span>
          </div>
        )}

        {/* Alasan Penolakan */}
        {item.status === "REJECTED" && (
          <div
            style={{
              background: "var(--alert-soft)",
              borderColor: "var(--alert)",
            }}
            className="flex items-start gap-2 rounded-[11px] border px-3 py-2.5 text-xs"
          >
            <AlertCircle
              style={{ color: "var(--alert)" }}
              className="mt-0.5 h-3.5 w-3.5 shrink-0"
            />
            <div className="space-y-0.5">
              <p
                style={{ color: "var(--alert)" }}
                className="font-mono text-[10px] font-bold uppercase tracking-wider"
              >
                Alasan Penolakan
              </p>
              <p className="leading-relaxed text-[var(--text-primary)]">
                {item.alasanTolakAtauBatal?.trim() ||
                  "Tidak ada keterangan tambahan dari warga."}
              </p>
            </div>
          </div>
        )}

        {item.status === "CANCELLED" && item.alasanTolakAtauBatal?.trim() && (
          <div
            style={{
              background: "var(--subcard-bg)",
              borderColor: "var(--border-soft)",
            }}
            className="rounded-[11px] border px-3 py-2 text-xs"
          >
            <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Alasan Pembatalan
            </p>
            <p className="mt-0.5 leading-relaxed text-[var(--text-primary)]">
              {item.alasanTolakAtauBatal}
            </p>
          </div>
        )}

        {leadMaba === null && (
          <p className="text-[11px] italic text-[var(--text-muted)]">
            Data peserta maba tidak tersedia.
          </p>
        )}
      </div>

      {/* Footer Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        {item.status === "PENDING" && (
          <button
            type="button"
            onClick={() => onRequestCancel(item)}
            style={{
              borderColor: "var(--alert)",
              color: "var(--alert)",
            }}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-[11px] border bg-transparent px-3.5 py-2 font-mono text-xs font-bold transition-colors hover:bg-[var(--alert-soft)]"
          >
            <XCircle className="h-3.5 w-3.5" />
            <span>Batalkan Pengajuan</span>
          </button>
        )}

        {item.status === "APPROVED" && (
          <div className="flex w-full flex-wrap items-center gap-2">
            {mapsUrl && (
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex flex-1 min-w-[130px] items-center justify-center gap-1.5 rounded-[11px] bg-gradient-to-r from-[#4B6982] to-[#73B0D0] px-3.5 py-2 font-mono text-xs font-bold text-white shadow-xs transition-all hover:brightness-105"
              >
                <span>Google Maps</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
            <button
              type="button"
              disabled={approvedPast}
              onClick={() => onRequestCancel(item)}
              title={
                approvedPast
                  ? "Jadwal yang sudah melewati waktu pertemuan tidak dapat dibatalkan"
                  : "Batalkan jadwal pertemuan"
              }
              style={{
                borderColor: approvedPast ? "var(--border-soft)" : "var(--alert)",
                color: approvedPast ? "var(--text-muted)" : "var(--alert)",
              }}
              className="inline-flex flex-1 min-w-[130px] cursor-pointer items-center justify-center gap-1.5 rounded-[11px] border bg-transparent px-3.5 py-2 font-mono text-xs font-bold transition-colors hover:bg-[var(--alert-soft)] disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-transparent"
            >
              <XCircle className="h-3.5 w-3.5" />
              <span>{approvedPast ? "Waktu Lewat" : "Batalkan"}</span>
            </button>
          </div>
        )}

        {(item.status === "REJECTED" || item.status === "CANCELLED") && (
          <Link
            href="/maba/cari"
            className="vec-btn inline-flex w-full items-center justify-center gap-1.5 px-3.5 py-2 font-mono text-xs font-bold"
          >
            <span>Cari Ketersediaan Warga Lain</span>
            <ArrowRight className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
          </Link>
        )}

        {item.status === "COMPLETED" && hasSignature && (
          <button
            type="button"
            onClick={() => onPreviewSignature(item)}
            className="vec-btn inline-flex w-full items-center justify-center gap-1.5 px-3.5 py-2 font-mono text-xs font-bold"
          >
            <FileSignature className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
            <span>Lihat Bukti TTD</span>
          </button>
        )}
      </div>
    </article>
  );
}
