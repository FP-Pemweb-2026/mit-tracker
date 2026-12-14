"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  FileSpreadsheet,
  Pencil,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { DeleteUserModal } from "@/components/admin/delete-user-modal";
import { ImportUsersCsvModal } from "@/components/admin/import-users-csv-modal";
import { UserFormModal } from "@/components/admin/user-form-modal";
import { CelestialBackdrop } from "@/components/ui/celestial-backdrop";
import { FolderPageFrame } from "@/components/ui/folder-page-frame";
import { useAuth } from "@/context/auth-context";
import { useToast } from "@/context/toast-context";
import { adminUsersApi } from "@/lib/admin-users-api";
import { padTwoDigits } from "@/lib/admin-users-validation";
import { isApiError } from "@/lib/api-client";
import type {
  AdminUserItem,
  AdminUserKelompokRef,
  AdminUserRole,
  CreateAdminUserPayload,
  CsvImportResult,
  UpdateAdminUserPayload,
} from "@/types/admin-users";

const ROLE_FILTER_TABS: Array<{ value: AdminUserRole | ""; label: string }> = [
  { value: "", label: "Semua Role" },
  { value: "ADMIN", label: "Admin" },
  { value: "WARGA", label: "Warga" },
  { value: "MABA", label: "Maba" },
];

function getRoleBadgeStyle(role: AdminUserRole): {
  label: string;
  bg: string;
  color: string;
} {
  switch (role) {
    case "ADMIN":
      return {
        label: "Admin",
        bg: "var(--sky-pale)",
        color: "var(--sky-deep)",
      };
    case "WARGA":
      return {
        label: "Warga",
        bg: "var(--done-soft)",
        color: "var(--done)",
      };
    case "MABA":
      return {
        label: "Maba",
        bg: "var(--pill-bg)",
        color: "var(--pill-text)",
      };
  }
}

export function AdminUsersManager() {
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();

  // Filter states
  const [selectedRole, setSelectedRole] = useState<AdminUserRole | "">("");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [reloadNonce, setReloadNonce] = useState(0);

  // Data states
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [kelompokOptions, setKelompokOptions] = useState<
    AdminUserKelompokRef[]
  >([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [loadedQueryKey, setLoadedQueryKey] = useState<string | null>(null);

  // Active modals
  const [formModal, setFormModal] = useState<{
    mode: "create" | "edit";
    user: AdminUserItem | null;
  } | null>(null);
  const [deletingUser, setDeletingUser] = useState<AdminUserItem | null>(null);
  const [importModalOpen, setImportModalOpen] = useState(false);

  // Debounce search query
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);
    return () => {
      window.clearTimeout(timer);
    };
  }, [searchInput]);

  // Fetch kelompok options once for the Warga role dropdown
  useEffect(() => {
    let active = true;
    adminUsersApi
      .listKelompok()
      .then((list) => {
        if (!active) return;
        setKelompokOptions(list);
      })
      .catch(() => {
        // Non-blocking: dropdown will simply show "Belum Diatur"
      });
    return () => {
      active = false;
    };
  }, []);

  const currentQueryKey = useMemo(
    () =>
      JSON.stringify({
        role: selectedRole || null,
        search: debouncedSearch || null,
        reloadNonce,
      }),
    [selectedRole, debouncedSearch, reloadNonce],
  );

  // Fetch users list on filter / reload change
  useEffect(() => {
    let active = true;

    adminUsersApi
      .list({
        role: selectedRole || undefined,
        search: debouncedSearch || undefined,
      })
      .then((list) => {
        if (!active) return;
        setUsers(list);
        setErrorMessage(null);
      })
      .catch((error) => {
        if (!active) return;
        const msg = isApiError(error)
          ? error.message
          : "Gagal memuat daftar akun pengguna.";
        setErrorMessage(msg);
      })
      .finally(() => {
        if (!active) return;
        setLoadedQueryKey(currentQueryKey);
      });

    return () => {
      active = false;
    };
  }, [selectedRole, debouncedSearch, currentQueryKey]);

  const isLoadingInitial = loadedQueryKey === null;
  const isFetching = loadedQueryKey !== currentQueryKey;

  const hasActiveFilter =
    selectedRole !== "" || searchInput.trim().length > 0;

  const roleCounts = useMemo(() => {
    let admin = 0;
    let warga = 0;
    let maba = 0;
    for (const item of users) {
      if (item.role === "ADMIN") admin++;
      else if (item.role === "WARGA") warga++;
      else if (item.role === "MABA") maba++;
    }
    return {
      total: users.length,
      admin,
      warga,
      maba,
    };
  }, [users]);

  function triggerReload() {
    setReloadNonce((prev) => prev + 1);
  }

  function handleResetFilters() {
    setSelectedRole("");
    setSearchInput("");
    setDebouncedSearch("");
  }

  async function handleCreateUser(payload: CreateAdminUserPayload) {
    const created = await adminUsersApi.create(payload);
    triggerReload();
    showToast(`Akun "${created.nama}" berhasil ditambahkan.`, "success");
  }

  async function handleEditUser(id: number, payload: UpdateAdminUserPayload) {
    const updated = await adminUsersApi.update(id, payload);
    triggerReload();
    showToast(`Akun "${updated.nama}" berhasil diperbarui.`, "success");
  }

  async function handleConfirmDelete(id: number, force = false) {
    await adminUsersApi.remove(id, force);
    setUsers((prev) => prev.filter((item) => item.id !== id));
    showToast(
      force
        ? "Akun beserta seluruh data terkait berhasil dihapus."
        : "Akun pengguna berhasil dihapus.",
      "success",
    );
  }

  async function handleImportCsv(file: File): Promise<CsvImportResult> {
    const result = await adminUsersApi.importCsv(file);
    if (result.imported > 0) {
      triggerReload();
    }
    if (result.failed === 0) {
      showToast(
        `${result.imported} akun berhasil diimport dari CSV.`,
        "success",
      );
    } else if (result.imported > 0) {
      showToast(
        `Import parsial: ${result.imported} berhasil, ${result.failed} gagal.`,
        "info",
      );
    } else {
      showToast(`Import gagal untuk ${result.failed} baris.`, "error");
    }
    return result;
  }

  return (
    <FolderPageFrame title="MANAJEMEN AKUN">
      <div className="space-y-4">
        {/* Header Card */}
        <section className="vec-card relative overflow-hidden p-5 sm:p-6">
          <CelestialBackdrop compact />
          <div className="relative z-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="min-w-0 space-y-1.5">
              <span className="vec-badge font-mono text-[11px] font-bold uppercase tracking-wider">
                <ShieldCheck className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
                <span>ADMIN · MANAJEMEN AKUN PESERTA</span>
              </span>
              <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)] sm:text-2xl">
                Manajemen Akun Peserta
              </h1>
              <p className="max-w-2xl text-sm text-[var(--text-secondary)]">
                Kelola akun Admin, Warga, dan Maba, atur kelompok warga, atau
                daftarkan banyak peserta sekaligus melalui import CSV.
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2 self-start sm:self-center">
              <button
                type="button"
                disabled={isFetching}
                onClick={triggerReload}
                className="vec-btn inline-flex items-center gap-1.5 px-3 py-2 font-mono text-xs font-bold disabled:cursor-not-allowed disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`}
                />
                <span>{isFetching ? "Memuat..." : "Muat Ulang"}</span>
              </button>

              <button
                type="button"
                onClick={() => setImportModalOpen(true)}
                className="vec-btn inline-flex items-center gap-1.5 px-3.5 py-2 font-mono text-xs font-bold"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
                <span>Import CSV</span>
              </button>

              <button
                type="button"
                onClick={() => setFormModal({ mode: "create", user: null })}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-[11px] bg-gradient-to-r from-[#4B6982] to-[#73B0D0] px-4 py-2 font-mono text-xs font-bold text-white shadow-[0_8px_18px_-6px_rgba(74,141,179,0.5)] transition-all hover:brightness-105"
              >
                <UserPlus className="h-4 w-4" />
                <span>Tambah Pengguna</span>
              </button>
            </div>
          </div>
        </section>

        {/* KPI Summary Row */}
        <section
          aria-label="Ringkasan jumlah akun"
          className="grid grid-cols-2 gap-3.5 lg:grid-cols-4"
        >
          <div className="vec-card p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Total Ditampilkan
              </p>
              <Users className="h-4 w-4 text-[var(--text-muted)]" />
            </div>
            <p className="mt-1.5 text-3xl font-bold text-[var(--text-primary)] tabular-nums">
              {isLoadingInitial ? "—" : padTwoDigits(roleCounts.total)}
            </p>
          </div>

          <div className="vec-card p-4">
            <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Role Admin
            </p>
            <p className="mt-1.5 text-3xl font-bold text-[var(--sky-deep)] tabular-nums">
              {isLoadingInitial ? "—" : padTwoDigits(roleCounts.admin)}
            </p>
          </div>

          <div className="vec-card p-4">
            <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Role Warga
            </p>
            <p
              style={{ color: "var(--done)" }}
              className="mt-1.5 text-3xl font-bold tabular-nums"
            >
              {isLoadingInitial ? "—" : padTwoDigits(roleCounts.warga)}
            </p>
          </div>

          <div className="vec-card p-4">
            <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Role Maba
            </p>
            <p className="mt-1.5 text-3xl font-bold text-[var(--text-primary)] tabular-nums">
              {isLoadingInitial ? "—" : padTwoDigits(roleCounts.maba)}
            </p>
          </div>
        </section>

        {/* Filter Bar + Table Container */}
        <section
          aria-label="Daftar akun peserta"
          className="vec-card overflow-hidden"
        >
          <div
            style={{
              background: "var(--card-soft-bg)",
              borderColor: "var(--divider)",
            }}
            className="flex flex-col justify-between gap-3 border-b px-4 py-3.5 lg:flex-row lg:items-center"
          >
            {/* Role Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              {ROLE_FILTER_TABS.map((tab) => {
                const active = selectedRole === tab.value;
                return (
                  <button
                    key={tab.value || "ALL"}
                    type="button"
                    onClick={() => setSelectedRole(tab.value)}
                    style={
                      active
                        ? {
                            background: "var(--sky-deep)",
                            color: "#FFFFFF",
                            borderColor: "var(--sky-deep)",
                          }
                        : {
                            background: "var(--btn-bg)",
                            color: "var(--text-secondary)",
                            borderColor: "var(--border-strong)",
                          }
                    }
                    className="cursor-pointer rounded-[10px] border px-3 py-1.5 font-mono text-xs font-bold transition-colors"
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Search + Reset */}
            <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
              <div className="relative w-full sm:w-72">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Cari nama, NIM/NRP, atau email..."
                  className="mit-input h-9 w-full pr-3 pl-8 text-xs"
                />
              </div>

              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="vec-btn inline-flex shrink-0 items-center gap-1.5 px-3 py-1.5 font-mono text-xs font-bold"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          {/* Table States */}
          {isLoadingInitial ? (
            <div className="space-y-3 p-5">
              {[0, 1, 2, 3].map((idx) => (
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
                    Gagal memuat daftar akun
                  </h2>
                  <p className="text-sm text-[var(--text-secondary)]">
                    {errorMessage}
                  </p>
                  <button
                    type="button"
                    onClick={triggerReload}
                    className="vec-btn inline-flex items-center gap-1.5 px-3.5 py-2 font-mono text-xs font-bold"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Coba Lagi</span>
                  </button>
                </div>
              </div>
            </div>
          ) : users.length === 0 ? (
            <div className="p-8 text-center">
              <div
                style={{
                  background: "var(--card-soft-bg)",
                  borderColor: "var(--border-strong)",
                }}
                className="mx-auto flex max-w-md flex-col items-center gap-3 rounded-[14px] border border-dashed px-6 py-8"
              >
                <span className="vec-badge font-mono text-[11px] font-bold uppercase tracking-wider">
                  {hasActiveFilter ? "AKUN TIDAK DITEMUKAN" : "BELUM ADA AKUN"}
                </span>
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  {hasActiveFilter
                    ? "Tidak ada akun yang cocok dengan filter role atau kata kunci pencarian."
                    : "Belum ada akun peserta yang terdaftar."}
                </p>
                {hasActiveFilter ? (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="vec-btn mt-1 inline-flex items-center gap-1.5 px-4 py-2 font-mono text-xs font-bold"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Reset Filter</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setFormModal({ mode: "create", user: null })}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-[11px] bg-gradient-to-r from-[#4B6982] to-[#73B0D0] px-4 py-2 font-mono text-xs font-bold text-white shadow-[0_8px_18px_-6px_rgba(74,141,179,0.5)]"
                  >
                    <UserPlus className="h-4 w-4" />
                    <span>Tambah Pengguna Pertama</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div
              className={`overflow-x-auto transition-opacity ${
                isFetching ? "opacity-60" : "opacity-100"
              }`}
            >
              <table className="w-full min-w-[760px] border-collapse text-left">
                <thead>
                  <tr
                    style={{
                      background: "var(--pill-bg)",
                      borderColor: "var(--divider)",
                    }}
                    className="border-b font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
                  >
                    <th className="px-4 py-3">Pengguna</th>
                    <th className="px-4 py-3">Role &amp; Angkatan</th>
                    <th className="px-4 py-3">Kelompok</th>
                    <th className="px-4 py-3">No. Kontak</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((item) => {
                    const roleStyle = getRoleBadgeStyle(item.role);
                    const isSelf = currentUser?.id === item.id;
                    return (
                      <tr
                        key={item.id}
                        style={{ borderColor: "var(--divider)" }}
                        className="border-b transition-colors last:border-b-0 hover:bg-[var(--sky-pale)]/40"
                      >
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-[var(--text-primary)]">
                              {item.nama}
                            </span>
                            {isSelf && (
                              <span className="vec-badge font-mono text-[10px] font-bold">
                                Anda
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[11px] text-[var(--text-secondary)]">
                            <span className="tabular-nums">{item.nimNrp}</span>
                            <span aria-hidden="true">·</span>
                            <span>{item.email}</span>
                          </div>
                        </td>

                        <td className="px-4 py-3.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              style={{
                                background: roleStyle.bg,
                                color: roleStyle.color,
                              }}
                              className="inline-flex items-center rounded-full px-2.5 py-1 font-mono text-[11px] font-bold uppercase"
                            >
                              {roleStyle.label}
                            </span>
                            {item.role === "WARGA" && item.angkatan && (
                              <span
                                style={{
                                  background: "var(--sky-pale)",
                                  color: "var(--sky-deep)",
                                }}
                                className="inline-flex items-center rounded-full px-2 py-0.5 font-mono text-[10.5px] font-bold"
                              >
                                {item.angkatan}
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-4 py-3.5 text-sm">
                          {item.role === "WARGA" ? (
                            item.kelompok ? (
                              <span className="font-medium text-[var(--text-primary)]">
                                {item.kelompok.namaKelompok}
                              </span>
                            ) : (
                              <span
                                style={{
                                  background: "var(--pill-bg)",
                                  color: "var(--text-muted)",
                                }}
                                className="inline-flex items-center rounded-md px-2 py-0.5 font-mono text-[11px] font-medium"
                              >
                                Belum Diatur
                              </span>
                            )
                          ) : (
                            <span className="font-mono text-xs text-[var(--text-muted)]">
                              -
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-3.5 font-mono text-xs text-[var(--text-secondary)] tabular-nums">
                          {item.noKontak ?? "-"}
                        </td>

                        <td className="px-4 py-3.5">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setFormModal({ mode: "edit", user: item })
                              }
                              className="vec-btn inline-flex items-center gap-1 px-2.5 py-1.5 font-mono text-[11px] font-bold"
                            >
                              <Pencil className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
                              <span>Edit</span>
                            </button>

                            <button
                              type="button"
                              disabled={isSelf}
                              title={
                                isSelf
                                  ? "Tidak dapat menghapus akun yang sedang digunakan"
                                  : `Hapus akun ${item.nama}`
                              }
                              onClick={() => setDeletingUser(item)}
                              style={{
                                color: isSelf
                                  ? "var(--text-muted)"
                                  : "var(--alert)",
                              }}
                              className="vec-btn inline-flex items-center gap-1 px-2.5 py-1.5 font-mono text-[11px] font-bold disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Hapus</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Footer */}
          {!isLoadingInitial && !errorMessage && users.length > 0 && (
            <div
              style={{
                background: "var(--card-soft-bg)",
                borderColor: "var(--divider)",
              }}
              className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2.5 font-mono text-[11px] text-[var(--text-secondary)]"
            >
              <span>
                Menampilkan{" "}
                <strong className="text-[var(--text-primary)] tabular-nums">
                  {users.length}
                </strong>{" "}
                akun pengguna
              </span>
              <span>
                Role aktif filter:{" "}
                <strong className="text-[var(--text-primary)]">
                  {selectedRole || "Semua"}
                </strong>
              </span>
            </div>
          )}
        </section>
      </div>

      {/* Modals */}
      {formModal && (
        <UserFormModal
          mode={formModal.mode}
          initialUser={formModal.user}
          kelompokOptions={kelompokOptions}
          onClose={() => setFormModal(null)}
          onSubmitCreate={handleCreateUser}
          onSubmitEdit={handleEditUser}
        />
      )}

      {deletingUser && (
        <DeleteUserModal
          user={deletingUser}
          onClose={() => setDeletingUser(null)}
          onConfirmDelete={handleConfirmDelete}
        />
      )}

      {importModalOpen && (
        <ImportUsersCsvModal
          onClose={() => setImportModalOpen(false)}
          onImportCsv={handleImportCsv}
        />
      )}
    </FolderPageFrame>
  );
}
