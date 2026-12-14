"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  ClipboardList,
  RefreshCw,
} from "lucide-react";
import { CancelPermintaanModal } from "@/components/maba/cancel-permintaan-modal";
import { MabaPermintaanCard } from "@/components/maba/maba-permintaan-card";
import {
  ModalDialog,
  ModalDialogClose,
  ModalDialogContent,
} from "@/components/ui/dialog";
import { FolderPageFrame } from "@/components/ui/folder-page-frame";
import { isApiError } from "@/lib/api-client";
import { isValidSignaturePreviewUrl } from "@/lib/maba-dashboard-utils";
import { mabaJadwalApi } from "@/lib/maba-jadwal-api";
import { formatSlotDateLabel } from "@/lib/maba-jadwal-utils";
import { mabaPermintaanApi } from "@/lib/maba-permintaan-api";
import type { MingguMitSummary } from "@/types/maba-dashboard";
import type {
  MabaPermintaanItem,
  PermintaanStatus,
} from "@/types/maba-permintaan";

const STATUS_TABS: Array<{
  value: PermintaanStatus;
  label: string;
  emptyTitle: string;
  emptyDesc: string;
}> = [
  {
    value: "PENDING",
    label: "Menunggu ACC",
    emptyTitle: "Belum ada pengajuan yang menunggu ACC",
    emptyDesc:
      "Ajukan jadwal MIT di halaman Cari Warga agar permintaanmu masuk ke daftar tunggu persetujuan warga.",
  },
  {
    value: "APPROVED",
    label: "Disetujui",
    emptyTitle: "Belum ada permintaan yang disetujui",
    emptyDesc:
      "Permintaan yang sudah di-ACC warga akan tampil di sini beserta waktu, lokasi final, dan link Google Maps.",
  },
  {
    value: "REJECTED",
    label: "Ditolak",
    emptyTitle: "Tidak ada permintaan yang ditolak",
    emptyDesc:
      "Jika warga menolak pengajuan, keterangan alasannya akan muncul di tab ini agar kamu bisa cari jadwal lain.",
  },
  {
    value: "CANCELLED",
    label: "Dibatalkan",
    emptyTitle: "Tidak ada permintaan yang dibatalkan",
    emptyDesc: "Riwayat pengajuan atau jadwal yang dibatalkan akan tercatat di sini.",
  },
  {
    value: "COMPLETED",
    label: "Selesai",
    emptyTitle: "Belum ada pertemuan MIT yang selesai",
    emptyDesc:
      "Pertemuan yang sudah dikonfirmasi selesai oleh warga akan tercatat sebagai tanda tangan sah di sini.",
  },
];

const STATUS_TAB_VALUES = STATUS_TABS.map((tab) => tab.value);

function isPermintaanStatus(value: string | null): value is PermintaanStatus {
  return value !== null && (STATUS_TAB_VALUES as string[]).includes(value);
}

export function MabaPermintaanManager() {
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

  const [mingguList, setMingguList] = useState<MingguMitSummary[]>([]);
  const [selectedMingguId, setSelectedMingguId] = useState<string>("");

  const [items, setItems] = useState<MabaPermintaanItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const [cancellingItem, setCancellingItem] = useState<MabaPermintaanItem | null>(
    null,
  );
  const [signatureItem, setSignatureItem] = useState<MabaPermintaanItem | null>(
    null,
  );

  // Load Minggu options for backend ?mingguId= filter
  useEffect(() => {
    let active = true;
    async function loadMinggu() {
      try {
        const list = await mabaJadwalApi.listMinggu();
        if (!active) return;
        setMingguList(list);
      } catch {
        // Non-blocking: minggu dropdown just stays on "Semua Minggu"
      }
    }
    void loadMinggu();
    return () => {
      active = false;
    };
  }, []);

  // Load all requests for current Maba (optionally filtered by ?mingguId=)
  useEffect(() => {
    let active = true;

    async function loadPermintaan() {
      try {
        const data = await mabaPermintaanApi.list({
          mingguId: selectedMingguId ? Number(selectedMingguId) : undefined,
        });
        if (!active) return;
        setItems(data);
        setError(null);
      } catch (err) {
        if (!active) return;
        setError(
          isApiError(err)
            ? err.message
            : "Gagal memuat daftar permintaan MIT Anda.",
        );
      } finally {
        if (active) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    }

    void loadPermintaan();

    return () => {
      active = false;
    };
  }, [selectedMingguId, reloadNonce]);

  const countsByStatus = useMemo(() => {
    const counts: Record<PermintaanStatus, number> = {
      PENDING: 0,
      APPROVED: 0,
      REJECTED: 0,
      CANCELLED: 0,
      COMPLETED: 0,
    };
    for (const item of items) {
      counts[item.status] += 1;
    }
    return counts;
  }, [items]);

  const visibleItems = useMemo(
    () => items.filter((item) => item.status === activeTab),
    [items, activeTab],
  );

  const activeTabMeta = useMemo(
    () => STATUS_TABS.find((t) => t.value === activeTab) ?? STATUS_TABS[0]!,
    [activeTab],
  );

  const signaturePreviews = (signatureItem?.ttdList ?? []).map((t) => ({
    id: t.id,
    url: isValidSignaturePreviewUrl(t.ttdDigitalUrl),
    wargaNama:
      signatureItem?.pesertaWarga.find((w) => w.id === t.wargaId)?.nama ??
      "Warga",
  }));

  function handleRefresh() {
    setRefreshing(true);
    setReloadNonce((n) => n + 1);
  }

  return (
    <>
      <FolderPageFrame title="PERMINTAANKU">
        {/* Top Control Card: 5 Status Tabs + Minggu Filter + Refresh */}
        <section className="vec-card overflow-hidden">
          <div
            style={{
              background: "var(--card-soft-bg)",
              borderColor: "var(--divider)",
            }}
            className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 sm:px-5"
          >
            <span className="vec-badge font-mono text-[11px] font-bold uppercase tracking-wider">
              <ClipboardList className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
              <span>STATUS PERMINTAAN MIT</span>
            </span>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedMingguId}
                onChange={(e) => {
                  setSelectedMingguId(e.target.value);
                  setLoading(true);
                }}
                aria-label="Filter minggu MIT"
                className="mit-input h-8 cursor-pointer px-2.5 font-mono text-[11px] font-bold"
              >
                <option value="">Semua Minggu</option>
                {mingguList.map((m) => (
                  <option key={m.id} value={String(m.id)}>
                    Minggu {m.nomorMinggu}
                    {m.isActive ? " (Aktif)" : ""}
                  </option>
                ))}
              </select>

              <button
                type="button"
                disabled={refreshing || loading}
                onClick={handleRefresh}
                aria-label="Muat ulang daftar permintaan"
                title="Muat ulang"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--border-soft)] bg-[var(--btn-bg)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--btn-hover)] hover:text-[var(--text-primary)] disabled:opacity-50"
              >
                <RefreshCw
                  className={
                    refreshing ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"
                  }
                />
              </button>
            </div>
          </div>

          {/* 5 Status Tabs */}
          <div
            role="tablist"
            aria-label="Filter status permintaan MIT"
            className="flex items-center gap-1.5 overflow-x-auto px-4 py-3 sm:px-5"
          >
            {STATUS_TABS.map((tab) => {
              const active = activeTab === tab.value;
              const count = countsByStatus[tab.value];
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
                          background:
                            "linear-gradient(90deg, #4B6982, #73B0D0)",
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
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Body: Loading / Error / Empty / Cards */}
        {loading ? (
          <div
            role="status"
            aria-label="Memuat daftar permintaan"
            className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
          >
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="vec-card h-[240px] animate-pulse space-y-3 p-5"
              >
                <div className="flex justify-between">
                  <div className="h-5 w-24 rounded-full bg-[var(--track-bg)]" />
                  <div className="h-4 w-10 rounded bg-[var(--track-bg)]" />
                </div>
                <div className="h-6 w-2/3 rounded bg-[var(--track-bg)]" />
                <div className="h-16 w-full rounded-[12px] bg-[var(--track-bg)]/70" />
                <div className="h-9 w-full rounded-[11px] bg-[var(--track-bg)]" />
              </div>
            ))}
          </div>
        ) : error ? (
          <section className="vec-card flex flex-col items-center justify-center gap-3 p-8 text-center">
            <div
              style={{ background: "var(--alert-soft)", color: "var(--alert)" }}
              className="flex h-11 w-11 items-center justify-center rounded-full"
            >
              <AlertCircle className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Gagal memuat daftar permintaan
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">{error}</p>
            </div>
            <button
              type="button"
              onClick={handleRefresh}
              className="vec-btn px-4 py-2 font-mono text-xs font-bold"
            >
              Coba Lagi
            </button>
          </section>
        ) : visibleItems.length === 0 ? (
          <section className="vec-card flex flex-col items-center justify-center gap-3.5 p-10 text-center">
            <div
              style={{
                background: "var(--sky-pale)",
                color: "var(--sky-deep)",
                borderColor: "var(--badge-border)",
              }}
              className="flex h-12 w-12 items-center justify-center rounded-2xl border"
            >
              <ClipboardList className="h-5 w-5" />
            </div>
            <div className="max-w-md space-y-1">
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                {activeTabMeta.emptyTitle}
              </h2>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                {activeTabMeta.emptyDesc}
              </p>
            </div>
            <Link
              href="/maba/cari"
              className="inline-flex items-center gap-2 rounded-[11px] bg-gradient-to-r from-[#4B6982] to-[#73B0D0] px-4 py-2 font-mono text-xs font-bold text-white shadow-sm transition-all hover:brightness-105"
            >
              <span>Cari Jadwal Warga</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </section>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {visibleItems.map((item) => (
              <MabaPermintaanCard
                key={item.id}
                item={item}
                onRequestCancel={setCancellingItem}
                onPreviewSignature={setSignatureItem}
              />
            ))}
          </div>
        )}
      </FolderPageFrame>

      {/* Cancel Modal */}
      <CancelPermintaanModal
        item={cancellingItem}
        open={cancellingItem !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setCancellingItem(null);
        }}
        onCancelled={() => {
          setRefreshing(true);
          setReloadNonce((n) => n + 1);
        }}
      />

      {/* Signature Preview Modal (for COMPLETED tab) */}
      <ModalDialog
        open={signatureItem !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setSignatureItem(null);
        }}
      >
        <ModalDialogContent
          title={
            signatureItem
              ? `BUKTI TTD SAH · MINGGU ${signatureItem.minggu.nomorMinggu}`
              : "BUKTI TTD SAH"
          }
          bodyClassName="space-y-4"
        >
          {signatureItem && (
            <>
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-[var(--text-primary)]">
                  {signatureItem.kelompok?.namaKelompok ?? "Kelompok Warga"}
                </h3>
                <p className="font-mono text-xs text-[var(--text-secondary)]">
                  {signatureItem.pesertaWarga.length} warga ·{" "}
                  {formatSlotDateLabel(signatureItem.tanggalUsulan)}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {signaturePreviews.map((sig) => (
                  <div
                    key={sig.id}
                    className="space-y-1.5 rounded-[14px] border border-[var(--border-soft)] bg-white p-3"
                  >
                    {sig.url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={sig.url}
                        alt={`Tanda tangan digital ${sig.wargaNama}`}
                        className="mx-auto max-h-40 w-auto object-contain"
                      />
                    ) : (
                      <p className="py-6 text-center text-xs text-[var(--text-muted)]">
                        TTD tidak tersedia
                      </p>
                    )}
                    <p className="text-center font-mono text-[10.5px] font-bold text-[var(--text-secondary)]">
                      {sig.wargaNama}
                    </p>
                  </div>
                ))}
              </div>

              <div className="flex justify-end">
                <ModalDialogClose>Tutup</ModalDialogClose>
              </div>
            </>
          )}
        </ModalDialogContent>
      </ModalDialog>
    </>
  );
}
