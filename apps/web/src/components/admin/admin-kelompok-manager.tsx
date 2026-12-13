"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Layers,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import { DeleteKelompokModal } from "@/components/admin/delete-kelompok-modal";
import { KelompokFormModal } from "@/components/admin/kelompok-form-modal";
import { KelompokMembersModal } from "@/components/admin/kelompok-members-modal";
import { CelestialBackdrop } from "@/components/ui/celestial-backdrop";
import { FolderPageFrame } from "@/components/ui/folder-page-frame";
import { useToast } from "@/context/toast-context";
import { adminKelompokApi } from "@/lib/admin-kelompok-api";
import { padTwoDigits } from "@/lib/admin-kelompok-validation";
import { isApiError } from "@/lib/api-client";
import type {
  AdminKelompokItem,
  CreateAdminKelompokPayload,
  UpdateAdminKelompokPayload,
} from "@/types/admin-kelompok";

export function AdminKelompokManager() {
  const { showToast } = useToast();

  const [items, setItems] = useState<AdminKelompokItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  // Active modals
  const [formModal, setFormModal] = useState<{
    mode: "create" | "edit";
    editingItem: AdminKelompokItem | null;
  } | null>(null);
  const [deletingItem, setDeletingItem] = useState<AdminKelompokItem | null>(
    null,
  );
  const [managingMembersItem, setManagingMembersItem] =
    useState<AdminKelompokItem | null>(null);

  const loadKelompok = useCallback(async (options?: { silent?: boolean }) => {
    const silent = options?.silent ?? false;
    if (silent) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setErrorMessage(null);

    try {
      const data = await adminKelompokApi.list();
      setItems(data);
    } catch (error) {
      const msg = isApiError(error)
        ? error.message
        : "Gagal memuat daftar kelompok warga.";
      setErrorMessage(msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    adminKelompokApi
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
          : "Gagal memuat daftar kelompok warga.";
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

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.namaKelompok.toLowerCase().includes(q) ||
        (item.deskripsi ?? "").toLowerCase().includes(q),
    );
  }, [items, searchQuery]);

  const summary = useMemo(() => {
    let totalWarga = 0;
    let totalWithPic = 0;
    for (const item of items) {
      totalWarga += item.jumlahWarga;
      if (item.picUserId || item.kontakPic) {
        totalWithPic += 1;
      }
    }
    return {
      totalKelompok: items.length,
      totalWarga,
      totalWithPic,
    };
  }, [items]);

  async function handleCreateSubmit(payload: CreateAdminKelompokPayload) {
    try {
      const created = await adminKelompokApi.create(payload);
      await loadKelompok({ silent: true });
      showToast(
        `Kelompok "${created.namaKelompok}" berhasil ditambahkan.`,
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
    payload: UpdateAdminKelompokPayload,
  ) {
    try {
      const updated = await adminKelompokApi.update(id, payload);
      await loadKelompok({ silent: true });
      showToast(
        `Kelompok "${updated.namaKelompok}" berhasil diperbarui.`,
        "success",
      );
    } catch (error) {
      if (isApiError(error) && error.status === 409) {
        showToast(error.message, "error");
      }
      throw error;
    }
  }

  async function handleConfirmDelete(id: number) {
    try {
      await adminKelompokApi.remove(id);
      setItems((prev) => prev.filter((item) => item.id !== id));
      showToast("Kelompok warga berhasil dihapus.", "success");
    } catch (error) {
      if (isApiError(error)) {
        showToast(error.message, "error");
      }
      throw error;
    }
  }

  async function handleSaveMembers(kelompokId: number, wargaIds: number[]) {
    try {
      const result = await adminKelompokApi.setMembers(kelompokId, wargaIds);
      await loadKelompok({ silent: true });
      showToast(
        `Anggota "${result.namaKelompok}" diperbarui (${result.jumlahWarga} warga).`,
        "success",
      );
    } catch (error) {
      if (isApiError(error)) {
        showToast(error.message, "error");
      }
      throw error;
    }
  }

  return (
    <FolderPageFrame title="KELOMPOK WARGA">
      <div className="space-y-4">
        {/* Header Card */}
        <section className="vec-card relative overflow-hidden p-5 sm:p-6">
          <CelestialBackdrop compact />
          <div className="relative z-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="space-y-1.5">
              <span className="vec-badge font-mono text-[11px] font-bold uppercase tracking-wider">
                <Layers className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
                <span>ADMIN · MANAJEMEN KELOMPOK WARGA</span>
              </span>
              <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)] sm:text-2xl">
                Kelola Kelompok Warga
              </h1>
              <p className="max-w-xl text-sm text-[var(--text-secondary)]">
                Atur daftar kelompok warga lintas angkatan, tetapkan PIC & rules,
                serta pindahkan anggota warga ke kelompok.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
              <button
                type="button"
                disabled={loading || refreshing}
                onClick={() => void loadKelompok({ silent: true })}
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
                <span>Tambah Kelompok</span>
              </button>
            </div>
          </div>
        </section>

        {/* KPI Summary Row */}
        <section
          aria-label="Ringkasan kelompok warga"
          className="grid grid-cols-1 gap-3.5 sm:grid-cols-3"
        >
          <div className="vec-card p-4">
            <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Total Kelompok
            </p>
            <p className="mt-1 text-3xl font-bold text-[var(--text-primary)] tabular-nums">
              {loading ? "—" : padTwoDigits(summary.totalKelompok)}
            </p>
          </div>

          <div className="vec-card p-4">
            <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Total Warga Terpetakan
            </p>
            <p
              style={{ color: "var(--done)" }}
              className="mt-1 text-3xl font-bold tabular-nums"
            >
              {loading ? "—" : padTwoDigits(summary.totalWarga)}
              <span className="ml-1.5 text-sm font-semibold text-[var(--text-secondary)]">
                warga
              </span>
            </p>
          </div>

          <div className="vec-card p-4">
            <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Kelompok dengan PIC
            </p>
            <p className="mt-1 text-3xl font-bold text-[var(--sky-deep)] tabular-nums">
              {loading ? "—" : padTwoDigits(summary.totalWithPic)}
              <span className="ml-1.5 text-sm font-semibold text-[var(--text-secondary)]">
                / {loading ? "—" : summary.totalKelompok} grup
              </span>
            </p>
          </div>
        </section>

        {/* Table Container */}
        <section
          aria-label="Daftar kelompok warga"
          className="vec-card overflow-hidden"
        >
          <div
            style={{
              background: "var(--card-soft-bg)",
              borderColor: "var(--divider)",
            }}
            className="flex flex-col justify-between gap-3 border-b px-4 py-3 sm:flex-row sm:items-center"
          >
            <span className="vec-badge self-start font-mono text-[11px] font-bold uppercase tracking-wider sm:self-center">
              <Layers className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
              <span>DAFTAR KELOMPOK WARGA</span>
            </span>

            {items.length > 0 && (
              <div className="relative w-full sm:max-w-xs">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama atau deskripsi..."
                  className="mit-input h-9 w-full pr-3 pl-9 text-xs"
                />
              </div>
            )}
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
                    Gagal memuat daftar kelompok warga
                  </h2>
                  <p className="text-sm text-[var(--text-secondary)]">
                    {errorMessage}
                  </p>
                  <button
                    type="button"
                    onClick={() => void loadKelompok()}
                    className="vec-btn inline-flex items-center gap-1.5 px-3.5 py-2 font-mono text-xs font-bold"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Coba Lagi</span>
                  </button>
                </div>
              </div>
            </div>
          ) : items.length === 0 ? (
            /* Empty State */
            <div className="p-8 text-center">
              <div
                style={{
                  background: "var(--card-soft-bg)",
                  borderColor: "var(--border-strong)",
                }}
                className="mx-auto flex max-w-md flex-col items-center gap-3 rounded-[14px] border border-dashed px-6 py-8"
              >
                <span className="vec-badge font-mono text-[11px] font-bold uppercase tracking-wider">
                  BELUM ADA KELOMPOK
                </span>
                <h2 className="text-lg font-bold text-[var(--text-primary)]">
                  Belum ada kelompok warga terdaftar
                </h2>
                <p className="text-sm text-[var(--text-secondary)]">
                  Buat kelompok warga pertama terlebih dahulu agar kamu bisa
                  memetakan akun warga ke kelompok MIT.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setFormModal({ mode: "create", editingItem: null })
                  }
                  className="mt-1 inline-flex cursor-pointer items-center gap-1.5 rounded-[11px] bg-gradient-to-r from-[#4B6982] to-[#73B0D0] px-4 py-2 font-mono text-xs font-bold text-white shadow-[0_8px_18px_-6px_rgba(74,141,179,0.5)] transition-all hover:brightness-105"
                >
                  <Plus className="h-4 w-4" />
                  <span>Buat Kelompok Pertama</span>
                </button>
              </div>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <p className="text-sm font-bold text-[var(--text-primary)]">
                Tidak ada kelompok yang cocok dengan &ldquo;{searchQuery}&rdquo;
              </p>
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="vec-btn px-3.5 py-1.5 font-mono text-xs font-bold"
              >
                Reset Pencarian
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] border-collapse text-left text-sm">
                <thead>
                  <tr
                    style={{
                      background: "var(--card-soft-bg)",
                      borderColor: "var(--divider)",
                    }}
                    className="border-b font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
                  >
                    <th className="px-4 py-3">Nama Kelompok</th>
                    <th className="px-4 py-3">PIC &amp; Kontak</th>
                    <th className="px-4 py-3">Rules / Deskripsi</th>
                    <th className="px-4 py-3">Anggota (Lintas Angkatan)</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody
                  style={{ borderColor: "var(--divider)" }}
                  className="divide-y"
                >
                  {filteredItems.map((item) => (
                    <tr
                      key={item.id}
                      className="transition-colors hover:bg-[var(--sky-pale)]/40"
                    >
                      <td className="px-4 py-3.5 align-middle font-bold text-[var(--text-primary)]">
                        {item.namaKelompok}
                      </td>

                      <td className="px-4 py-3.5 align-middle text-xs">
                        {item.pic || item.kontakPic ? (
                          <div className="space-y-0.5">
                            {item.pic && (
                              <div className="font-semibold text-[var(--text-primary)]">
                                {item.pic.nama}
                                {item.pic.angkatan ? ` (${item.pic.angkatan})` : ""}
                              </div>
                            )}
                            {item.kontakPic && (
                              <div className="font-mono text-[11px] text-[var(--sky-deep)]">
                                {item.kontakPic}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-[var(--text-muted)]">—</span>
                        )}
                      </td>

                      <td className="max-w-[260px] px-4 py-3.5 align-middle text-xs text-[var(--text-secondary)]">
                        {item.rules?.trim() || item.deskripsi?.trim() ? (
                          <span className="line-clamp-2 whitespace-pre-line">
                            {item.rules?.trim() || item.deskripsi?.trim()}
                          </span>
                        ) : (
                          <span className="text-[var(--text-muted)]">—</span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 align-middle">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            style={{
                              background:
                                item.jumlahWarga > 0
                                  ? "var(--done-soft)"
                                  : "var(--pill-bg)",
                              color:
                                item.jumlahWarga > 0
                                  ? "var(--done)"
                                  : "var(--text-muted)",
                            }}
                            className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold tabular-nums"
                          >
                            <Users className="h-3 w-3" />
                            <span>{item.jumlahWarga} warga</span>
                          </span>
                          {Array.from(
                            new Set(
                              item.anggota
                                .map((a) => a.angkatan)
                                .filter((a): a is number => a !== null),
                            ),
                          )
                            .sort((a, b) => a - b)
                            .map((angk) => (
                              <span
                                key={angk}
                                style={{
                                  background: "var(--sky-pale)",
                                  color: "var(--sky-deep)",
                                }}
                                className="rounded-full px-2 py-0.5 font-mono text-[10px] font-bold"
                              >
                                {angk}
                              </span>
                            ))}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-middle">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setManagingMembersItem(item)}
                            style={{
                              background: "var(--sky-pale)",
                              color: "var(--sky-deep)",
                              borderColor: "var(--badge-border)",
                            }}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-[9px] border px-2.5 py-1.5 font-mono text-[10.5px] font-bold uppercase tracking-wider transition-all hover:brightness-95"
                          >
                            <Users className="h-3.5 w-3.5" />
                            <span>Atur Warga</span>
                          </button>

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
                            onClick={() => setDeletingItem(item)}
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

      {/* Modal Tambah / Edit Kelompok */}
      {formModal && (
        <KelompokFormModal
          key={`${formModal.mode}-${formModal.editingItem?.id ?? "new"}`}
          mode={formModal.mode}
          open={true}
          editingItem={formModal.editingItem}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) setFormModal(null);
          }}
          onSubmitCreate={handleCreateSubmit}
          onSubmitEdit={handleEditSubmit}
        />
      )}

      {/* Dialog Konfirmasi Hapus Kelompok */}
      {deletingItem && (
        <DeleteKelompokModal
          key={`delete-${deletingItem.id}`}
          targetItem={deletingItem}
          open={true}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) setDeletingItem(null);
          }}
          onConfirmDelete={handleConfirmDelete}
          onOpenMembers={(item) => setManagingMembersItem(item)}
        />
      )}

      {/* Modal Tetapkan / Pindahkan Anggota Warga */}
      {managingMembersItem && (
        <KelompokMembersModal
          key={`members-${managingMembersItem.id}`}
          kelompok={managingMembersItem}
          open={true}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) setManagingMembersItem(null);
          }}
          onSaveMembers={handleSaveMembers}
        />
      )}
    </FolderPageFrame>
  );
}
