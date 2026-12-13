"use client";

import {
  AlertTriangle,
  CalendarDays,
  Check,
  Clock,
  ExternalLink,
  MapPin,
  User,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { padTwoDigits } from "@/lib/warga-jadwal-validation";
import {
  formatSlotTanggal,
  formatSubmittedAt,
  type PermintaanGroupInfo,
} from "@/lib/warga-permintaan-validation";
import type { WargaPermintaanItem } from "@/types/warga-permintaan";

interface SinglePermintaanCardProps {
  item: WargaPermintaanItem;
  index: number;
  isSlotFull: boolean;
  groupInfo?: PermintaanGroupInfo;
  onOpenApprove: (
    item: WargaPermintaanItem,
    groupInfo?: PermintaanGroupInfo,
  ) => void;
  onOpenReject: (
    item: WargaPermintaanItem,
    groupInfo?: PermintaanGroupInfo,
  ) => void;
}

interface GroupPermintaanCardProps {
  groupInfo: PermintaanGroupInfo;
  index: number;
  isSlotFull: boolean;
  onOpenApprove: (
    item: WargaPermintaanItem,
    groupInfo?: PermintaanGroupInfo,
  ) => void;
  onOpenReject: (
    item: WargaPermintaanItem,
    groupInfo?: PermintaanGroupInfo,
  ) => void;
}

function SlotSummaryBox({
  item,
  isSlotFull,
  quotaNeeded,
  exceedsRemainingQuota,
}: {
  item: WargaPermintaanItem;
  isSlotFull: boolean;
  quotaNeeded?: number;
  exceedsRemainingQuota?: boolean;
}) {
  const { jadwal } = item;
  const hasQuotaInfo =
    typeof jadwal.terisi === "number" && typeof jadwal.kuotaMaks === "number";

  return (
    <div
      className="space-y-2 rounded-[13px] border p-3.5"
      style={{
        background: "var(--subcard-bg)",
        borderColor: "var(--border-soft)",
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p
          className="font-mono text-[10.5px] font-bold uppercase tracking-wider"
          style={{ color: "var(--text-muted)" }}
        >
          Slot Yang Dipilih
        </p>

        <div className="flex flex-wrap items-center gap-2">
          {typeof quotaNeeded === "number" && quotaNeeded > 1 && (
            <span
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10.5px] font-bold tabular-nums"
              style={{
                background: exceedsRemainingQuota
                  ? "var(--alert-soft)"
                  : "var(--sky-pale)",
                color: exceedsRemainingQuota
                  ? "var(--alert)"
                  : "var(--sky-deep)",
                border: `1px solid ${
                  exceedsRemainingQuota
                    ? "var(--alert)"
                    : "var(--badge-border)"
                }`,
              }}
            >
              <Users className="h-3 w-3" />
              <span>Akan memakai {quotaNeeded} kuota</span>
            </span>
          )}

          {hasQuotaInfo && (
            <span
              className="font-mono text-[11px] font-bold tabular-nums"
              style={{
                color: isSlotFull ? "var(--alert)" : "var(--text-secondary)",
              }}
            >
              Terisi {jadwal.terisi}/{jadwal.kuotaMaks}
              {typeof jadwal.sisaKuota === "number"
                ? ` · Sisa ${jadwal.sisaKuota}`
                : ""}
            </span>
          )}
        </div>
      </div>

      <div
        className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm font-semibold"
        style={{ color: "var(--text-primary)" }}
      >
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays
            className="h-4 w-4 shrink-0"
            style={{ color: "var(--sky-deep)" }}
          />
          <span>{formatSlotTanggal(jadwal.tanggal)}</span>
        </span>
        <span
          className="inline-flex items-center gap-1.5 font-mono text-xs font-bold tabular-nums"
          style={{ color: "var(--sky-deep)" }}
        >
          <Clock className="h-3.5 w-3.5 shrink-0" />
          <span>
            {jadwal.jamMulai} – {jadwal.jamSelesai} WIB
          </span>
        </span>
      </div>

      <div
        className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs"
        style={{ color: "var(--text-secondary)" }}
      >
        <MapPin
          className="h-3.5 w-3.5 shrink-0"
          style={{ color: "var(--sky-deep)" }}
        />
        <span>
          {jadwal.lokasiDefault ?? "Lokasi default belum diatur di slot"}
        </span>
        {jadwal.gmapsUrlDefault && (
          <a
            href={jadwal.gmapsUrlDefault}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-mono text-[11px] font-bold underline underline-offset-2"
            style={{ color: "var(--sky-deep)" }}
          >
            <span>Maps Default</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        )}
      </div>
    </div>
  );
}

/**
 * Single pending request card (also displays representative tag if it carries a kodeGrup).
 */
export function PermintaanCard({
  item,
  index,
  isSlotFull,
  groupInfo,
  onOpenApprove,
  onOpenReject,
}: SinglePermintaanCardProps) {
  const { maba } = item;

  return (
    <article className="vec-card flex flex-col justify-between gap-4 p-4 sm:p-5 md:flex-row">
      <div className="min-w-0 flex-1 space-y-3">
        {/* Top meta row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="font-mono text-[11px] font-bold uppercase tracking-wider tabular-nums"
              style={{ color: "var(--text-muted)" }}
            >
              REQ #{padTwoDigits(index + 1)}
            </span>
            {item.minggu && (
              <span
                className="rounded-full px-2.5 py-0.5 font-mono text-[10.5px] font-bold uppercase"
                style={{
                  background: "var(--pill-bg)",
                  color: "var(--pill-text)",
                }}
              >
                Minggu {item.minggu.nomorMinggu}
              </span>
            )}
            {item.kodeGrup && (
              <span
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10.5px] font-bold uppercase"
                style={{
                  background: "var(--sky-pale)",
                  color: "var(--sky-deep)",
                  border: "1px solid var(--badge-border)",
                }}
              >
                <Users className="h-3 w-3" />
                <span>Grup {item.kodeGrup}</span>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {isSlotFull && (
              <span
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10.5px] font-bold uppercase"
                style={{
                  background: "var(--alert-soft)",
                  color: "var(--alert)",
                }}
              >
                <AlertTriangle className="h-3 w-3" />
                <span>Slot Penuh</span>
              </span>
            )}
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[10.5px] font-bold uppercase"
              style={{
                background: "var(--pending-soft)",
                color: "var(--pending)",
              }}
            >
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full"
                style={{ background: "var(--pending)" }}
              />
              Pending
            </span>
          </div>
        </div>

        {/* Maba identity */}
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3
              className="text-lg font-bold leading-snug"
              style={{ color: "var(--text-primary)" }}
            >
              {maba.nama}
            </h3>
            <p
              className="mt-0.5 inline-flex items-center gap-1.5 font-mono text-xs font-bold tabular-nums"
              style={{ color: "var(--sky-deep)" }}
            >
              <User className="h-3.5 w-3.5" />
              <span>{maba.nimNrp}</span>
            </p>
          </div>
          <p
            className="font-mono text-[11px] tabular-nums"
            style={{ color: "var(--text-muted)" }}
          >
            Masuk: {formatSubmittedAt(item.createdAt)}
          </p>
        </div>

        {/* Representative info if submitted by another Maba */}
        {item.diajukanOleh && item.diajukanOleh.id !== item.mabaId && (
          <div
            className="inline-flex flex-wrap items-center gap-1.5 rounded-[10px] border px-3 py-1.5 text-xs"
            style={{
              background: "var(--sky-pale)",
              borderColor: "var(--badge-border)",
              color: "var(--text-primary)",
            }}
          >
            <UserCheck
              className="h-3.5 w-3.5 shrink-0"
              style={{ color: "var(--sky-deep)" }}
            />
            <span>
              Diajukan perwakilan:{" "}
              <strong>{item.diajukanOleh.nama}</strong>{" "}
              <span className="font-mono tabular-nums">
                ({item.diajukanOleh.nimNrp})
              </span>
            </span>
          </div>
        )}

        <SlotSummaryBox item={item} isSlotFull={isSlotFull} />

        {isSlotFull && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-[12px] border px-3 py-2 text-xs font-medium"
            style={{
              background: "var(--alert-soft)",
              borderColor: "var(--alert)",
              color: "var(--alert)",
            }}
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Kuota slot ini sudah penuh. ACC tambahan akan ditolak sistem (409)
              — pertimbangkan untuk menolak atau menambah kuota di menu Jadwal
              Saya.
            </span>
          </div>
        )}

        {item.catatanMaba && item.catatanMaba.trim().length > 0 && (
          <div
            className="rounded-[12px] border px-3.5 py-2.5 text-xs"
            style={{
              background: "var(--subcard-bg)",
              borderColor: "var(--border-soft)",
              color: "var(--text-primary)",
            }}
          >
            <p
              className="font-mono text-[10px] font-bold uppercase tracking-wider"
              style={{ color: "var(--text-muted)" }}
            >
              Catatan Maba
            </p>
            <p className="mt-0.5 leading-relaxed">{item.catatanMaba}</p>
          </div>
        )}
      </div>

      {/* Action Column */}
      <div
        className="flex w-full flex-col justify-center gap-2.5 border-t pt-3.5 md:w-[196px] md:shrink-0 md:border-l md:border-t-0 md:pl-4 md:pt-0"
        style={{ borderColor: "var(--divider)" }}
      >
        <button
          type="button"
          onClick={() => onOpenApprove(item, groupInfo)}
          className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-[11px] px-3.5 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-white transition-opacity hover:opacity-90"
          style={{ background: "var(--done)" }}
        >
          <Check className="h-4 w-4" />
          <span>ACC / Setujui</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenReject(item, groupInfo)}
          className="vec-btn inline-flex w-full cursor-pointer items-center justify-center gap-1.5 px-3.5 py-2 font-mono text-xs font-bold uppercase tracking-wider"
          style={{ color: "var(--alert)" }}
        >
          <X className="h-4 w-4" />
          <span>Tolak</span>
        </button>
      </div>
    </article>
  );
}

/**
 * Grouped card for Pengajuan Perwakilan / Kelompok Maba sharing the same `kodeGrup`.
 * Clearly highlights:
 * - Pengaju / Perwakilan badge
 * - Daftar Nama & NRP Maba yang ikut bareng
 * - Jumlah kuota yang akan terpakai
 * - Individual ACC / Tolak action buttons per Maba
 */
export function GroupPermintaanCard({
  groupInfo,
  index,
  isSlotFull,
  onOpenApprove,
  onOpenReject,
}: GroupPermintaanCardProps) {
  const primaryItem = groupInfo.members[0]!;
  const representative = groupInfo.representative;

  return (
    <article
      className="vec-card overflow-hidden"
      style={{
        borderColor: "var(--badge-border)",
      }}
    >
      {/* Group Header Banner */}
      <div
        className="flex flex-wrap items-center justify-between gap-2.5 border-b px-4 py-3 sm:px-5"
        style={{
          background: "var(--badge-grad)",
          borderColor: "var(--border-soft)",
        }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="font-mono text-[11px] font-bold uppercase tracking-wider tabular-nums"
            style={{ color: "var(--text-muted)" }}
          >
            REQ #{padTwoDigits(index + 1)}
          </span>
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase"
            style={{
              background: "var(--sky-deep)",
              color: "#ffffff",
            }}
          >
            <Users className="h-3 w-3" />
            <span>Pengajuan Kelompok · {groupInfo.kodeGrup}</span>
          </span>
          {primaryItem.minggu && (
            <span
              className="rounded-full px-2.5 py-0.5 font-mono text-[10.5px] font-bold uppercase"
              style={{
                background: "var(--card-bg)",
                color: "var(--text-secondary)",
                border: "1px solid var(--border-soft)",
              }}
            >
              Minggu {primaryItem.minggu.nomorMinggu}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {isSlotFull && (
            <span
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10.5px] font-bold uppercase"
              style={{
                background: "var(--alert-soft)",
                color: "var(--alert)",
              }}
            >
              <AlertTriangle className="h-3 w-3" />
              <span>Slot Penuh</span>
            </span>
          )}
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[10.5px] font-bold uppercase tabular-nums"
            style={{
              background: "var(--pending-soft)",
              color: "var(--pending)",
            }}
          >
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full"
              style={{ background: "var(--pending)" }}
            />
            {groupInfo.quotaNeeded} Pending · Pakai {groupInfo.quotaNeeded} Kuota
          </span>
        </div>
      </div>

      {/* Group Body */}
      <div className="space-y-4 p-4 sm:p-5">
        {/* Representative callout + submitted time */}
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            {representative && (
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[10.5px] font-bold uppercase"
                  style={{
                    background: "var(--sky-pale)",
                    color: "var(--sky-deep)",
                    border: "1px solid var(--badge-border)",
                  }}
                >
                  <UserCheck className="h-3 w-3" />
                  <span>
                    {groupInfo.isExplicitRepresentative
                      ? "Pengaju / Perwakilan"
                      : "Perwakilan Grup"}
                  </span>
                </span>
                <span
                  className="text-sm font-bold"
                  style={{ color: "var(--text-primary)" }}
                >
                  {representative.nama}
                </span>
                <span
                  className="font-mono text-xs font-bold tabular-nums"
                  style={{ color: "var(--sky-deep)" }}
                >
                  ({representative.nimNrp})
                </span>
              </div>
            )}
            <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
              {groupInfo.quotaNeeded} Maba mengajukan bareng pada slot ini (total{" "}
              <strong style={{ color: "var(--text-primary)" }}>
                {groupInfo.quotaNeeded} kuota
              </strong>{" "}
              akan terpakai jika seluruh anggota di-ACC).
            </p>
          </div>

          <p
            className="font-mono text-[11px] tabular-nums"
            style={{ color: "var(--text-muted)" }}
          >
            Masuk: {formatSubmittedAt(primaryItem.createdAt)}
          </p>
        </div>

        {/* Shared slot summary */}
        <SlotSummaryBox
          item={primaryItem}
          isSlotFull={isSlotFull}
          quotaNeeded={groupInfo.quotaNeeded}
          exceedsRemainingQuota={groupInfo.exceedsRemainingQuota}
        />

        {/* Quota alerts */}
        {isSlotFull ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-[12px] border px-3 py-2 text-xs font-medium"
            style={{
              background: "var(--alert-soft)",
              borderColor: "var(--alert)",
              color: "var(--alert)",
            }}
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Kuota slot ini sudah penuh. ACC tambahan akan ditolak sistem (409)
              — pertimbangkan untuk menolak atau menambah kuota di menu Jadwal
              Saya.
            </span>
          </div>
        ) : (
          groupInfo.exceedsRemainingQuota && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-[12px] border px-3 py-2 text-xs font-medium"
              style={{
                background: "var(--pending-soft)",
                borderColor: "var(--pending)",
                color: "var(--text-primary)",
              }}
            >
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0"
                style={{ color: "var(--pending)" }}
              />
              <span>
                Grup ini membutuhkan{" "}
                <strong>{groupInfo.quotaNeeded} kuota</strong>, melebihi sisa
                kuota slot saat ini. Kamu dapat memilih sebagian anggota atau
                menambah kuota slot terlebih dahulu.
              </span>
            </div>
          )
        )}

        {/* Member list (Nama & NRP + per-member ACC / Tolak) */}
        <div className="space-y-2.5">
          <p
            className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider"
            style={{ color: "var(--text-muted)" }}
          >
            <Users className="h-3.5 w-3.5" />
            <span>
              Daftar Maba Dalam Grup ({groupInfo.members.length} Orang)
            </span>
          </p>

          <div className="space-y-2">
            {groupInfo.members.map((member) => {
              const isRep = representative
                ? member.mabaId === representative.id
                : false;

              return (
                <div
                  key={member.id}
                  className="flex flex-col justify-between gap-3 rounded-[13px] border p-3.5 lg:flex-row lg:items-center"
                  style={{
                    background: "var(--subcard-bg)",
                    borderColor: isRep
                      ? "var(--badge-border)"
                      : "var(--border-soft)",
                  }}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p
                        className="text-sm font-bold"
                        style={{ color: "var(--text-primary)" }}
                      >
                        {member.maba.nama}
                      </p>
                      <span
                        className="inline-flex items-center gap-1 font-mono text-xs font-bold tabular-nums"
                        style={{ color: "var(--sky-deep)" }}
                      >
                        <User className="h-3 w-3" />
                        {member.maba.nimNrp}
                      </span>
                      {isRep && (
                        <span
                          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-bold uppercase"
                          style={{
                            background: "var(--sky-pale)",
                            color: "var(--sky-deep)",
                          }}
                        >
                          <UserCheck className="h-3 w-3" />
                          <span>Pengaju</span>
                        </span>
                      )}
                    </div>

                    {member.catatanMaba &&
                      member.catatanMaba.trim().length > 0 && (
                        <p
                          className="text-xs"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          Catatan: &ldquo;{member.catatanMaba}&rdquo;
                        </p>
                      )}
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenApprove(member, groupInfo)}
                      className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-[10px] px-3.5 py-2 font-mono text-[11px] font-bold uppercase tracking-wider text-white transition-opacity hover:opacity-90"
                      style={{ background: "var(--done)" }}
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>ACC</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenReject(member, groupInfo)}
                      className="vec-btn inline-flex cursor-pointer items-center justify-center gap-1.5 px-3 py-2 font-mono text-[11px] font-bold uppercase tracking-wider"
                      style={{ color: "var(--alert)" }}
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>Tolak</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </article>
  );
}
