"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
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
  RejectPermintaanPayload,
  WargaPermintaanItem,
} from "@/types/warga-permintaan";

export function WargaPermintaanManager() {
  const { showToast } = useToast();

  const [requests, setRequests] = useState<WargaPermintaanItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [approvingTarget, setApprovingTarget] =
    useState<WargaPermintaanItem | null>(null);
  const [rejectingTarget, setRejectingTarget] =
    useState<WargaPermintaanItem | null>(null);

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
  }, [requests, searchQuery]);

  const groupRequestCount = useMemo(
    () => requests.filter((r) => r.pesertaMaba.length > 1).length,
    [requests],
  );

  async function handleApproveSubmit(
    id: number,
    payload: ApprovePermintaanPayload,
  ) {
    const res = await approveWargaPermintaan(id, payload);
    if (res.warnings && res.warnings.length > 0) {
      showToast(
        `Request di-ACC. Catatan: ${res.warnings.join(" ")}`,
        "info",
      );
    } else {
      showToast("Permintaan MIT berhasil di-ACC.", "success");
    }
    await loadPermintaan({ silent: true });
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
              {padTwoDigits(requests.length)} Pending
            </span>

            {groupRequestCount > 0 && (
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
          </div>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2"
              style={{ color: "var(--text-muted)" }}
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama/NRP Maba, warga, lokasi, atau catatan..."
              aria-label="Cari permintaan MIT yang masuk"
              className="mit-input h-10 w-full pr-4 pl-10 text-sm"
            />
          </div>

          <button
            type="button"
            disabled={loading || refreshing}
            onClick={() => void loadPermintaan({ silent: true })}
            className="vec-btn inline-flex h-10 shrink-0 items-center justify-center gap-2 px-4 font-mono text-xs font-bold uppercase tracking-wider disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
            />
            <span>Refresh</span>
          </button>
        </div>
      </section>

      {/* Main Content */}
      <section aria-label="Daftar permintaan MIT masuk">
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
                  Gagal memuat permintaan masuk
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  {errorMessage}
                </p>
                <button
                  type="button"
                  onClick={() => void loadPermintaan()}
                  className="vec-btn px-3.5 py-2 font-mono text-xs font-bold"
                >
                  Coba Lagi
                </button>
              </div>
            </div>
          </div>
        ) : requests.length === 0 ? (
          <div className="vec-card p-8 text-center">
            <div className="mx-auto flex max-w-md flex-col items-center gap-3">
              <span className="vec-badge font-mono text-[11px] font-bold uppercase">
                Inbox Pending · Kosong
              </span>
              <div className="space-y-1.5">
                <h2
                  className="text-xl font-bold"
                  style={{ color: "var(--text-primary)" }}
                >
                  Belum ada permintaan MIT yang menunggu ACC
                </h2>
                <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
                  Semua permintaan sudah diproses atau belum ada Maba yang
                  mengajukan jadwal ke kelompok Anda. Pastikan status
                  ketersediaan minggu ini sudah set{" "}
                  <strong>Avail</strong> di menu Ketersediaan Saya.
                </p>
              </div>
              <Link
                href="/warga/jadwal"
                className="inline-flex items-center gap-2 rounded-[11px] px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-white transition-opacity hover:opacity-90"
                style={{ background: "var(--sky-deep)" }}
              >
                Kelola Ketersediaan Saya
              </Link>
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
                onOpenApprove={(target) => setApprovingTarget(target)}
                onOpenReject={(target) => setRejectingTarget(target)}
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
