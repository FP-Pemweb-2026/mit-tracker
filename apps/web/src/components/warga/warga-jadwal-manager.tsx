"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, CalendarDays, Plus, RefreshCw } from "lucide-react";
import { DeleteConfirmModal } from "@/components/warga/delete-confirm-modal";
import { SlotCard } from "@/components/warga/slot-card";
import { SlotFormModal } from "@/components/warga/slot-form-modal";
import { WargaAppShell } from "@/components/warga/warga-app-shell";
import { useToast } from "@/context/toast-context";
import { isApiError } from "@/lib/api-client";
import {
  createWargaJadwal,
  deleteWargaJadwal,
  fetchMingguList,
  fetchWargaJadwal,
  toggleWargaJadwalStatus,
  updateWargaJadwal,
} from "@/lib/warga-jadwal-api";
import {
  formatRentangMinggu,
  padTwoDigits,
} from "@/lib/warga-jadwal-validation";
import type {
  CreateWargaJadwalPayload,
  MingguMitItem,
  UpdateWargaJadwalPayload,
  WargaJadwalSlot,
} from "@/types/warga-jadwal";

export function WargaJadwalManager() {
  const { showToast } = useToast();

  const [mingguList, setMingguList] = useState<MingguMitItem[]>([]);
  const [selectedMingguId, setSelectedMingguId] = useState<number | null>(null);
  const [loadingMinggu, setLoadingMinggu] = useState(true);
  const [mingguError, setMingguError] = useState<string | null>(null);

  const [slots, setSlots] = useState<WargaJadwalSlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [slotsError, setSlotsError] = useState<string | null>(null);

  const [togglingIds, setTogglingIds] = useState<Record<number, boolean>>({});

  // Create / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"create" | "edit">("create");
  const [editingSlot, setEditingSlot] = useState<WargaJadwalSlot | null>(null);

  // Delete confirmation modal state
  const [deletingSlot, setDeletingSlot] = useState<WargaJadwalSlot | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadMinggu = useCallback(async () => {
    setLoadingMinggu(true);
    setMingguError(null);
    try {
      const items = await fetchMingguList();
      setMingguList(items);

      setSelectedMingguId((prev) => {
        if (prev !== null && items.some((m) => m.id === prev)) {
          return prev;
        }
        const activeWeek = items.find((m) => m.isActive);
        return activeWeek?.id ?? items[0]?.id ?? null;
      });
    } catch (error) {
      const msg = isApiError(error)
        ? error.message
        : "Gagal memuat daftar minggu MIT.";
      setMingguError(msg);
    } finally {
      setLoadingMinggu(false);
    }
  }, []);

  const loadSlots = useCallback(async (mingguId: number) => {
    setLoadingSlots(true);
    setSlotsError(null);
    try {
      const data = await fetchWargaJadwal(mingguId);
      setSlots(data);
    } catch (error) {
      const msg = isApiError(error)
        ? error.message
        : "Gagal memuat daftar jadwal ketersediaan.";
      setSlotsError(msg);
    } finally {
      setLoadingSlots(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function run() {
      try {
        const items = await fetchMingguList();
        if (!active) return;
        setMingguList(items);
        setMingguError(null);

        setSelectedMingguId((prev) => {
          if (prev !== null && items.some((m) => m.id === prev)) {
            return prev;
          }
          const activeWeekItem = items.find((m) => m.isActive);
          return activeWeekItem?.id ?? items[0]?.id ?? null;
        });
      } catch (error) {
        if (!active) return;
        const msg = isApiError(error)
          ? error.message
          : "Gagal memuat daftar minggu MIT.";
        setMingguError(msg);
      } finally {
        if (active) {
          setLoadingMinggu(false);
        }
      }
    }

    void run();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (selectedMingguId === null) {
      return;
    }

    let active = true;
    const targetMingguId = selectedMingguId;

    async function run() {
      try {
        const data = await fetchWargaJadwal(targetMingguId);
        if (!active) return;
        setSlots(data);
        setSlotsError(null);
      } catch (error) {
        if (!active) return;
        const msg = isApiError(error)
          ? error.message
          : "Gagal memuat daftar jadwal ketersediaan.";
        setSlotsError(msg);
      } finally {
        if (active) {
          setLoadingSlots(false);
        }
      }
    }

    void run();

    return () => {
      active = false;
    };
  }, [selectedMingguId]);

  const visibleSlots = useMemo(
    () => (selectedMingguId === null ? [] : slots),
    [selectedMingguId, slots],
  );

  const selectedMinggu = useMemo(
    () => mingguList.find((m) => m.id === selectedMingguId) ?? null,
    [mingguList, selectedMingguId],
  );

  const activeWeek = useMemo(
    () => mingguList.find((m) => m.isActive) ?? selectedMinggu,
    [mingguList, selectedMinggu],
  );

  const summary = useMemo(() => {
    let totalTerisi = 0;
    let totalKuota = 0;
    let openCount = 0;
    for (const slot of visibleSlots) {
      totalTerisi += slot.terisi;
      totalKuota += slot.kuotaMaks;
      if (slot.status === "OPEN") openCount += 1;
    }
    return {
      totalSlots: visibleSlots.length,
      totalTerisi,
      totalKuota,
      openCount,
    };
  }, [visibleSlots]);

  function openCreateModal() {
    setModalMode("create");
    setEditingSlot(null);
    setModalOpen(true);
  }

  function openEditModal(slot: WargaJadwalSlot) {
    setModalMode("edit");
    setEditingSlot(slot);
    setModalOpen(true);
  }

  async function handleCreateSubmit(payload: CreateWargaJadwalPayload) {
    const created = await createWargaJadwal(payload);
    if (created.mingguId === selectedMingguId) {
      await loadSlots(created.mingguId);
    } else {
      setSelectedMingguId(created.mingguId);
    }
    showToast("Jadwal ketersediaan berhasil ditambahkan.", "success");
  }

  async function handleEditSubmit(id: number, payload: UpdateWargaJadwalPayload) {
    const updated = await updateWargaJadwal(id, payload);
    if (updated.mingguId === selectedMingguId) {
      await loadSlots(updated.mingguId);
    } else {
      setSelectedMingguId(updated.mingguId);
    }
    showToast("Jadwal ketersediaan berhasil diperbarui.", "success");
  }

  async function handleToggleStatus(slot: WargaJadwalSlot) {
    const nextStatus = slot.status === "CLOSED" ? "OPEN" : "CLOSED";
    setTogglingIds((prev) => ({ ...prev, [slot.id]: true }));
    try {
      const updated = await toggleWargaJadwalStatus(slot.id, nextStatus);
      setSlots((prev) => prev.map((item) => (item.id === slot.id ? updated : item)));
      showToast(
        updated.status === "CLOSED"
          ? "Slot ditutup sementara."
          : updated.status === "FULL"
            ? "Slot dibuka kembali (status Penuh karena kuota sudah terisi)."
            : "Slot dibuka kembali untuk maba.",
        "success",
      );
    } catch (error) {
      const msg = isApiError(error)
        ? error.message
        : "Gagal mengubah status slot.";
      showToast(msg, "error");
    } finally {
      setTogglingIds((prev) => {
        const next = { ...prev };
        delete next[slot.id];
        return next;
      });
    }
  }

  async function handleConfirmDelete(slot: WargaJadwalSlot) {
    setIsDeleting(true);
    try {
      await deleteWargaJadwal(slot.id);
      setSlots((prev) => prev.filter((item) => item.id !== slot.id));
      setDeletingSlot(null);
      showToast("Slot ketersediaan berhasil dihapus.", "success");
    } catch (error) {
      const msg = isApiError(error)
        ? error.message
        : "Gagal menghapus slot ketersediaan.";
      showToast(msg, "error");
    } finally {
      setIsDeleting(false);
    }
  }

  const splitRightLabel = selectedMinggu
    ? `MINGGU ${padTwoDigits(selectedMinggu.nomorMinggu)}`
    : "JADWAL MIT";

  return (
    <WargaAppShell
      tabLabel="JADWAL SAYA"
      splitRightLabel={splitRightLabel}
      activeNav="jadwal"
      activeWeekNumber={activeWeek?.nomorMinggu ?? null}
    >
      {/* KPI Summary Row */}
      <section
        aria-label="Ringkasan jadwal minggu terpilih"
        className="grid grid-cols-2 gap-3.5 lg:grid-cols-4"
      >
        <div className="mit-card p-4">
          <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
            Total Slot
          </p>
          <p className="mt-1 text-3xl font-bold text-[var(--ink)] tabular-nums">
            {padTwoDigits(summary.totalSlots)}
          </p>
        </div>

        <div className="mit-card p-4">
          <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
            Kuota Terisi
          </p>
          <p className="mt-1 text-3xl font-bold text-[var(--brand)] tabular-nums">
            {summary.totalTerisi}
            <span className="text-lg font-semibold text-[var(--muted)]">
              /{summary.totalKuota}
            </span>
          </p>
        </div>

        <div className="mit-card p-4">
          <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
            Slot Buka
          </p>
          <p className="mt-1 text-3xl font-bold text-[#1F8A65] tabular-nums dark:text-[#5CE0B0]">
            {padTwoDigits(summary.openCount)}
          </p>
        </div>

        <div className="mit-card p-4">
          <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
            Periode Dipilih
          </p>
          <p className="mt-1 text-lg font-bold text-[var(--ink)]">
            {selectedMinggu ? `Minggu ${selectedMinggu.nomorMinggu}` : "—"}
          </p>
          {selectedMinggu && (
            <p className="font-mono text-[11px] text-[var(--muted)]">
              {formatRentangMinggu(
                selectedMinggu.tanggalMulai,
                selectedMinggu.tanggalSelesai,
              )}
            </p>
          )}
        </div>
      </section>

      {/* Filter & Action Bar */}
      <section className="mit-card p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
            Filter Minggu MIT
          </h2>
          {selectedMinggu?.isActive && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#B6E2D1] bg-[#E6F5EF] px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#176B4E] dark:border-[#2EAD7D]/35 dark:bg-[#1F8A65]/20 dark:text-[#5CE0B0]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#1F8A65] dark:bg-[#2EAD7D]" />
              Minggu Aktif
            </span>
          )}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex-1 space-y-1.5">
            <label
              htmlFor="filter-minggu-mit"
              className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]"
            >
              <CalendarDays className="h-3.5 w-3.5" />
              <span>Pilih Periode Minggu</span>
            </label>

            {loadingMinggu ? (
              <div className="flex h-10 w-full max-w-md items-center rounded-lg border border-[var(--border)] bg-[var(--card-soft)] px-3 font-mono text-xs text-[var(--muted)]">
                Memuat daftar minggu...
              </div>
            ) : mingguError ? (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#F5C0BC] bg-[#FDECEB] px-3 py-2 text-xs font-medium text-[#B83227] dark:border-[#F06458]/35 dark:bg-[#D9483B]/20 dark:text-[#FF8A80]">
                <span>{mingguError}</span>
                <button
                  type="button"
                  onClick={() => void loadMinggu()}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--card-bg)] px-2.5 py-1 font-mono text-[11px] font-bold text-[var(--ink)] hover:bg-[var(--card-soft)]"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>Coba Lagi</span>
                </button>
              </div>
            ) : mingguList.length === 0 ? (
              <div className="mit-subcard px-3 py-2 text-xs text-[var(--muted)]">
                Belum ada periode Minggu MIT yang tersedia.
              </div>
            ) : (
              <select
                id="filter-minggu-mit"
                value={selectedMingguId ?? ""}
                onChange={(e) => {
                  setLoadingSlots(true);
                  setSlotsError(null);
                  setSelectedMingguId(Number(e.target.value));
                }}
                className="mit-input h-10 w-full max-w-md cursor-pointer px-3 text-sm font-medium"
              >
                {mingguList.map((minggu) => (
                  <option key={minggu.id} value={minggu.id}>
                    Minggu {minggu.nomorMinggu} —{" "}
                    {formatRentangMinggu(
                      minggu.tanggalMulai,
                      minggu.tanggalSelesai,
                    )}
                    {minggu.isActive ? " (Minggu Aktif)" : ""}
                  </option>
                ))}
              </select>
            )}
          </div>

          <button
            type="button"
            disabled={selectedMingguId === null || mingguList.length === 0}
            onClick={openCreateModal}
            className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[var(--brand)] px-4 text-xs font-semibold text-white transition-colors duration-150 hover:bg-[var(--brand-hover)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            <span>Tambah Slot</span>
          </button>
        </div>
      </section>

      {/* Slot List Section */}
      <section aria-label="Daftar slot ketersediaan">
        {loadingSlots ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {[0, 1].map((idx) => (
              <div key={idx} className="mit-card animate-pulse space-y-3 p-5">
                <div className="h-4 w-28 rounded bg-[var(--card-soft)]" />
                <div className="h-6 w-52 rounded bg-[var(--card-soft)]" />
                <div className="h-14 w-full rounded-lg bg-[var(--card-soft)]" />
                <div className="h-9 w-full rounded-lg bg-[var(--card-soft)]" />
              </div>
            ))}
          </div>
        ) : slotsError ? (
          <div className="mit-card p-6">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#F5C0BC] bg-[#FDECEB] text-[#B83227] dark:border-[#F06458]/35 dark:bg-[#D9483B]/20 dark:text-[#FF8A80]">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div className="space-y-2">
                <h2 className="text-base font-bold text-[var(--ink)]">
                  Gagal memuat jadwal minggu ini
                </h2>
                <p className="text-sm text-[var(--muted)]">{slotsError}</p>
                {selectedMingguId !== null && (
                  <button
                    type="button"
                    onClick={() => void loadSlots(selectedMingguId)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--brand)] px-4 py-2 text-xs font-semibold text-white transition-colors duration-150 hover:bg-[var(--brand-hover)]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Coba Lagi</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : selectedMinggu && visibleSlots.length === 0 ? (
          /* Empty State per Minggu */
          <div className="mit-card p-6 sm:p-10">
            <div className="mit-subcard flex flex-col items-center justify-center gap-3 px-5 py-10 text-center">
              <span className="rounded-full bg-[var(--brand-soft)] px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--brand)]">
                Minggu {padTwoDigits(selectedMinggu.nomorMinggu)} · Belum Ada Jadwal
              </span>
              <div className="max-w-md space-y-1.5">
                <h2 className="text-lg font-bold text-[var(--ink)]">
                  Belum ada jadwal ketersediaan di Minggu{" "}
                  {selectedMinggu.nomorMinggu}
                </h2>
                <p className="text-sm text-[var(--muted)]">
                  Tambahkan slot waktu luangmu untuk rentang{" "}
                  <strong className="text-[var(--ink)]">
                    {formatRentangMinggu(
                      selectedMinggu.tanggalMulai,
                      selectedMinggu.tanggalSelesai,
                    )}
                  </strong>{" "}
                  agar maba dapat mengajukan permintaan MIT.
                </p>
              </div>
              <button
                type="button"
                onClick={openCreateModal}
                className="mt-1 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[var(--brand)] px-5 py-2.5 text-xs font-semibold text-white transition-colors duration-150 hover:bg-[var(--brand-hover)]"
              >
                <Plus className="h-4 w-4" />
                <span>Tambah Ketersediaan Minggu Ini</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {visibleSlots.map((slot, idx) => (
              <SlotCard
                key={slot.id}
                slot={slot}
                index={idx}
                isToggling={Boolean(togglingIds[slot.id])}
                onEdit={openEditModal}
                onToggleStatus={(target) => {
                  void handleToggleStatus(target);
                }}
                onRequestDelete={setDeletingSlot}
              />
            ))}
          </div>
        )}
      </section>

      {/* Create / Edit Slot Modal */}
      {modalOpen && selectedMingguId !== null && (
        <SlotFormModal
          key={`${modalMode}-${editingSlot?.id ?? "new"}-${selectedMingguId}`}
          mode={modalMode}
          mingguList={mingguList}
          defaultMingguId={selectedMingguId}
          editingSlot={editingSlot}
          onClose={() => setModalOpen(false)}
          onSubmitCreate={handleCreateSubmit}
          onSubmitEdit={handleEditSubmit}
        />
      )}

      {/* Delete Confirmation Modal */}
      <DeleteConfirmModal
        slot={deletingSlot}
        isDeleting={isDeleting}
        onCancel={() => setDeletingSlot(null)}
        onConfirm={(target) => {
          void handleConfirmDelete(target);
        }}
      />
    </WargaAppShell>
  );
}
