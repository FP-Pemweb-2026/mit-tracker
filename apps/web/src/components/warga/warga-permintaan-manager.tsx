"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Inbox, RefreshCw, Search, Users } from "lucide-react";
import { FolderPageFrame } from "@/components/ui/folder-page-frame";
import { ApprovePermintaanModal } from "@/components/warga/approve-permintaan-modal";
import { PermintaanCard } from "@/components/warga/permintaan-card";
import { RejectPermintaanModal } from "@/components/warga/reject-permintaan-modal";
import { useToast } from "@/context/toast-context";
import { isApiError } from "@/lib/api-client";
import { padTwoDigits } from "@/lib/warga-jadwal-validation";
import {
  approveWargaPermintaan,
  fetchWargaPermintaan,
  rejectWargaPermintaan,
} from "@/lib/warga-permintaan-api";
import type {
  ApprovePermintaanPayload,
  PermintaanStatus,
  RejectPermintaanPayload,
  WargaPermintaanItem,
} from "@/types/warga-permintaan";

const STATUS_TABS: Array<{
  value: PermintaanStatus;
  label: string;
  emptyTitle: string;
  emptyDesc: string;
}> = [
  {
    value: "PENDING",
    label: "Menunggu ACC",
    emptyTitle: "Belum ada permintaan MIT yang menunggu ACC",
    emptyDesc:
      "Semua permintaan sudah diproses atau belum ada Maba yang mengajukan jadwal ke kelompok Anda. Pastikan status ketersediaan minggu ini sudah set Avail di menu Ketersediaan Saya.",
  },
  {
    value: "APPROVED",
    label: "Disetujui",
    emptyTitle: "Belum ada permintaan yang disetujui",
    emptyDesc:
      "Permintaan yang sudah Anda ACC akan tampil di sini beserta jadwal final dan warga yang hadir.",
  },
  {
    value: "REJECTED",
    label: "Ditolak",
    emptyTitle: "Tidak ada permintaan yang ditolak",
    emptyDesc: "Permintaan yang Anda tolak beserta alasannya akan tercatat di sini.",
  },
  {
    value: "CANCELLED",
    label: "Dibatalkan",
    emptyTitle: "Tidak ada permintaan yang dibatalkan",
    emptyDesc:
      "Riwayat permintaan atau jadwal yang dibatalkan (oleh Maba maupun Warga) akan tercatat di sini.",
  },
];

const TAB_VALUES = STATUS_TABS.map((tab) => tab.value);

function isPermintaanStatus(value: string | null): value is PermintaanStatus {
  return value !== null && (TAB_VALUES as string[]).includes(value);
}

export function WargaPermintaanManager() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const tabParam = searchParams.get("tab");
  const activeTab: PermintaanStatus = isPermintaanStatus(tabParam)
    ? tabParam
    : "PENDING";

  function handleTabChange(next: PermintaanStatus) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", next);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  const { showToast } = useToast();

  const [requests, setRequests] = useState<WargaPermintaanItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [reloadNonce, setReloadNonce] = useState(0);
  const [approvingTarget, setApprovingTarget] =
    useState<WargaPermintaanItem | null>(null);
  const [rejectingTarget, setRejectingTarget] =
    useState<WargaPermintaanItem | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const data = await fetchWargaPermintaan();
        if (!active) return;
        setRequests(data);
        setErrorMessage(null);
      } catch (error) {
        if (!active) return;
        setErrorMessage(
          isApiError(error)
            ? error.message
            : "Gagal memuat daftar permintaan MIT.",
        );
      } finally {
        if (active) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [reloadNonce]);

  function requestReload() {
    setRefreshing(true);
    setReloadNonce((n) => n + 1);
  }

  const counts = useMemo(() => {
    const acc: Record<PermintaanStatus, number> = {
      PENDING: 0,
      APPROVED: 0,
      REJECTED: 0,
      CANCELLED: 0,
      COMPLETED: 0,
    };
    for (const item of requests) acc[item.status] += 1;
    return acc;
  }, [requests]);

  const statusRequests = useMemo(
    () => requests.filter((item) => item.status === activeTab),
    [requests, activeTab],
  );

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return statusRequests;
    return statusRequests.filter((item) => {
      const mabaText = item.pesertaMaba
        .map((m) => `${m.nama} ${m.nimNrp}`)
        .join(" ")
        .toLowerCase();
      const wargaText = item.pesertaWarga
        .map((w) => w.nama)
        .join(" ")
        .toLowerCase();
      const catatan = (item.catatanMaba ?? "").toLowerCase();
      const lokasi = (item.lokasiUsulan ?? "").toLowerCase();
      return (
        mabaText.includes(q) ||
        wargaText.includes(q) ||
        catatan.includes(q) ||
        lokasi.includes(q)
      );
    });
  }, [statusRequests, searchQuery]);

  const groupRequestCount = useMemo(
    () => statusRequests.filter((r) => r.pesertaMaba.length > 1).length,
    [statusRequests],
  );

  const activeMeta =
    STATUS_TABS.find((tab) => tab.value === activeTab) ?? STATUS_TABS[0]!;

  async function handleApproveSubmit(
    id: number,
    payload: ApprovePermintaanPayload,
  ) {
    const res = await approveWargaPermintaan(id, payload);
    if (res.warnings && res.warnings.length > 0) {
      showToast(`Request di-ACC. Catatan: ${res.warnings.join(" ")}`, "info");
    } else {
      showToast("Permintaan MIT berhasil di-ACC.", "success");
    }
    requestReload();
  }

  async function handleRejectSubmit(
    id: number,
    payload: RejectPermintaanPayload,
  ) {
    await rejectWargaPermintaan(id, payload);
    showToast("Permintaan MIT berhasil ditolak.", "success");
    requestReload();
  }

  return (
    <FolderPageFrame title="Request Masuk">
      {/* Tabs + Search & Stats Bar */}
      <section className="vec-card overflow-hidden">
        <div
          style={{
            background: "var(--card-soft-bg)",
            borderColor: "var(--divider)",
          }}
          className="flex flex-wrap items-center justify-between gap-2.5 border-b px-4 py-3 sm:px-5"
        >
          <div className="vec-badge">
            <Inbox className="h-3.5 w-3.5" style={{ color: "var(--sky-deep)" }} />
            <span className="font-mono text-[11px] font-bold uppercase tracking-wider">
              Permintaan MIT · {activeMeta.label}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase tabular-nums"
              style={{
                background: "var(--pill-bg)",
                color: "var(--pill-text)",
              }}
            >
              {padTwoDigits(statusRequests.length)} {activeMeta.label}
            </span>

            {activeTab === "PENDING" && groupRequestCount > 0 && (
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase tabular-nums"
                style={{
                  background: "var(--sky-pale)",
                  color: "var(--sky-deep)",
                }}
              >
                <Users className="h-3 w-3" />
                {padTwoDigits(groupRequestCount)} Request Grup
              </span>
            )}

            <button
              type="button"
              disabled={loading || refreshing}
              onClick={requestReload}
              className="vec-btn inline-flex h-8 items-center justify-center gap-2 px-3 font-mono text-[11px] font-bold uppercase tracking-wider disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
              />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Status Tabs */}
        <div
          role="tablist"
          aria-label="Filter status permintaan MIT"
          className="flex items-center gap-1.5 overflow-x-auto px-4 py-3 sm:px-5"
        >
          {STATUS_TABS.map((tab) => {
            const active = activeTab === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleTabChange(tab.value)}
                style={
                  active
                    ? {
                        background: "linear-gradient(90deg, #4B6982, #73B0D0)",
                        color: "#FFFFFF",
                      }
                    : {
                        background: "var(--pill-bg)",
                        color: "var(--pill-text)",
                      }
                }
                className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 font-mono text-[11px] font-bold transition-all"
              >
                <span>{tab.label}</span>
                {!loading && (
                  <span
                    className={
                      active
                        ? "rounded-full bg-white/20 px-1.5 py-0.5 text-[10px] leading-none text-white tabular-nums"
                        : "rounded-full bg-black/5 px-1.5 py-0.5 text-[10px] leading-none tabular-nums dark:bg-white/10"
                    }
                  >
                    {counts[tab.value]}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Search */}
        <div className="px-4 pb-4 sm:px-5 sm:pb-5">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2"
              style={{ color: "var(--text-muted)" }}
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama/NRP Maba, warga, lokasi, atau catatan..."
              aria-label="Cari permintaan MIT"
              className="mit-input h-10 w-full pr-4 pl-10 text-sm"
            />
          </div>
        </div>
      </section>

      {/* Main Content */}
      <section aria-label="Daftar permintaan MIT">
        {loading ? (
          <div className="space-y-4">
            {[0, 1].map((i) => (
              <div key={i} className="vec-card space-y-3 p-5">
                <div className="h-5 w-48 animate-pulse rounded bg-[var(--track-bg)]" />
                <div className="h-16 w-full animate-pulse rounded-[12px] bg-[var(--track-bg)]" />
              </div>
            ))}
          </div>
        ) : errorMessage ? (
          <div className="vec-card p-6">
            <div className="flex items-start gap-3">
              <div
                style={{
                  background: "var(--alert-soft)",
                  color: "var(--alert)",
                }}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
              >
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div className="space-y-2">
                <p className="text-sm font-bold text-[var(--text-primary)]">
                  Gagal memuat permintaan
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  {errorMessage}
                </p>
                <button
                  type="button"
                  onClick={requestReload}
                  className="vec-btn px-3.5 py-2 font-mono text-xs font-bold"
                >
                  Coba Lagi
                </button>
              </div>
            </div>
          </div>
        ) : statusRequests.length === 0 ? (
          <div className="vec-card p-8 text-center">
            <div className="mx-auto flex max-w-md flex-col items-center gap-3">
              <span className="vec-badge font-mono text-[11px] font-bold uppercase">
                {activeMeta.label} · Kosong
              </span>
              <div className="space-y-1.5">
                <h2
                  className="text-xl font-bold"
                  style={{ color: "var(--text-primary)" }}
                >
                  {activeMeta.emptyTitle}
                </h2>
                <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
                  {activeMeta.emptyDesc}
                </p>
              </div>
              {activeTab === "PENDING" && (
                <Link
                  href="/warga/jadwal"
                  className="inline-flex items-center gap-2 rounded-[11px] px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-white transition-opacity hover:opacity-90"
                  style={{ background: "var(--sky-deep)" }}
                >
                  Kelola Ketersediaan Saya
                </Link>
              )}
            </div>
          </div>
        ) : filteredRequests.length === 0 ? (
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
            {filteredRequests.map((item, idx) => (
              <PermintaanCard
                key={item.id}
                item={item}
                index={idx}
                onOpenApprove={
                  item.status === "PENDING"
                    ? (target) => setApprovingTarget(target)
                    : undefined
                }
                onOpenReject={
                  item.status === "PENDING"
                    ? (target) => setRejectingTarget(target)
                    : undefined
                }
              />
            ))}
          </div>
        )}
      </section>

      {approvingTarget && (
        <ApprovePermintaanModal
          key={`approve-${approvingTarget.id}`}
          item={approvingTarget}
          onClose={() => setApprovingTarget(null)}
          onSubmitApprove={handleApproveSubmit}
        />
      )}

      {rejectingTarget && (
        <RejectPermintaanModal
          key={`reject-${rejectingTarget.id}`}
          item={rejectingTarget}
          onClose={() => setRejectingTarget(null)}
          onSubmitReject={handleRejectSubmit}
        />
      )}
    </FolderPageFrame>
  );
}
