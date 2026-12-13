"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  SlidersHorizontal,
  Trash2,
  Users,
} from "lucide-react";
import { CelestialBackdrop } from "@/components/ui/celestial-backdrop";
import { FolderPageFrame } from "@/components/ui/folder-page-frame";
import { ModalDialog, ModalDialogContent } from "@/components/ui/dialog";
import { useToast } from "@/context/toast-context";
import { adminAturanApi } from "@/lib/admin-aturan-api";
import { isApiError } from "@/lib/api-client";
import type {
  AturanMitConfig,
  ThresholdAngkatanItem,
} from "@/types/admin-aturan";

function padTwoDigits(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, "0");
}

export function AdminAturanManager() {
  const { showToast } = useToast();

  const [aturan, setAturan] = useState<AturanMitConfig | null>(null);
  const [thresholds, setThresholds] = useState<ThresholdAngkatanItem[]>([]);
  const [totalTargetWarga, setTotalTargetWarga] = useState(0);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Aturan form state
  const [maxForum, setMaxForum] = useState("4");
  const [maxMinggu, setMaxMinggu] = useState("12");
  const [jamSelesai, setJamSelesai] = useState("22:00");
  const [savingAturan, setSavingAturan] = useState(false);
  const [aturanError, setAturanError] = useState<string | null>(null);

  // Threshold modal state
  const [thresholdModal, setThresholdModal] = useState<{
    mode: "create" | "edit";
    item: ThresholdAngkatanItem | null;
  } | null>(null);
  const [modalAngkatan, setModalAngkatan] = useState("");
  const [modalTarget, setModalTarget] = useState("");
  const [modalError, setModalError] = useState<string | null>(null);
  const [savingThreshold, setSavingThreshold] = useState(false);

  // Delete confirmation
  const [deletingItem, setDeletingItem] =
    useState<ThresholdAngkatanItem | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const [aturanRes, thresholdRes] = await Promise.all([
        adminAturanApi.getAturan(),
        adminAturanApi.listThresholds(),
      ]);
      setAturan(aturanRes);
      setMaxForum(String(aturanRes.warnMaxMabaPerForum));
      setMaxMinggu(String(aturanRes.warnMaxMabaPerWargaMinggu));
      setJamSelesai(aturanRes.warnJamSelesaiMaks);
      setThresholds(thresholdRes.items);
      setTotalTargetWarga(thresholdRes.totalTargetWarga);
    } catch (error) {
      setErrorMessage(
        isApiError(error)
          ? error.message
          : "Gagal memuat konfigurasi threshold dan aturan MIT.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const [aturanRes, thresholdRes] = await Promise.all([
          adminAturanApi.getAturan(),
          adminAturanApi.listThresholds(),
        ]);
        if (!active) return;
        setAturan(aturanRes);
        setMaxForum(String(aturanRes.warnMaxMabaPerForum));
        setMaxMinggu(String(aturanRes.warnMaxMabaPerWargaMinggu));
        setJamSelesai(aturanRes.warnJamSelesaiMaks);
        setThresholds(thresholdRes.items);
        setTotalTargetWarga(thresholdRes.totalTargetWarga);
        setErrorMessage(null);
      } catch (error) {
        if (!active) return;
        setErrorMessage(
          isApiError(error)
            ? error.message
            : "Gagal memuat konfigurasi threshold dan aturan MIT.",
        );
      } finally {
        if (active) setLoading(false);
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, []);

  async function handleSaveAturan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingAturan) return;

    const forumNum = Number(maxForum);
    const mingguNum = Number(maxMinggu);
    if (!Number.isInteger(forumNum) || forumNum < 1) {
      setAturanError("Anjuran maks. maba per forum minimal 1.");
      return;
    }
    if (!Number.isInteger(mingguNum) || mingguNum < 1) {
      setAturanError("Anjuran maks. maba per warga/minggu minimal 1.");
      return;
    }
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(jamSelesai.trim())) {
      setAturanError("Format jam selesai wajib HH:MM (contoh: 22:00).");
      return;
    }

    setSavingAturan(true);
    setAturanError(null);
    try {
      const updated = await adminAturanApi.updateAturan({
        warnMaxMabaPerForum: forumNum,
        warnMaxMabaPerWargaMinggu: mingguNum,
        warnJamSelesaiMaks: jamSelesai.trim(),
      });
      setAturan(updated);
      showToast("Aturan batas warning MIT berhasil diperbarui.", "success");
    } catch (error) {
      setAturanError(
        isApiError(error) ? error.message : "Gagal memperbarui aturan MIT.",
      );
    } finally {
      setSavingAturan(false);
    }
  }

  function openCreateThreshold() {
    setModalAngkatan("2024");
    setModalTarget("10");
    setModalError(null);
    setThresholdModal({ mode: "create", item: null });
  }

  function openEditThreshold(item: ThresholdAngkatanItem) {
    setModalAngkatan(String(item.angkatan));
    setModalTarget(String(item.targetMinWarga));
    setModalError(null);
    setThresholdModal({ mode: "edit", item });
  }

  async function handleSubmitThreshold(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!thresholdModal || savingThreshold) return;

    const angkatanNum = Number(modalAngkatan.trim());
    const targetNum = Number(modalTarget.trim());
    if (!Number.isInteger(angkatanNum) || angkatanNum < 2015 || angkatanNum > 2035) {
      setModalError("Tahun angkatan harus bilangan bulat antara 2015–2035.");
      return;
    }
    if (!Number.isInteger(targetNum) || targetNum < 0) {
      setModalError("Target minimal warga harus bilangan bulat >= 0.");
      return;
    }

    setSavingThreshold(true);
    setModalError(null);
    try {
      if (thresholdModal.mode === "create") {
        await adminAturanApi.createThreshold({
          angkatan: angkatanNum,
          targetMinWarga: targetNum,
        });
        showToast(`Threshold Angkatan ${angkatanNum} berhasil ditambahkan.`, "success");
      } else if (thresholdModal.item) {
        await adminAturanApi.updateThreshold(thresholdModal.item.id, {
          angkatan: angkatanNum,
          targetMinWarga: targetNum,
        });
        showToast(`Threshold Angkatan ${angkatanNum} berhasil diperbarui.`, "success");
      }
      setThresholdModal(null);
      await loadAll();
    } catch (error) {
      setModalError(
        isApiError(error) ? error.message : "Gagal menyimpan threshold angkatan.",
      );
    } finally {
      setSavingThreshold(false);
    }
  }

  async function handleDeleteThreshold() {
    if (!deletingItem || deletingBusy) return;
    setDeletingBusy(true);
    try {
      await adminAturanApi.deleteThreshold(deletingItem.id);
      showToast(
        `Threshold Angkatan ${deletingItem.angkatan} berhasil dihapus.`,
        "success",
      );
      setDeletingItem(null);
      await loadAll();
    } catch (error) {
      showToast(
        isApiError(error) ? error.message : "Gagal menghapus threshold angkatan.",
        "error",
      );
    } finally {
      setDeletingBusy(false);
    }
  }

  return (
    <FolderPageFrame title="THRESHOLD & ATURAN MIT">
      <div className="space-y-4">
        {/* Header Banner */}
        <section className="vec-card relative overflow-hidden p-5 sm:p-6">
          <CelestialBackdrop compact />
          <div className="relative z-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="space-y-1.5">
              <span className="vec-badge font-mono text-[11px] font-bold uppercase tracking-wider">
                <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
                <span>PENGATURAN ATURAN PANITIA</span>
              </span>
              <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)] sm:text-2xl">
                Threshold Angkatan &amp; Aturan Warning
              </h1>
              <p className="max-w-2xl text-sm text-[var(--text-secondary)]">
                Atur target minimal tanda tangan warga per tahun angkatan (mis.
                2022, 2023, 2024) serta batas anjuran non-blocking untuk forum
                dan beban mingguan warga.
              </p>
            </div>

            <button
              type="button"
              onClick={() => void loadAll()}
              disabled={loading}
              className="vec-btn inline-flex items-center gap-1.5 self-start px-3.5 py-2 font-mono text-xs font-bold sm:self-center"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
              <span>Muat Ulang</span>
            </button>
          </div>
        </section>

        {errorMessage ? (
          <section className="vec-card p-6">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 text-[var(--alert)]" />
              <div className="space-y-2">
                <p className="text-sm font-bold text-[var(--text-primary)]">
                  {errorMessage}
                </p>
                <button
                  type="button"
                  onClick={() => void loadAll()}
                  className="vec-btn px-3.5 py-1.5 font-mono text-xs font-bold"
                >
                  Coba Lagi
                </button>
              </div>
            </div>
          </section>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* LEFT: Threshold per Angkatan (7 cols) */}
            <section className="vec-card overflow-hidden lg:col-span-7">
              <div
                style={{
                  background: "var(--card-soft-bg)",
                  borderColor: "var(--divider)",
                }}
                className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3"
              >
                <div>
                  <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
                    Threshold Minimal per Angkatan
                  </h2>
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                    Total target keseluruhan:{" "}
                    <strong className="font-mono text-[var(--sky-deep)]">
                      {loading ? "—" : `${totalTargetWarga} warga`}
                    </strong>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={openCreateThreshold}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] bg-gradient-to-r from-[#4B6982] to-[#73B0D0] px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-white shadow-sm hover:brightness-105"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Tambah Angkatan</span>
                </button>
              </div>

              {loading ? (
                <div className="space-y-2.5 p-4">
                  {[0, 1, 2].map((i) => (
                    <div
                      key={i}
                      style={{ background: "var(--pill-bg)" }}
                      className="h-12 animate-pulse rounded-[10px]"
                    />
                  ))}
                </div>
              ) : thresholds.length === 0 ? (
                <div className="p-8 text-center space-y-2">
                  <p className="text-sm font-bold text-[var(--text-primary)]">
                    Belum ada threshold angkatan
                  </p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Tambahkan aturan minimal warga per angkatan agar tracker Maba
                    dan Reporting Admin dapat menghitung pemenuhan target.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr
                        style={{
                          background: "var(--pill-bg)",
                          borderColor: "var(--divider)",
                        }}
                        className="border-b font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
                      >
                        <th className="px-4 py-2.5">Angkatan</th>
                        <th className="px-4 py-2.5">Target Minimal</th>
                        <th className="px-4 py-2.5">Warga Terdaftar</th>
                        <th className="px-4 py-2.5 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody
                      style={{ borderColor: "var(--divider)" }}
                      className="divide-y"
                    >
                      {thresholds.map((item) => (
                        <tr
                          key={item.id}
                          className="transition-colors hover:bg-[var(--sky-pale)]/35"
                        >
                          <td className="px-4 py-3 font-mono text-sm font-bold text-[var(--text-primary)]">
                            Angkatan {item.angkatan}
                          </td>
                          <td className="px-4 py-3">
                            <span className="font-mono text-sm font-bold text-[var(--sky-deep)] tabular-nums">
                              {padTwoDigits(item.targetMinWarga)}
                            </span>
                            <span className="ml-1 text-xs text-[var(--text-secondary)]">
                              warga
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              style={{
                                background:
                                  item.jumlahWargaTerdaftar >=
                                  item.targetMinWarga
                                    ? "var(--done-soft)"
                                    : "var(--pill-bg)",
                                color:
                                  item.jumlahWargaTerdaftar >=
                                  item.targetMinWarga
                                    ? "var(--done)"
                                    : "var(--text-secondary)",
                              }}
                              className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold tabular-nums"
                            >
                              <Users className="h-3 w-3" />
                              <span>{item.jumlahWargaTerdaftar} akun</span>
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditThreshold(item)}
                                className="vec-btn inline-flex items-center gap-1 px-2.5 py-1 font-mono text-[10.5px] font-bold uppercase"
                              >
                                <Pencil className="h-3 w-3" />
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
                                className="inline-flex cursor-pointer items-center gap-1 rounded-[9px] border px-2.5 py-1 font-mono text-[10.5px] font-bold uppercase hover:brightness-95"
                              >
                                <Trash2 className="h-3 w-3" />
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

            {/* RIGHT: Aturan Warning Non-Blocking (5 cols) */}
            <section className="vec-card overflow-hidden lg:col-span-5">
              <div
                style={{
                  background: "var(--card-soft-bg)",
                  borderColor: "var(--divider)",
                }}
                className="border-b px-4 py-3"
              >
                <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
                  Batas Anjuran (Soft Warning)
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  Bersifat peringatan visual saja (tidak memblokir request atau
                  ACC di lapangan).
                </p>
              </div>

              <form onSubmit={handleSaveAturan} className="space-y-4 p-4 sm:p-5">
                {aturanError && (
                  <div
                    role="alert"
                    style={{
                      background: "var(--alert-soft)",
                      borderColor: "var(--alert)",
                      color: "var(--alert)",
                    }}
                    className="flex items-start gap-2 rounded-[10px] border px-3 py-2 text-xs font-medium"
                  >
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{aturanError}</span>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label
                    htmlFor="aturan-max-forum"
                    className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
                  >
                    Anjuran Maks. Maba per Forum
                  </label>
                  <input
                    id="aturan-max-forum"
                    type="number"
                    min={1}
                    max={50}
                    value={maxForum}
                    onChange={(e) => {
                      setMaxForum(e.target.value);
                      setAturanError(null);
                    }}
                    className="mit-input h-10 w-full px-3 text-sm font-semibold tabular-nums"
                  />
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Default Rules MIT: 4 maba. Jika melebihi angka ini, form
                    request maba menampilkan warning kuning namun tetap bisa
                    dikirim.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="aturan-max-minggu"
                    className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
                  >
                    Anjuran Maks. Maba per Warga / Minggu
                  </label>
                  <input
                    id="aturan-max-minggu"
                    type="number"
                    min={1}
                    max={100}
                    value={maxMinggu}
                    onChange={(e) => {
                      setMaxMinggu(e.target.value);
                      setAturanError(null);
                    }}
                    className="mit-input h-10 w-full px-3 text-sm font-semibold tabular-nums"
                  />
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Default Rules MIT: 12 maba/minggu. Warga &amp; Admin melihat
                    peringatan bila kapasitas terlampaui, tetap boleh ACC.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="aturan-jam-selesai"
                    className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
                  >
                    Batas Anjuran Jam Selesai (WIB)
                  </label>
                  <input
                    id="aturan-jam-selesai"
                    type="time"
                    value={jamSelesai}
                    onChange={(e) => {
                      setJamSelesai(e.target.value);
                      setAturanError(null);
                    }}
                    className="mit-input h-10 w-full px-3 text-sm font-semibold tabular-nums"
                  />
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Default Rules MIT: 22:00 WIB. Request di atas jam ini akan
                    memunculkan warning tanpa blokir.
                  </p>
                </div>

                {aturan && (
                  <div
                    style={{
                      background: "var(--done-soft)",
                      color: "var(--done)",
                    }}
                    className="flex items-center gap-2 rounded-[10px] px-3 py-2 text-[11.5px] font-medium"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>
                      Aktif: maks {aturan.warnMaxMabaPerForum} maba/forum ·{" "}
                      {aturan.warnMaxMabaPerWargaMinggu} maba/warga/minggu · s.d.{" "}
                      {aturan.warnJamSelesaiMaks} WIB
                    </span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={savingAturan || loading}
                  className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-[11px] bg-gradient-to-r from-[#4B6982] to-[#73B0D0] px-4 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-[0_8px_18px_-6px_rgba(74,141,179,0.5)] hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>
                    {savingAturan ? "Menyimpan..." : "Simpan Aturan Warning"}
                  </span>
                </button>
              </form>
            </section>
          </div>
        )}
      </div>

      {/* Modal Tambah / Edit Threshold Angkatan */}
      {thresholdModal && (
        <ModalDialog
          open={true}
          onOpenChange={(nextOpen) => {
            if (!nextOpen && !savingThreshold) setThresholdModal(null);
          }}
        >
          <ModalDialogContent
            title={
              thresholdModal.mode === "create"
                ? "TAMBAH THRESHOLD ANGKATAN"
                : `EDIT THRESHOLD · ${thresholdModal.item?.angkatan ?? ""}`
            }
            description="Tetapkan target minimal warga yang wajib ditemui Maba dari angkatan ini."
            className="max-w-[440px]"
            bodyClassName="space-y-4"
          >
            <form onSubmit={handleSubmitThreshold} className="space-y-4">
              {modalError && (
                <div
                  role="alert"
                  style={{
                    background: "var(--alert-soft)",
                    borderColor: "var(--alert)",
                    color: "var(--alert)",
                  }}
                  className="flex items-start gap-2 rounded-[10px] border px-3 py-2 text-xs font-medium"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{modalError}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="threshold-angkatan-input"
                  className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
                >
                  Tahun Angkatan Warga
                </label>
                <input
                  id="threshold-angkatan-input"
                  type="number"
                  min={2015}
                  max={2035}
                  value={modalAngkatan}
                  onChange={(e) => setModalAngkatan(e.target.value)}
                  className="mit-input h-10 w-full px-3 text-sm font-semibold tabular-nums"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="threshold-target-input"
                  className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
                >
                  Target Minimal Warga
                </label>
                <input
                  id="threshold-target-input"
                  type="number"
                  min={0}
                  max={1000}
                  value={modalTarget}
                  onChange={(e) => setModalTarget(e.target.value)}
                  className="mit-input h-10 w-full px-3 text-sm font-semibold tabular-nums"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={savingThreshold}
                  onClick={() => setThresholdModal(null)}
                  className="vec-btn px-4 py-2 font-mono text-xs font-bold uppercase"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingThreshold}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-[11px] bg-gradient-to-r from-[#4B6982] to-[#73B0D0] px-4 py-2 font-mono text-xs font-bold uppercase text-white"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{savingThreshold ? "Menyimpan..." : "Simpan"}</span>
                </button>
              </div>
            </form>
          </ModalDialogContent>
        </ModalDialog>
      )}

      {/* Modal Konfirmasi Hapus Threshold */}
      {deletingItem && (
        <ModalDialog
          open={true}
          onOpenChange={(nextOpen) => {
            if (!nextOpen && !deletingBusy) setDeletingItem(null);
          }}
        >
          <ModalDialogContent
            title="HAPUS THRESHOLD ANGKATAN"
            description={`Hapus aturan threshold untuk Angkatan ${deletingItem.angkatan}?`}
            className="max-w-[420px]"
            bodyClassName="space-y-4"
          >
            <p className="text-sm text-[var(--text-secondary)]">
              Threshold{" "}
              <strong className="text-[var(--text-primary)]">
                Angkatan {deletingItem.angkatan} ({deletingItem.targetMinWarga}{" "}
                warga)
              </strong>{" "}
              akan dihapus dari perhitungan kelengkapan Maba.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={deletingBusy}
                onClick={() => setDeletingItem(null)}
                className="vec-btn px-4 py-2 font-mono text-xs font-bold uppercase"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deletingBusy}
                onClick={() => void handleDeleteThreshold()}
                style={{ background: "var(--alert)", color: "#FFFFFF" }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-[11px] px-4 py-2 font-mono text-xs font-bold uppercase"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{deletingBusy ? "Menghapus..." : "Hapus"}</span>
              </button>
            </div>
          </ModalDialogContent>
        </ModalDialog>
      )}
    </FolderPageFrame>
  );
}
