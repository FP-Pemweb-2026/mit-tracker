"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, Inbox, RefreshCw, Search, Users } from "lucide-react";
import { FolderPageFrame } from "@/components/ui/folder-page-frame";
import { ApprovePermintaanModal } from "@/components/warga/approve-permintaan-modal";
import {
  GroupPermintaanCard,
  PermintaanCard,
} from "@/components/warga/permintaan-card";
import { RejectPermintaanModal } from "@/components/warga/reject-permintaan-modal";
import { useToast } from "@/context/toast-context";
import { isApiError } from "@/lib/api-client";
import { padTwoDigits } from "@/lib/warga-jadwal-validation";
import {
  approveWargaPermintaan,
  fetchWargaPermintaan,
  rejectWargaPermintaan,
} from "@/lib/warga-permintaan-api";
import {
  buildPermintaanDisplayEntries,
  isSlotQuotaFull,
  type PermintaanGroupInfo,
} from "@/lib/warga-permintaan-validation";
import type {
  ApprovePermintaanPayload,
  RejectPermintaanPayload,
  WargaPermintaanItem,
} from "@/types/warga-permintaan";

interface ActiveModalTarget {
  item: WargaPermintaanItem;
  groupInfo?: PermintaanGroupInfo;
}

export function WargaPermintaanManager() {
  const { showToast } = useToast();

  const [requests, setRequests] = useState<WargaPermintaanItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [fullSlotIds, setFullSlotIds] = useState<Set<number>>(() => new Set());
  const [approvingTarget, setApprovingTarget] =
    useState<ActiveModalTarget | null>(null);
  const [rejectingTarget, setRejectingTarget] =
    useState<ActiveModalTarget | null>(null);

  const loadPermintaan = useCallback(async (options?: { silent?: boolean }) => {
    const silent = options?.silent ?? false;
    if (silent) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setErrorMessage(null);

    try {
      const data = await fetchWargaPermintaan("PENDING");
      setRequests(data);
    } catch (error) {
      const msg = isApiError(error)
        ? error.message
        : "Gagal memuat daftar permintaan MIT yang masuk.";
      setErrorMessage(msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchWargaPermintaan("PENDING")
      .then((data) => {
        if (!active) return;
        setRequests(data);
        setErrorMessage(null);
      })
      .catch((error) => {
        if (!active) return;
        const msg = isApiError(error)
          ? error.message
          : "Gagal memuat daftar permintaan MIT yang masuk.";
        setErrorMessage(msg);
      })
      .finally(() => {
        if (!active) return;
        setLoading(false);
        setRefreshing(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return requests;
    return requests.filter((item) => {
      const nama = item.maba.nama.toLowerCase();
      const nim = item.maba.nimNrp.toLowerCase();
      const catatan = (item.catatanMaba ?? "").toLowerCase();
      const lokasi = (item.jadwal.lokasiDefault ?? "").toLowerCase();
      const kodeGrup = (item.kodeGrup ?? "").toLowerCase();
      const pengaju = (item.diajukanOleh?.nama ?? "").toLowerCase();
      return (
        nama.includes(q) ||
        nim.includes(q) ||
        catatan.includes(q) ||
        lokasi.includes(q) ||
        kodeGrup.includes(q) ||
        pengaju.includes(q)
      );
    });
  }, [requests, searchQuery]);

  const displayEntries = useMemo(
    () => buildPermintaanDisplayEntries(filteredRequests),
    [filteredRequests],
  );

  const summary = useMemo(() => {
    let fullSlotRequests = 0;
    const allEntries = buildPermintaanDisplayEntries(requests);
    const groupCount = allEntries.filter((e) => e.type === "group").length;

    for (const item of requests) {
      if (isSlotQuotaFull(item, fullSlotIds)) {
        fullSlotRequests += 1;
      }
    }
    return {
      totalPending: requests.length,
      groupCount,
      fullSlotRequests,
    };
  }, [requests, fullSlotIds]);

  async function handleApproveSubmit(
    id: number,
    payload: ApprovePermintaanPayload,
  ) {
    await approveWargaPermintaan(id, payload);
    showToast("Permintaan MIT berhasil di-ACC.", "success");
    await loadPermintaan({ silent: true });
  }

  function handleSlotFull(jadwalId: number) {
    setFullSlotIds((prev) => {
      const next = new Set(prev);
      next.add(jadwalId);
      return next;
    });
    showToast(
      "Kuota slot sudah penuh (409). Sisa request pada slot ini ditandai penuh.",
      "error",
    );
    void loadPermintaan({ silent: true });
  }

  async function handleRejectSubmit(
    id: number,
    payload: RejectPermintaanPayload,
  ) {
    await rejectWargaPermintaan(id, payload);
    setRequests((prev) => prev.filter((item) => item.id !== id));
    showToast("Permintaan MIT berhasil ditolak.", "success");
  }

  return (
    <FolderPageFrame title="Request Masuk">
      {/* Search & Stats Bar */}
      <section className="vec-card p-4 sm:p-5">
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2.5">
          <div className="vec-badge">
            <Inbox className="h-3.5 w-3.5" style={{ color: "var(--sky-deep)" }} />
            <span className="font-mono text-[11px] font-bold uppercase tracking-wider">
              Permintaan Menunggu ACC
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase tabular-nums"
              style={{
                background: "var(--pending-soft)",
                color: "var(--pending)",
              }}
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ background: "var(--pending)" }}
              />
              {padTwoDigits(summary.totalPending)} Pending
            </span>

            {summary.groupCount > 0 && (
              <span
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase tabular-nums"
                style={{
                  background: "var(--sky-pale)",
                  color: "var(--sky-deep)",
                  border: "1px solid var(--badge-border)",
                }}
              >
                <Users className="h-3 w-3" />
                {padTwoDigits(summary.groupCount)} Pengajuan Grup
              </span>
            )}

            {summary.fullSlotRequests > 0 && (
              <span
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase tabular-nums"
                style={{
                  background: "var(--alert-soft)",
                  color: "var(--alert)",
                }}
              >
                {padTwoDigits(summary.fullSlotRequests)} Slot Penuh
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex-1 space-y-1.5">
            <label
              htmlFor="cari-permintaan-maba"
              className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider"
              style={{ color: "var(--text-secondary)" }}
            >
              <Search className="h-3.5 w-3.5" />
              <span>Cari Permintaan Maba / Grup</span>
            </label>
            <input
              id="cari-permintaan-maba"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama maba, NIM/NRP, kode grup, lokasi, atau catatan..."
              className="mit-input h-10 w-full max-w-md px-3 text-sm"
            />
          </div>

          <button
            type="button"
            disabled={loading || refreshing}
            onClick={() => void loadPermintaan({ silent: true })}
            className="vec-btn inline-flex h-10 items-center justify-center gap-1.5 px-4 font-mono text-xs font-bold uppercase tracking-wider disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
            />
            <span>{refreshing ? "Memuat..." : "Muat Ulang"}</span>
          </button>
        </div>
      </section>

      {summary.fullSlotRequests > 0 && (
        <div
          role="status"
          className="vec-card flex items-start gap-2.5 px-4 py-3 text-sm font-medium"
          style={{
            background: "var(--pending-soft)",
            borderColor: "var(--pending)",
            color: "var(--text-primary)",
          }}
        >
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0"
            style={{ color: "var(--alert)" }}
          />
          <p>
            Terdapat{" "}
            <strong className="font-mono" style={{ color: "var(--alert)" }}>
              {summary.fullSlotRequests} permintaan Pending
            </strong>{" "}
            pada slot yang kuotanya sudah penuh. Kamu dapat menolaknya dengan
            alasan singkat agar Maba bisa memilih slot lain.
          </p>
        </div>
      )}

      {/* Request List */}
      <section aria-label="Daftar permintaan MIT pending">
        {loading ? (
          <div className="space-y-4">
            {[0, 1].map((idx) => (
              <div key={idx} className="vec-card space-y-3 p-5">
                <div
                  className="h-4 w-40 rounded-full"
                  style={{ background: "var(--pill-bg)" }}
                />
                <div
                  className="h-6 w-64 rounded-[8px]"
                  style={{ background: "var(--pill-bg)" }}
                />
                <div
                  className="h-16 w-full rounded-[12px]"
                  style={{ background: "var(--subcard-bg)" }}
                />
              </div>
            ))}
          </div>
        ) : errorMessage ? (
          <div className="vec-card p-6">
            <div className="flex items-start gap-3">
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px]"
                style={{
                  background: "var(--alert-soft)",
                  color: "var(--alert)",
                }}
              >
                <AlertTriangle className="h-4 w-4" />
              </div>
              <div className="space-y-2">
                <h2
                  className="text-lg font-bold"
                  style={{ color: "var(--text-primary)" }}
                >
                  Gagal memuat permintaan MIT masuk
                </h2>
                <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
                  {errorMessage}
                </p>
                <button
                  type="button"
                  onClick={() => void loadPermintaan()}
                  className="vec-btn inline-flex items-center gap-1.5 px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider"
                >
                  Coba Lagi
                </button>
              </div>
            </div>
          </div>
        ) : requests.length === 0 ? (
          <div className="vec-card p-5 sm:p-6">
            <div
              className="flex flex-col items-center justify-center gap-4 rounded-[14px] border border-dashed px-5 py-10 text-center"
              style={{
                background: "var(--subcard-bg)",
                borderColor: "var(--border-strong)",
              }}
            >
              <span className="vec-badge font-mono text-[11px] font-bold uppercase">
                Inbox Pending · Kosong
              </span>
              <div className="max-w-md space-y-1.5">
                <h2
                  className="text-xl font-bold"
                  style={{ color: "var(--text-primary)" }}
                >
                  Belum ada permintaan MIT yang menunggu ACC
                </h2>
                <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
                  Semua permintaan sudah diproses atau belum ada Maba yang
                  mengajukan jadwal. Pastikan slot ketersediaanmu terbuka di
                  menu Jadwal Saya.
                </p>
              </div>
              <Link
                href="/warga/jadwal"
                className="inline-flex items-center gap-2 rounded-[11px] px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-white transition-opacity hover:opacity-90"
                style={{ background: "var(--sky-deep)" }}
              >
                Kelola Jadwal Ketersediaan
              </Link>
            </div>
          </div>
        ) : displayEntries.length === 0 ? (
          <div className="vec-card p-6 text-center">
            <p
              className="text-base font-bold"
              style={{ color: "var(--text-primary)" }}
            >
              Tidak ada permintaan yang cocok dengan &ldquo;{searchQuery}&rdquo;
            </p>
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="vec-btn mt-3 px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider"
            >
              Reset Pencarian
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {displayEntries.map((entry, idx) =>
              entry.type === "group" ? (
                <GroupPermintaanCard
                  key={entry.key}
                  groupInfo={entry.groupInfo}
                  index={idx}
                  isSlotFull={isSlotQuotaFull(
                    entry.groupInfo.members[0]!,
                    fullSlotIds,
                  )}
                  onOpenApprove={(item, groupInfo) =>
                    setApprovingTarget({ item, groupInfo })
                  }
                  onOpenReject={(item, groupInfo) =>
                    setRejectingTarget({ item, groupInfo })
                  }
                />
              ) : (
                <PermintaanCard
                  key={entry.key}
                  item={entry.item}
                  index={idx}
                  isSlotFull={isSlotQuotaFull(entry.item, fullSlotIds)}
                  groupInfo={entry.groupInfo}
                  onOpenApprove={(item, groupInfo) =>
                    setApprovingTarget({ item, groupInfo })
                  }
                  onOpenReject={(item, groupInfo) =>
                    setRejectingTarget({ item, groupInfo })
                  }
                />
              ),
            )}
          </div>
        )}
      </section>

      {approvingTarget && (
        <ApprovePermintaanModal
          key={`approve-${approvingTarget.item.id}`}
          item={approvingTarget.item}
          isSlotFull={isSlotQuotaFull(approvingTarget.item, fullSlotIds)}
          groupInfo={approvingTarget.groupInfo}
          onClose={() => setApprovingTarget(null)}
          onSubmitApprove={handleApproveSubmit}
          onSlotFull={handleSlotFull}
        />
      )}

      {rejectingTarget && (
        <RejectPermintaanModal
          key={`reject-${rejectingTarget.item.id}`}
          item={rejectingTarget.item}
          isSlotFull={isSlotQuotaFull(rejectingTarget.item, fullSlotIds)}
          groupInfo={rejectingTarget.groupInfo}
          onClose={() => setRejectingTarget(null)}
          onSubmitReject={handleRejectSubmit}
        />
      )}
    </FolderPageFrame>
  );
}
