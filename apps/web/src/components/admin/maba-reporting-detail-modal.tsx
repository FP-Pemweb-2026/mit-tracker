"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  FileSignature,
  Mail,
  Phone,
  RefreshCw,
} from "lucide-react";
import {
  ModalDialog,
  ModalDialogClose,
  ModalDialogContent,
} from "@/components/ui/dialog";
import { adminReportingApi } from "@/lib/admin-reporting-api";
import { isApiError } from "@/lib/api-client";
import { computeSafePercent } from "@/lib/maba-dashboard-utils";
import type { ReportingMabaDetailResponse } from "@/types/admin-reporting";

export function MabaReportingDetailModal({
  mabaId,
  mingguId,
  open,
  onOpenChange,
}: {
  mabaId: number | null;
  mingguId?: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [detail, setDetail] = useState<ReportingMabaDetailResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);

  useEffect(() => {
    if (!open || mabaId === null) {
      return;
    }

    let active = true;
    const targetMabaId = mabaId;

    async function loadDetail() {
      try {
        const data = await adminReportingApi.getMabaDetail(targetMabaId, mingguId);
        if (!active) return;
        setDetail(data);
        setError(null);
      } catch (err) {
        if (!active) return;
        setError(
          isApiError(err) ? err.message : "Gagal memuat ringkasan progres Maba.",
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadDetail();

    return () => {
      active = false;
    };
  }, [open, mabaId, mingguId, retryNonce]);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setError(null);
    }
    onOpenChange(nextOpen);
  }

  const isLoadingView = loading || (open && mabaId !== null && !detail && !error);
  const isStaleDetail = detail !== null && mabaId !== null && detail.maba.id !== mabaId;
  const effectiveMingguId = mingguId ?? detail?.minggu?.id;
  const detailHref =
    mabaId !== null
      ? `/admin/reporting/${mabaId}${effectiveMingguId ? `?mingguId=${effectiveMingguId}` : ""}`
      : "/admin/reporting";

  return (
    <ModalDialog open={open} onOpenChange={handleOpenChange}>
      <ModalDialogContent
        title={
          detail && !isStaleDetail
            ? `RINGKASAN PROGRES MABA · ${detail.maba.nimNrp}`
            : "RINGKASAN PROGRES MABA"
        }
        className="max-w-2xl"
        bodyClassName="space-y-4"
      >
        {isLoadingView || isStaleDetail ? (
          <div className="space-y-3" role="status" aria-label="Memuat ringkasan Maba">
            <div className="h-14 w-full animate-pulse rounded-[12px] bg-[var(--track-bg)]" />
            <div className="grid grid-cols-3 gap-2.5">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="h-20 animate-pulse rounded-[12px] bg-[var(--track-bg)]"
                />
              ))}
            </div>
            <div className="h-28 w-full animate-pulse rounded-[12px] bg-[var(--track-bg)]" />
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center gap-3 py-6 text-center">
            <div
              style={{ background: "var(--alert-soft)", color: "var(--alert)" }}
              className="flex h-10 w-10 items-center justify-center rounded-full"
            >
              <AlertCircle className="h-5 w-5" />
            </div>
            <p className="text-sm font-bold text-[var(--text-primary)]">
              Gagal memuat ringkasan Maba
            </p>
            <p className="text-xs text-[var(--text-secondary)]">{error}</p>
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                setError(null);
                setRetryNonce((n) => n + 1);
              }}
              className="vec-btn inline-flex items-center gap-1.5 px-3.5 py-2 font-mono text-xs font-bold"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Coba Lagi</span>
            </button>
          </div>
        ) : detail ? (
          <>
            {/* Maba Profile Header */}
            <div
              style={{
                background: "var(--card-soft-bg)",
                borderColor: "var(--border-soft)",
              }}
              className="rounded-[13px] border p-4 space-y-2"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-lg font-bold leading-snug text-[var(--text-primary)]">
                    {detail.maba.nama}
                  </h3>
                  <p className="font-mono text-xs font-semibold text-[var(--sky-deep)]">
                    {detail.maba.nimNrp}
                  </p>
                </div>

                {detail.minggu && (
                  <span
                    style={{
                      background: "var(--sky-pale)",
                      color: "var(--sky-deep)",
                    }}
                    className="rounded-full px-2.5 py-1 font-mono text-[10.5px] font-bold uppercase"
                  >
                    Minggu {detail.minggu.nomorMinggu}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--text-secondary)]">
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-[var(--sky-logo)]" />
                  <span>{detail.maba.email}</span>
                </span>
                {detail.maba.noKontak?.trim() && (
                  <span className="inline-flex items-center gap-1.5 font-mono">
                    <Phone className="h-3.5 w-3.5 text-[var(--sky-logo)]" />
                    <span>{detail.maba.noKontak}</span>
                  </span>
                )}
              </div>
            </div>

            {/* 3 Summary Metrics */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div
                style={{
                  background: "var(--subcard-bg)",
                  borderColor: "var(--border-soft)",
                }}
                className="rounded-[12px] border p-3"
              >
                <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  Total TTD Sah
                </p>
                <p className="mt-1 text-2xl font-bold text-[var(--text-primary)] tabular-nums">
                  {detail.ringkasan.totalTtdSah}
                  {detail.ringkasan.totalTargetThreshold > 0 && (
                    <span className="font-mono text-xs font-semibold text-[var(--text-muted)]">
                      /{detail.ringkasan.totalTargetThreshold}
                    </span>
                  )}
                </p>
              </div>

              <div
                style={{
                  background: "var(--subcard-bg)",
                  borderColor: "var(--border-soft)",
                }}
                className="rounded-[12px] border p-3"
              >
                <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  Target Mingguan
                </p>
                <div className="mt-1 flex items-baseline justify-between gap-2">
                  <span className="text-2xl font-bold text-[var(--text-primary)] tabular-nums">
                    {detail.ringkasan.mingguTercapai}
                    <span className="font-mono text-xs font-semibold text-[var(--text-muted)]">
                      /{detail.ringkasan.mingguTarget}
                    </span>
                  </span>
                  <span
                    style={
                      detail.ringkasan.memenuhiMinggu
                        ? { background: "var(--done-soft)", color: "var(--done)" }
                        : { background: "var(--alert-soft)", color: "var(--alert)" }
                    }
                    className="rounded-full px-2 py-0.5 font-mono text-[10px] font-bold uppercase"
                  >
                    {detail.ringkasan.memenuhiMinggu ? "Memenuhi" : "Belum"}
                  </span>
                </div>
              </div>

              <div
                style={{
                  background: "var(--subcard-bg)",
                  borderColor: "var(--border-soft)",
                }}
                className="rounded-[12px] border p-3"
              >
                <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  Threshold Angkatan
                </p>
                <div className="mt-1.5">
                  <span
                    style={
                      detail.ringkasan.memenuhiThreshold
                        ? { background: "var(--done-soft)", color: "var(--done)" }
                        : {
                            background: "var(--pending-soft)",
                            color: "var(--pending-text)",
                          }
                    }
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-mono text-[11px] font-bold uppercase"
                  >
                    {detail.ringkasan.memenuhiThreshold ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Lengkap</span>
                      </>
                    ) : (
                      <span>Belum Lengkap</span>
                    )}
                  </span>
                </div>
              </div>
            </div>

            {/* Breakdown Threshold per Angkatan */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  Breakdown Threshold per Angkatan ({detail.thresholdAngkatan.length})
                </h4>
              </div>

              {detail.thresholdAngkatan.length === 0 ? (
                <p className="rounded-[12px] border border-[var(--border-soft)] p-3 text-xs text-[var(--text-secondary)]">
                  Belum ada threshold angkatan yang diatur panitia.
                </p>
              ) : (
                <div className="grid max-h-[200px] grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3">
                  {detail.thresholdAngkatan.map((k) => {
                    const pct = computeSafePercent(k.tercapai, k.target);
                    return (
                      <div
                        key={k.angkatan}
                        style={{
                          background: "var(--subcard-bg)",
                          borderColor: "var(--border-soft)",
                        }}
                        className="rounded-[11px] border p-2.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-1 font-mono text-[11px] font-bold">
                          <span className="truncate text-[var(--text-primary)]">
                            Angkatan {k.angkatan}
                          </span>
                          <span
                            style={{
                              color: k.terpenuhi
                                ? "var(--done)"
                                : "var(--pending-text)",
                            }}
                            className="shrink-0 text-[10px]"
                          >
                            {k.terpenuhi ? "✓" : `-${k.kekurangan}`}
                          </span>
                        </div>

                        <div className="mt-1 flex items-baseline justify-between font-mono text-[11px] tabular-nums">
                          <span className="font-bold text-[var(--text-primary)]">
                            {k.tercapai}/{k.target}
                          </span>
                          <span className="text-[10px] text-[var(--text-secondary)]">
                            {pct}%
                          </span>
                        </div>

                        <div
                          style={{ background: "var(--track-bg)" }}
                          className="mt-1.5 h-1.5 overflow-hidden rounded-full"
                        >
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${pct}%`,
                              background: k.terpenuhi
                                ? "var(--done)"
                                : "linear-gradient(90deg, #5295BB, #8FCCEC)",
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Teaser menuju halaman audit penuh */}
            <div
              style={{
                background: "var(--card-soft-bg)",
                borderColor: "var(--border-soft)",
              }}
              className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border px-3.5 py-3 text-xs"
            >
              <div className="flex items-center gap-2.5 text-[var(--text-secondary)]">
                <div
                  style={{
                    background: "var(--sky-pale)",
                    color: "var(--sky-deep)",
                  }}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px]"
                >
                  <FileSignature className="h-4 w-4" />
                </div>
                <div>
                  <p className="font-bold text-[var(--text-primary)]">
                    {detail.riwayatSelesai.length} Riwayat Pertemuan &amp; TTD Sah
                  </p>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    Buka halaman detail untuk audit daftar warga, lokasi Maps, dan pratinjau TTD digital.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <ModalDialogClose>Tutup</ModalDialogClose>
              <Link
                href={detailHref}
                onClick={() => handleOpenChange(false)}
                className="inline-flex items-center gap-1.5 rounded-[11px] bg-gradient-to-r from-[#4B6982] to-[#73B0D0] px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-sm transition hover:brightness-105"
              >
                <span>Lihat Detail &amp; Riwayat TTD</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </>
        ) : null}
      </ModalDialogContent>
    </ModalDialog>
  );
}
