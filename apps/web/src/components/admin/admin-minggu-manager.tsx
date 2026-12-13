"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { ActivateMingguModal } from "@/components/admin/activate-minggu-modal";
import { DeleteMingguModal } from "@/components/admin/delete-minggu-modal";
import { MingguFormModal } from "@/components/admin/minggu-form-modal";
import { CelestialBackdrop } from "@/components/ui/celestial-backdrop";
import { FolderPageFrame } from "@/components/ui/folder-page-frame";
import { useToast } from "@/context/toast-context";
import { adminMingguApi } from "@/lib/admin-minggu-api";
import {
  formatRentangMinggu,
  padTwoDigits,
} from "@/lib/admin-minggu-validation";
import { isApiError } from "@/lib/api-client";
import type {
  AdminMingguItem,
  CreateAdminMingguPayload,
  UpdateAdminMingguPayload,
} from "@/types/admin-minggu";

export function AdminMingguManager() {
  const { showToast } = useToast();

  const [items, setItems] = useState<AdminMingguItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Modal states
  const [formModal, setFormModal] = useState<{
    mode: "create" | "edit";
    editingItem: AdminMingguItem | null;
  } | null>(null);
  const [activatingWeek, setActivatingWeek] = useState<AdminMingguItem | null>(
    null,
  );
  const [deletingWeek, setDeletingWeek] = useState<AdminMingguItem | null>(null);

  const loadMinggu = useCallback(async (options?: { silent?: boolean }) => {
    const silent = options?.silent ?? false;
    if (silent) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setErrorMessage(null);

    try {
      const data = await adminMingguApi.list();
      setItems(data);
    } catch (error) {
      const msg = isApiError(error)
        ? error.message
        : "Gagal memuat daftar periode minggu MIT.";
      setErrorMessage(msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    adminMingguApi
      .list()
      .then((data) => {
        if (!active) return;
        setItems(data);
        setErrorMessage(null);
      })
      .catch((error) => {
        if (!active) return;
        const msg = isApiError(error)
          ? error.message
          : "Gagal memuat daftar periode minggu MIT.";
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

  const currentActiveWeek = useMemo(
    () => items.find((m) => m.isActive) ?? null,
    [items],
  );

  async function handleCreateSubmit(payload: CreateAdminMingguPayload) {
    try {
      const created = await adminMingguApi.create(payload);
      await loadMinggu({ silent: true });
      showToast(
        `Minggu ${created.nomorMinggu} berhasil ditambahkan.`,
        "success",
      );
    } catch (error) {
      if (isApiError(error) && error.status === 409) {
        showToast(error.message, "error");
      }
      throw error;
    }
  }

  async function handleEditSubmit(
    id: number,
    payload: UpdateAdminMingguPayload,
  ) {
    try {
      const updated = await adminMingguApi.update(id, payload);
      await loadMinggu({ silent: true });
      showToast(
        `Minggu ${updated.nomorMinggu} berhasil diperbarui.`,
        "success",
      );
    } catch (error) {
      if (isApiError(error) && error.status === 409) {
        showToast(error.message, "error");
      }
      throw error;
    }
  }

  async function handleConfirmActivate(id: number) {
    try {
      const updated = await adminMingguApi.setActive(id);
      await loadMinggu({ silent: true });
      showToast(
        `Minggu ${updated.nomorMinggu} sekarang menjadi Minggu Aktif.`,
        "success",
      );
    } catch (error) {
      if (isApiError(error)) {
        showToast(error.message, "error");
      }
      throw error;
    }
  }

  async function handleConfirmDelete(id: number) {
    try {
      await adminMingguApi.remove(id);
      setItems((prev) => prev.filter((item) => item.id !== id));
      showToast("Periode minggu berhasil dihapus.", "success");
    } catch (error) {
      if (isApiError(error)) {
        showToast(error.message, "error");
      }
      throw error;
    }
  }

  return (
    <FolderPageFrame title="PERIODE MINGGU">
      <div className="space-y-4">
        {/* Top Hero / Header Card */}
        <section className="vec-card relative overflow-hidden p-5 sm:p-6">
          <CelestialBackdrop compact />
          <div className="relative z-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="space-y-1.5">
              <span className="vec-badge font-mono text-[11px] font-bold uppercase tracking-wider">
                <CalendarDays className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
                <span>ADMIN · KONFIGURASI MINGGU MIT</span>
              </span>
              <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)] sm:text-2xl">
                Kelola Periode Minggu MIT
              </h1>
              <p className="max-w-xl text-sm text-[var(--text-secondary)]">
                Atur daftar minggu MIT, rentang tanggal, target minimal warga
                per minggu, serta tentukan Minggu Aktif yang sedang berjalan.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
              <button
                type="button"
                disabled={loading || refreshing}
                onClick={() => void loadMinggu({ silent: true })}
                className="vec-btn inline-flex items-center gap-1.5 px-3 py-2 font-mono text-xs font-bold disabled:cursor-not-allowed disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
                />
                <span>{refreshing ? "Memuat..." : "Muat Ulang"}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setFormModal({ mode: "create", editingItem: null })
                }
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-[11px] bg-gradient-to-r from-[#4B6982] to-[#73B0D0] px-4 py-2 font-mono text-xs font-bold text-white shadow-[0_8px_18px_-6px_rgba(74,141,179,0.5)] transition-all hover:brightness-105"
              >
                <Plus className="h-4 w-4" />
                <span>Tambah Periode</span>
              </button>
            </div>
          </div>
        </section>

        {/* KPI Summary Row */}
        <section
          aria-label="Ringkasan periode minggu"
          className="grid grid-cols-1 gap-3.5 sm:grid-cols-3"
        >
          <div className="vec-card p-4">
            <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Total Periode Minggu
            </p>
            <p className="mt-1 text-3xl font-bold text-[var(--text-primary)] tabular-nums">
              {loading ? "—" : padTwoDigits(items.length)}
            </p>
          </div>

          <div className="vec-card p-4">
            <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Minggu Aktif Saat Ini
            </p>
            <p
              style={{ color: currentActiveWeek ? "var(--done)" : undefined }}
              className="mt-1 text-2xl font-bold text-[var(--text-primary)]"
            >
              {loading
                ? "—"
                : currentActiveWeek
                  ? `Minggu ${currentActiveWeek.nomorMinggu}`
                  : "Belum Ada"}
            </p>
            {currentActiveWeek && (
              <p className="mt-0.5 font-mono text-[11px] text-[var(--text-muted)]">
                {formatRentangMinggu(
                  currentActiveWeek.tanggalMulai,
                  currentActiveWeek.tanggalSelesai,
                )}
              </p>
            )}
          </div>

          <div className="vec-card p-4">
            <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Target Min. Minggu Aktif
            </p>
            <p className="mt-1 text-3xl font-bold text-[var(--sky-deep)] tabular-nums">
              {loading
                ? "—"
                : currentActiveWeek
                  ? `${currentActiveWeek.targetMinWarga}`
                  : "8"}
              <span className="ml-1.5 text-sm font-semibold text-[var(--text-secondary)]">
                warga
              </span>
            </p>
          </div>
        </section>

        {/* Data Table Container */}
        <section aria-label="Daftar periode minggu MIT" className="vec-card overflow-hidden">
          <div
            style={{
              background: "var(--card-soft-bg)",
              borderColor: "var(--divider)",
            }}
            className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3"
          >
            <span className="vec-badge font-mono text-[11px] font-bold uppercase tracking-wider">
              <CalendarDays className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
              <span>DAFTAR PERIODE MINGGU</span>
            </span>
            <span className="font-mono text-[11px] font-bold text-[var(--text-secondary)] tabular-nums">
              {loading ? "..." : `${items.length} PERIODE`}
            </span>
          </div>

          {loading ? (
            <div className="space-y-3 p-5">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  style={{ background: "var(--pill-bg)" }}
                  className="h-12 w-full animate-pulse rounded-[10px]"
                />
              ))}
            </div>
          ) : errorMessage ? (
            <div className="p-6">
              <div className="flex items-start gap-3">
                <div
                  style={{
                    background: "var(--alert-soft)",
                    color: "var(--alert)",
                  }}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px]"
                >
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div className="space-y-2">
                  <h2 className="text-base font-bold text-[var(--text-primary)]">
                    Gagal memuat periode minggu
                  </h2>
                  <p className="text-sm text-[var(--text-secondary)]">
                    {errorMessage}
                  </p>
                  <button
                    type="button"
                    onClick={() => void loadMinggu()}
                    className="vec-btn inline-flex items-center gap-1.5 px-3.5 py-2 font-mono text-xs font-bold"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Coba Lagi</span>
                  </button>
                </div>
              </div>
            </div>
          ) : items.length === 0 ? (
            <div className="p-8 text-center">
              <div
                style={{
                  background: "var(--card-soft-bg)",
                  borderColor: "var(--border-strong)",
                }}
                className="mx-auto flex max-w-md flex-col items-center gap-3 rounded-[14px] border border-dashed px-6 py-8"
              >
                <span className="vec-badge font-mono text-[11px] font-bold uppercase tracking-wider">
                  BELUM ADA PERIODE
                </span>
                <h2 className="text-lg font-bold text-[var(--text-primary)]">
                  Daftar Minggu MIT masih kosong
                </h2>
                <p className="text-sm text-[var(--text-secondary)]">
                  Tambahkan periode minggu pertama agar Warga dapat membuka
                  jadwal ketersediaan dan Maba bisa mulai mengajukan MIT.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setFormModal({ mode: "create", editingItem: null })
                  }
                  className="mt-1 inline-flex cursor-pointer items-center gap-1.5 rounded-[11px] bg-gradient-to-r from-[#4B6982] to-[#73B0D0] px-4 py-2 font-mono text-xs font-bold text-white shadow-[0_8px_18px_-6px_rgba(74,141,179,0.5)] transition-all hover:brightness-105"
                >
                  <Plus className="h-4 w-4" />
                  <span>Tambah Periode Pertama</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                <thead>
                  <tr
                    style={{
                      background: "var(--card-soft-bg)",
                      borderColor: "var(--divider)",
                    }}
                    className="border-b font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
                  >
                    <th className="px-4 py-3">Minggu</th>
                    <th className="px-4 py-3">Rentang Tanggal</th>
                    <th className="px-4 py-3">Target Min. Warga</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody
                  style={{ borderColor: "var(--divider)" }}
                  className="divide-y"
                >
                  {items.map((item) => (
                    <tr
                      key={item.id}
                      style={
                        item.isActive
                          ? { background: "var(--todo-nearest-bg)" }
                          : undefined
                      }
                      className="transition-colors hover:bg-[var(--sky-pale)]/40"
                    >
                      <td className="px-4 py-3.5 align-middle">
                        <div className="flex items-center gap-2">
                          <span
                            style={{
                              background: item.isActive
                                ? "var(--done-soft)"
                                : "var(--pill-bg)",
                              color: item.isActive
                                ? "var(--done)"
                                : "var(--pill-text)",
                            }}
                            className="inline-flex rounded-[8px] px-2 py-0.5 font-mono text-xs font-bold tabular-nums"
                          >
                            WK {padTwoDigits(item.nomorMinggu)}
                          </span>
                          <span className="font-bold text-[var(--text-primary)]">
                            Minggu {item.nomorMinggu}
                          </span>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-middle">
                        <p className="font-semibold text-[var(--text-primary)]">
                          {formatRentangMinggu(
                            item.tanggalMulai,
                            item.tanggalSelesai,
                          )}
                        </p>
                        <p className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                          {item.tanggalMulai} s/d {item.tanggalSelesai}
                        </p>
                      </td>

                      <td className="px-4 py-3.5 align-middle">
                        <span className="font-mono text-sm font-bold text-[var(--text-primary)] tabular-nums">
                          {item.targetMinWarga}
                        </span>
                        <span className="ml-1 text-xs text-[var(--text-secondary)]">
                          warga
                        </span>
                      </td>

                      <td className="px-4 py-3.5 align-middle">
                        {item.isActive ? (
                          <span
                            style={{
                              background: "var(--done-soft)",
                              color: "var(--done)",
                            }}
                            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[10.5px] font-bold uppercase tracking-wider"
                          >
                            <span
                              style={{ background: "var(--done)" }}
                              className="h-1.5 w-1.5 rounded-full"
                            />
                            Aktif
                          </span>
                        ) : (
                          <span
                            style={{
                              background: "var(--pill-bg)",
                              color: "var(--text-muted)",
                            }}
                            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[10.5px] font-bold uppercase tracking-wider"
                          >
                            <span
                              style={{ background: "var(--muted-status)" }}
                              className="h-1.5 w-1.5 rounded-full"
                            />
                            Nonaktif
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 align-middle">
                        <div className="flex items-center justify-end gap-1.5">
                          {!item.isActive && (
                            <button
                              type="button"
                              onClick={() => setActivatingWeek(item)}
                              style={{
                                background: "var(--done-soft)",
                                color: "var(--done)",
                                borderColor: "var(--done)",
                              }}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-[9px] border px-2.5 py-1.5 font-mono text-[10.5px] font-bold uppercase tracking-wider transition-all hover:brightness-95"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>Set Aktif</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() =>
                              setFormModal({ mode: "edit", editingItem: item })
                            }
                            className="vec-btn inline-flex items-center gap-1 px-2.5 py-1.5 font-mono text-[10.5px] font-bold uppercase tracking-wider"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>Edit</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setDeletingWeek(item)}
                            title={
                              item.isActive
                                ? "Minggu aktif tidak dapat dihapus sebelum memindahkan status aktif"
                                : `Hapus Minggu ${item.nomorMinggu}`
                            }
                            style={{
                              background: "var(--alert-soft)",
                              color: "var(--alert)",
                              borderColor: "var(--alert)",
                            }}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-[9px] border px-2.5 py-1.5 font-mono text-[10.5px] font-bold uppercase tracking-wider transition-all hover:brightness-95"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Hapus</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Modal Tambah / Edit Periode Minggu */}
      {formModal && (
        <MingguFormModal
          key={`${formModal.mode}-${formModal.editingItem?.id ?? "new"}`}
          mode={formModal.mode}
          open={true}
          existingItems={items}
          editingItem={formModal.editingItem}
          currentActiveWeek={currentActiveWeek}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) setFormModal(null);
          }}
          onSubmitCreate={handleCreateSubmit}
          onSubmitEdit={handleEditSubmit}
        />
      )}

      {/* Dialog Konfirmasi Pindah Minggu Aktif */}
      {activatingWeek && (
        <ActivateMingguModal
          key={`activate-${activatingWeek.id}`}
          targetWeek={activatingWeek}
          currentActiveWeek={currentActiveWeek}
          open={true}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) setActivatingWeek(null);
          }}
          onConfirmActivate={handleConfirmActivate}
        />
      )}

      {/* Dialog Konfirmasi Hapus Minggu */}
      {deletingWeek && (
        <DeleteMingguModal
          key={`delete-${deletingWeek.id}`}
          targetWeek={deletingWeek}
          open={true}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) setDeletingWeek(null);
          }}
          onConfirmDelete={handleConfirmDelete}
        />
      )}
    </FolderPageFrame>
  );
}
