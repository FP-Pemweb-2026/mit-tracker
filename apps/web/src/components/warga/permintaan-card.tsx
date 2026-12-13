"use client";

import {
  AlertTriangle,
  CalendarDays,
  Check,
  Clock,
  MapPin,
  MessageSquareText,
  Users,
  X,
} from "lucide-react";
import { padTwoDigits } from "@/lib/warga-jadwal-validation";
import {
  formatSlotTanggal,
  formatSubmittedAt,
} from "@/lib/warga-permintaan-validation";
import type { WargaPermintaanItem } from "@/types/warga-permintaan";

interface PermintaanCardProps {
  item: WargaPermintaanItem;
  index: number;
  onOpenApprove: (item: WargaPermintaanItem) => void;
  onOpenReject: (item: WargaPermintaanItem) => void;
}

export function PermintaanCard({
  item,
  index,
  onOpenApprove,
  onOpenReject,
}: PermintaanCardProps) {
  const leadMaba =
    item.pesertaMaba.find((m) => m.isPengaju) ?? item.pesertaMaba[0];
  const mabaCount = item.pesertaMaba.length;
  const maxWargaLimit = item.aturanWarning?.maxMabaPerWargaMinggu ?? 12;
  const maxJamLimit = item.aturanWarning?.maxJamSelesai ?? "22:00";

  const overloadedWarga = item.pesertaWarga.filter(
    (w) => (w.mingguLoad ?? 0) + mabaCount > maxWargaLimit,
  );
  const lateWarning = item.jamSelesaiUsulan.slice(0, 5) > maxJamLimit;

  return (
    <article className="vec-card overflow-hidden p-4 sm:p-5">
      <div className="space-y-4">
        {/* Top Metadata Header */}
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                style={{
                  background: "var(--sky-pale)",
                  color: "var(--sky-deep)",
                }}
                className="rounded-full px-2.5 py-0.5 font-mono text-[10.5px] font-bold uppercase tabular-nums"
              >
                REQ #{padTwoDigits(index + 1)} · MINGGU{" "}
                {padTwoDigits(item.minggu.nomorMinggu)}
              </span>

              {mabaCount > 1 && (
                <span
                  style={{
                    background: "var(--pill-bg)",
                    color: "var(--pill-text)",
                  }}
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10.5px] font-bold"
                >
                  <Users className="h-3 w-3" />
                  <span>Grup {mabaCount} Maba</span>
                </span>
              )}

              <span className="font-mono text-[11px] text-[var(--text-muted)]">
                Diajukan {formatSubmittedAt(item.createdAt)}
              </span>
            </div>

            <h3 className="text-lg font-bold text-[var(--text-primary)]">
              {leadMaba
                ? mabaCount > 1
                  ? `${leadMaba.nama} (+${mabaCount - 1} Maba lainnya)`
                  : leadMaba.nama
                : "Permintaan Pertemuan MIT"}
            </h3>
            {leadMaba && (
              <p className="font-mono text-xs text-[var(--text-secondary)]">
                Pengaju: {leadMaba.nimNrp}
                {leadMaba.noKontak ? ` · ${leadMaba.noKontak}` : ""}
              </p>
            )}
          </div>

          <span
            style={{
              background: "var(--pending-soft)",
              color: "var(--pending-text)",
            }}
            className="shrink-0 rounded-full px-2.5 py-1 font-mono text-[10.5px] font-bold uppercase tracking-wider"
          >
            Menunggu ACC
          </span>
        </div>

        {/* Usulan Jadwal Box */}
        <div
          style={{
            background: "var(--subcard-bg)",
            borderColor: "var(--border-soft)",
          }}
          className="grid grid-cols-1 gap-3 rounded-[13px] border p-3.5 text-xs sm:grid-cols-3"
        >
          <div className="space-y-0.5">
            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              <CalendarDays className="h-3 w-3 text-[var(--sky-deep)]" />
              <span>Usulan Tanggal</span>
            </span>
            <p className="font-bold text-[var(--text-primary)]">
              {formatSlotTanggal(item.tanggalUsulan)}
            </p>
          </div>

          <div className="space-y-0.5">
            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              <Clock className="h-3 w-3 text-[var(--sky-deep)]" />
              <span>Jam Usulan</span>
            </span>
            <p className="font-mono font-bold text-[var(--text-primary)]">
              {item.jamMulaiUsulan.slice(0, 5)} –{" "}
              {item.jamSelesaiUsulan.slice(0, 5)} WIB
            </p>
          </div>

          <div className="space-y-0.5">
            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              <MapPin className="h-3 w-3 text-[var(--sky-deep)]" />
              <span>Lokasi Usulan</span>
            </span>
            <p className="font-semibold text-[var(--text-primary)]">
              {item.lokasiUsulan?.trim() ||
                item.ketersediaanInfo?.lokasiDefault?.trim() ||
                "Menunggu konfirmasi warga"}
            </p>
          </div>
        </div>

        {/* Daftar Maba & Warga */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="space-y-1.5">
            <p className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Peserta Maba ({mabaCount})
            </p>
            <div className="flex flex-wrap gap-1.5">
              {item.pesertaMaba.map((m) => (
                <span
                  key={m.id}
                  style={{
                    background: "var(--card-soft-bg)",
                    borderColor: "var(--border-soft)",
                  }}
                  className="inline-flex items-center gap-1 rounded-[9px] border px-2 py-1 text-xs"
                >
                  <span className="font-semibold text-[var(--text-primary)]">
                    {m.nama}
                  </span>
                  <span className="font-mono text-[10px] text-[var(--text-secondary)]">
                    {m.nimNrp}
                  </span>
                </span>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Warga Terpilih ({item.pesertaWarga.length})
            </p>
            <div className="flex flex-wrap gap-1.5">
              {item.pesertaWarga.map((w) => (
                <span
                  key={w.id}
                  style={{
                    background: "var(--card-soft-bg)",
                    borderColor: "var(--border-soft)",
                  }}
                  className="inline-flex items-center gap-1 rounded-[9px] border px-2 py-1 text-xs"
                >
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
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Catatan Maba */}
        {item.catatanMaba?.trim() && (
          <div
            style={{
              background: "var(--card-soft-bg)",
              borderColor: "var(--border-strong)",
            }}
            className="flex items-start gap-2 rounded-[11px] border border-dashed px-3.5 py-2.5 text-xs"
          >
            <MessageSquareText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--sky-deep)]" />
            <p className="text-[var(--text-primary)]">
              &ldquo;{item.catatanMaba}&rdquo;
            </p>
          </div>
        )}

        {/* Soft Warnings (Non-blocking) */}
        {(overloadedWarga.length > 0 || lateWarning) && (
          <div
            style={{
              background: "var(--pending-soft)",
              borderColor: "var(--pending)",
              color: "var(--pending-text)",
            }}
            className="flex items-start gap-2 rounded-[11px] border px-3.5 py-2.5 text-xs font-medium"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="space-y-0.5">
              {overloadedWarga.length > 0 && (
                <p>
                  Peringatan beban mingguan: menerima pertemuan ini akan membuat{" "}
                  {overloadedWarga.map((w) => w.nama).join(", ")} melebihi saran{" "}
                  {maxWargaLimit} Maba/minggu.
                </p>
              )}
              {lateWarning && (
                <p>
                  Peringatan jam malam: jam selesai usulan (
                  {item.jamSelesaiUsulan.slice(0, 5)}) melebihi batas saran{" "}
                  {maxJamLimit}.
                </p>
              )}
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div
          style={{ borderColor: "var(--divider)" }}
          className="flex flex-wrap items-center justify-end gap-2 border-t pt-3.5"
        >
          <button
            type="button"
            onClick={() => onOpenReject(item)}
            className="vec-btn inline-flex items-center gap-1.5 px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider text-[var(--alert)]"
          >
            <X className="h-3.5 w-3.5" />
            <span>Tolak</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenApprove(item)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-[11px] bg-gradient-to-r from-[#4B6982] to-[#73B0D0] px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-[0_8px_18px_-6px_rgba(74,141,179,0.5)] transition-all hover:brightness-105"
          >
            <Check className="h-3.5 w-3.5" />
            <span>ACC &amp; Atur Jadwal</span>
          </button>
        </div>
      </div>
    </article>
  );
}
