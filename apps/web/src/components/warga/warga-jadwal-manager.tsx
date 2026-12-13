"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CalendarDays,
  Check,
  CheckCircle2,
  Loader2,
  MapPin,
  Plus,
  RefreshCw,
  Save,
  Search,
  Sparkles,
  UserPlus,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { CelestialBackdrop } from "@/components/ui/celestial-backdrop";
import { FolderPageFrame } from "@/components/ui/folder-page-frame";
import { useAuth } from "@/context/auth-context";
import { isApiError } from "@/lib/api-client";
import { wargaJadwalApi } from "@/lib/warga-jadwal-api";
import {
  formatRentangMinggu,
  isValidHttpsUrl,
  padTwoDigits,
} from "@/lib/warga-jadwal-validation";
import type {
  KetersediaanWargaLuarItem,
  MingguMitItem,
  WargaKetersediaanResponse,
} from "@/types/warga-jadwal";

export function WargaJadwalManager() {
  const { user } = useAuth();

  const [mingguList, setMingguList] = useState<MingguMitItem[]>([]);
  const [selectedMingguId, setSelectedMingguId] = useState<number | undefined>(
    undefined,
  );
  const [data, setData] = useState<WargaKetersediaanResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Editable form state synced from server
  const [isAvailable, setIsAvailable] = useState(false);
  const [selectedGroupMemberIds, setSelectedGroupMemberIds] = useState<
    number[]
  >([]);
  const [wargaLuarList, setWargaLuarList] = useState<KetersediaanWargaLuarItem[]>(
    [],
  );
  const [lokasiDefault, setLokasiDefault] = useState("");
  const [gmapsUrlDefault, setGmapsUrlDefault] = useState("");
  const [catatanKetersediaan, setCatatanKetersediaan] = useState("");
  const [gmapsError, setGmapsError] = useState<string | null>(null);

  // Directory search for outside-group warga
  const [dirSearch, setDirSearch] = useState("");
  const [dirResults, setDirResults] = useState<KetersediaanWargaLuarItem[]>([]);
  const [dirLoading, setDirLoading] = useState(false);

  const loadMingguAndData = useCallback(async (targetMingguId?: number) => {
    setLoading(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const [mingguRes, keterRes] = await Promise.all([
        wargaJadwalApi.listMinggu(),
        wargaJadwalApi.getKetersediaan(targetMingguId),
      ]);
      setMingguList(mingguRes);
      setData(keterRes);
      if (keterRes.minggu) {
        setSelectedMingguId(keterRes.minggu.id);
      }

      // Hydrate form state
      setIsAvailable(keterRes.ketersediaan?.isAvailable ?? false);
      const anggotaSelected = keterRes.anggotaKelompok
        .filter((a) => a.selected)
        .map((a) => a.id);
      setSelectedGroupMemberIds(anggotaSelected);
      setWargaLuarList(keterRes.wargaLuar);
      setLokasiDefault(keterRes.ketersediaan?.lokasiDefault ?? "");
      setGmapsUrlDefault(keterRes.ketersediaan?.gmapsUrlDefault ?? "");
      setCatatanKetersediaan(keterRes.ketersediaan?.catatanKetersediaan ?? "");
      setGmapsError(null);
    } catch (err) {
      setErrorMessage(
        isApiError(err)
          ? err.message
          : "Gagal memuat data ketersediaan mingguan.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const [mingguRes, keterRes] = await Promise.all([
          wargaJadwalApi.listMinggu(),
          wargaJadwalApi.getKetersediaan(undefined),
        ]);
        if (!active) return;
        setMingguList(mingguRes);
        setData(keterRes);
        if (keterRes.minggu) {
          setSelectedMingguId(keterRes.minggu.id);
        }
        setIsAvailable(keterRes.ketersediaan?.isAvailable ?? false);
        setSelectedGroupMemberIds(
          keterRes.anggotaKelompok.filter((a) => a.selected).map((a) => a.id),
        );
        setWargaLuarList(keterRes.wargaLuar);
        setLokasiDefault(keterRes.ketersediaan?.lokasiDefault ?? "");
        setGmapsUrlDefault(keterRes.ketersediaan?.gmapsUrlDefault ?? "");
        setCatatanKetersediaan(keterRes.ketersediaan?.catatanKetersediaan ?? "");
        setGmapsError(null);
      } catch (err) {
        if (!active) return;
        setErrorMessage(
          isApiError(err)
            ? err.message
            : "Gagal memuat data ketersediaan mingguan.",
        );
      } finally {
        if (active) setLoading(false);
      }
    }
    void init();
    return () => {
      active = false;
    };
    // Initial mount loads default active minggu
  }, []);

  // Debounced search for outside-group warga
  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      if (!dirSearch.trim()) {
        setDirResults([]);
        return;
      }
      setDirLoading(true);
      try {
        const res = await wargaJadwalApi.searchDirectory(dirSearch);
        if (active) setDirResults(res);
      } catch {
        if (active) setDirResults([]);
      } finally {
        if (active) setDirLoading(false);
      }
    }, 260);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [dirSearch]);

  const currentMinggu =
    data?.minggu ?? mingguList.find((m) => m.id === selectedMingguId) ?? null;

  const combinedWargaIds = useMemo(() => {
    const ids = new Set<number>(selectedGroupMemberIds);
    for (const w of wargaLuarList) {
      ids.add(w.id);
    }
    return Array.from(ids);
  }, [selectedGroupMemberIds, wargaLuarList]);

  function handleSelectMinggu(nextId: number) {
    setSelectedMingguId(nextId);
    void loadMingguAndData(nextId);
  }

  function toggleGroupMember(memberId: number) {
    setSelectedGroupMemberIds((prev) =>
      prev.includes(memberId)
        ? prev.filter((id) => id !== memberId)
        : [...prev, memberId],
    );
  }

  function selectAllGroupMembers() {
    if (!data) return;
    setSelectedGroupMemberIds(data.anggotaKelompok.map((a) => a.id));
  }

  function selectOnlyMe() {
    if (!data || !user) return;
    const isInGroup = data.anggotaKelompok.some((a) => a.id === user.id);
    setSelectedGroupMemberIds(isInGroup ? [user.id] : []);
  }

  function addOutsideWarga(warga: KetersediaanWargaLuarItem) {
    setWargaLuarList((prev) =>
      prev.some((item) => item.id === warga.id) ? prev : [...prev, warga],
    );
  }

  function removeOutsideWarga(wargaId: number) {
    setWargaLuarList((prev) => prev.filter((item) => item.id !== wargaId));
  }

  async function handleSave() {
    if (!currentMinggu) return;
    setSuccessMessage(null);
    setErrorMessage(null);

    if (!isValidHttpsUrl(gmapsUrlDefault)) {
      setGmapsError("Link Google Maps wajib diawali https://");
      return;
    }
    setGmapsError(null);

    setSaving(true);
    try {
      const updated = await wargaJadwalApi.saveKetersediaan({
        mingguId: currentMinggu.id,
        isAvailable,
        catatanKetersediaan: catatanKetersediaan.trim() || null,
        lokasiDefault: lokasiDefault.trim() || null,
        gmapsUrlDefault: gmapsUrlDefault.trim() || null,
        wargaIds: combinedWargaIds,
      });
      setData(updated);
      setSelectedGroupMemberIds(
        updated.anggotaKelompok.filter((a) => a.selected).map((a) => a.id),
      );
      setWargaLuarList(updated.wargaLuar);
      setSuccessMessage(
        isAvailable
          ? `Status Minggu ${updated.minggu?.nomorMinggu ?? ""} disimpan sebagai AVAIL dengan ${combinedWargaIds.length} warga.`
          : `Status Minggu ${updated.minggu?.nomorMinggu ?? ""} disimpan sebagai TIDAK AVAIL.`,
      );
    } catch (err) {
      setErrorMessage(
        isApiError(err) ? err.message : "Gagal menyimpan ketersediaan mingguan.",
      );
    } finally {
      setSaving(false);
    }
  }

  const outsideSet = useMemo(
    () => new Set(wargaLuarList.map((w) => w.id)),
    [wargaLuarList],
  );

  return (
    <FolderPageFrame title="KETERSEDIAAN SAYA">
      <div className="space-y-4">
        {/* Hero / Header Card */}
        <section className="vec-card relative overflow-hidden p-5 sm:p-6">
          <CelestialBackdrop compact />
          <div className="relative z-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="vec-badge font-mono text-[11px] font-bold uppercase tracking-wider">
                  <CalendarDays className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
                  <span>WARGA · KETERSEDIAAN MINGGUAN</span>
                </span>
                {data?.kelompok && (
                  <span
                    style={{
                      background: "var(--sky-pale)",
                      color: "var(--sky-deep)",
                    }}
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-mono text-[11px] font-bold"
                  >
                    <Users className="h-3 w-3" />
                    <span>{data.kelompok.namaKelompok}</span>
                  </span>
                )}
              </div>

              <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)] sm:text-2xl">
                Ketersediaan Kelompok Minggu Ini
              </h1>
              <p className="max-w-2xl text-sm text-[var(--text-secondary)]">
                Tentukan apakah kelompok Anda{" "}
                <strong className="text-[var(--text-primary)]">Avail</strong>{" "}
                atau{" "}
                <strong className="text-[var(--text-primary)]">
                  Tidak Avail
                </strong>{" "}
                untuk menerima request jadwal MIT dari Maba pada minggu terpilih,
                beserta daftar warga yang ikut mendampingi.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
              <select
                aria-label="Pilih Minggu MIT"
                value={selectedMingguId ?? ""}
                onChange={(e) => handleSelectMinggu(Number(e.target.value))}
                disabled={loading || mingguList.length === 0}
                className="mit-input h-9 px-3 font-mono text-xs font-semibold"
              >
                {mingguList.map((m) => (
                  <option key={m.id} value={m.id}>
                    Minggu {padTwoDigits(m.nomorMinggu)}
                    {m.isActive ? " · Aktif" : ""}
                  </option>
                ))}
              </select>

              <button
                type="button"
                disabled={loading}
                onClick={() => void loadMingguAndData(selectedMingguId)}
                className="vec-btn inline-flex items-center gap-1.5 px-3 py-2 font-mono text-xs font-bold disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
                />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          {currentMinggu && (
            <div className="relative z-10 mt-3 flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
              <span className="font-mono font-semibold text-[var(--text-primary)]">
                Periode:{" "}
                {formatRentangMinggu(
                  currentMinggu.tanggalMulai,
                  currentMinggu.tanggalSelesai,
                )}
              </span>
              {data?.ketersediaan?.updatedAt && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    Terakhir diperbarui{" "}
                    {data.ketersediaan.updatedBy
                      ? `oleh ${data.ketersediaan.updatedBy.nama}`
                      : ""}
                  </span>
                </>
              )}
            </div>
          )}
        </section>

        {/* Feedback Banners */}
        {errorMessage && (
          <div
            style={{
              background: "var(--alert-soft)",
              borderColor: "var(--alert)",
              color: "var(--alert)",
            }}
            className="flex items-start gap-2.5 rounded-[12px] border px-4 py-3 text-sm font-medium"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {successMessage && (
          <div
            style={{
              background: "var(--done-soft)",
              borderColor: "var(--done)",
              color: "var(--done)",
            }}
            className="flex items-start gap-2.5 rounded-[12px] border px-4 py-3 text-sm font-semibold"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        {loading ? (
          <div className="vec-card space-y-3 p-6">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                style={{ background: "var(--pill-bg)" }}
                className="h-16 w-full animate-pulse rounded-[12px]"
              />
            ))}
          </div>
        ) : !data?.kelompok ? (
          <section className="vec-card p-6 text-center">
            <div
              style={{
                background: "var(--pending-soft)",
                borderColor: "var(--pending)",
              }}
              className="mx-auto max-w-lg space-y-2 rounded-[14px] border p-5"
            >
              <p className="font-mono text-xs font-bold uppercase text-[var(--pending-text)]">
                BELUM TERDAFTAR DI KELOMPOK WARGA
              </p>
              <p className="text-sm text-[var(--text-primary)]">
                Akun Anda belum dimasukkan ke Kelompok Warga manapun. Hubungi
                Admin/Panitia agar Anda bisa mengatur ketersediaan kelompok.
              </p>
            </div>
          </section>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Left Column: Toggle + Checklist Kelompok + Luar Kelompok */}
            <div className="space-y-4 lg:col-span-7">
              {/* Toggle Avail vs Tidak Avail */}
              <section className="vec-card p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                    01 · Status Kelompok Minggu {currentMinggu?.nomorMinggu ?? ""}
                  </h2>
                  <span
                    style={
                      isAvailable
                        ? { background: "var(--done-soft)", color: "var(--done)" }
                        : {
                            background: "var(--pending-soft)",
                            color: "var(--pending-text)",
                          }
                    }
                    className="rounded-full px-2.5 py-0.5 font-mono text-[10.5px] font-bold uppercase"
                  >
                    {isAvailable ? "AVAIL" : "TIDAK AVAIL"}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setIsAvailable(true)}
                    style={
                      isAvailable
                        ? {
                            background: "var(--done-soft)",
                            borderColor: "var(--done)",
                          }
                        : {
                            background: "var(--subcard-bg)",
                            borderColor: "var(--border-soft)",
                          }
                    }
                    className="flex cursor-pointer items-start gap-3 rounded-[13px] border-2 p-3.5 text-left transition-all"
                  >
                    <CheckCircle2
                      className="mt-0.5 h-5 w-5 shrink-0"
                      style={{
                        color: isAvailable
                          ? "var(--done)"
                          : "var(--text-muted)",
                      }}
                    />
                    <div>
                      <p className="text-sm font-bold text-[var(--text-primary)]">
                        Avail (Terima Request)
                      </p>
                      <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                        Maba dapat mencari kelompok Anda &amp; mengajukan jadwal
                        MIT.
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsAvailable(false)}
                    style={
                      !isAvailable
                        ? {
                            background: "var(--alert-soft)",
                            borderColor: "var(--alert)",
                          }
                        : {
                            background: "var(--subcard-bg)",
                            borderColor: "var(--border-soft)",
                          }
                    }
                    className="flex cursor-pointer items-start gap-3 rounded-[13px] border-2 p-3.5 text-left transition-all"
                  >
                    <XCircle
                      className="mt-0.5 h-5 w-5 shrink-0"
                      style={{
                        color: !isAvailable
                          ? "var(--alert)"
                          : "var(--text-muted)",
                      }}
                    />
                    <div>
                      <p className="text-sm font-bold text-[var(--text-primary)]">
                        Tidak Avail
                      </p>
                      <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                        Kelompok tidak muncul di daftar pencarian Maba minggu
                        ini.
                      </p>
                    </div>
                  </button>
                </div>
              </section>

              {/* Checklist Anggota Kelompok */}
              <section className="vec-card p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                      02 · Anggota Kelompok Hadir (
                      {selectedGroupMemberIds.length}/
                      {data.anggotaKelompok.length})
                    </h2>
                    <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                      Centang anggota kelompok yang siap ditemui minggu ini.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={selectAllGroupMembers}
                      className="vec-btn px-2.5 py-1 font-mono text-[10.5px] font-bold"
                    >
                      Semua
                    </button>
                    <button
                      type="button"
                      onClick={selectOnlyMe}
                      className="vec-btn px-2.5 py-1 font-mono text-[10.5px] font-bold"
                    >
                      Hanya Saya
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedGroupMemberIds([])}
                      className="vec-btn px-2.5 py-1 font-mono text-[10.5px] font-bold"
                    >
                      Kosongkan
                    </button>
                  </div>
                </div>

                {data.anggotaKelompok.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)]">
                    Belum ada anggota terdaftar di kelompok ini.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {data.anggotaKelompok.map((member) => {
                      const checked = selectedGroupMemberIds.includes(
                        member.id,
                      );
                      return (
                        <label
                          key={member.id}
                          style={{
                            background: checked
                              ? "var(--sky-pale)"
                              : "var(--subcard-bg)",
                            borderColor: checked
                              ? "var(--sky-logo)"
                              : "var(--border-soft)",
                          }}
                          className="flex cursor-pointer items-center justify-between gap-2 rounded-[11px] border p-2.5 transition-colors"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleGroupMember(member.id)}
                              className="h-4 w-4 accent-[var(--sky-deep)]"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-xs font-bold text-[var(--text-primary)]">
                                {member.nama}
                              </p>
                              <p className="font-mono text-[10.5px] text-[var(--text-secondary)]">
                                {member.nimNrp}
                              </p>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-1">
                            {member.angkatan && (
                              <span
                                style={{
                                  background: "var(--pill-bg)",
                                  color: "var(--pill-text)",
                                }}
                                className="rounded px-1.5 py-0.5 font-mono text-[10px] font-bold"
                              >
                                {member.angkatan}
                              </span>
                            )}
                            {member.isPic && (
                              <span
                                style={{
                                  background: "var(--done-soft)",
                                  color: "var(--done)",
                                }}
                                className="rounded px-1.5 py-0.5 font-mono text-[10px] font-bold"
                              >
                                PIC
                              </span>
                            )}
                          </div>
                        </label>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Warga Tambahan dari Luar Kelompok */}
              <section className="vec-card p-5 space-y-3">
                <div>
                  <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                    03 · Tambah Warga Luar Kelompok (Opsional)
                  </h2>
                  <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                    Cari warga dari kelompok lain jika ikut bergabung minggu ini.
                  </p>
                </div>

                {wargaLuarList.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {wargaLuarList.map((w) => (
                      <span
                        key={w.id}
                        style={{
                          background: "var(--sky-pale)",
                          color: "var(--sky-deep)",
                          borderColor: "var(--badge-border)",
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold"
                      >
                        <span>
                          {w.nama}
                          {w.angkatan ? ` (${w.angkatan})` : ""}
                          {w.kelompok ? ` · ${w.kelompok.namaKelompok}` : ""}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeOutsideWarga(w.id)}
                          aria-label={`Hapus ${w.nama}`}
                          className="cursor-pointer rounded-full p-0.5 hover:bg-black/10"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input
                    type="search"
                    value={dirSearch}
                    onChange={(e) => setDirSearch(e.target.value)}
                    placeholder="Ketik nama atau NRP warga lain..."
                    className="mit-input h-9 w-full pl-8 pr-3 text-xs"
                  />
                </div>

                {dirSearch.trim().length > 0 && (
                  <div
                    style={{
                      background: "var(--subcard-bg)",
                      borderColor: "var(--border-soft)",
                    }}
                    className="max-h-48 divide-y divide-[var(--divider)] overflow-y-auto rounded-[11px] border"
                  >
                    {dirLoading ? (
                      <div className="flex items-center justify-center gap-2 p-3 text-xs text-[var(--text-muted)]">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>Mencari warga...</span>
                      </div>
                    ) : dirResults.length === 0 ? (
                      <p className="p-3 text-xs text-[var(--text-muted)]">
                        Tidak ditemukan warga di luar kelompok yang cocok.
                      </p>
                    ) : (
                      dirResults.map((candidate) => {
                        const added = outsideSet.has(candidate.id);
                        return (
                          <div
                            key={candidate.id}
                            className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-[var(--text-primary)]">
                                {candidate.nama}{" "}
                                {candidate.angkatan ? (
                                  <span className="font-mono text-[10.5px] text-[var(--sky-deep)]">
                                    ({candidate.angkatan})
                                  </span>
                                ) : null}
                              </p>
                              <p className="font-mono text-[10.5px] text-[var(--text-secondary)]">
                                {candidate.nimNrp}
                                {candidate.kelompok
                                  ? ` · ${candidate.kelompok.namaKelompok}`
                                  : ""}
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={added}
                              onClick={() => addOutsideWarga(candidate)}
                              className="vec-btn inline-flex shrink-0 items-center gap-1 px-2.5 py-1 font-mono text-[10.5px] font-bold disabled:opacity-50"
                            >
                              {added ? (
                                <>
                                  <Check className="h-3 w-3" />
                                  <span>Ditambah</span>
                                </>
                              ) : (
                                <>
                                  <Plus className="h-3 w-3" />
                                  <span>Tambah</span>
                                </>
                              )}
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </section>
            </div>

            {/* Right Column: Group Info + Default Location/Notes + Save */}
            <div className="space-y-4 lg:col-span-5">
              {/* Info & Rules Kelompok */}
              <section
                style={{ background: "var(--card-soft-bg)" }}
                className="vec-card p-5 space-y-2.5"
              >
                <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  <Sparkles className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
                  <span>Info &amp; Aturan Kelompok</span>
                </div>
                <p className="text-sm font-bold text-[var(--text-primary)]">
                  {data.kelompok.namaKelompok}
                </p>
                {data.kelompok.kontakPic && (
                  <p className="font-mono text-xs text-[var(--text-secondary)]">
                    Kontak PIC: {data.kelompok.kontakPic}
                  </p>
                )}
                <p className="whitespace-pre-line text-xs leading-relaxed text-[var(--text-secondary)]">
                  {data.kelompok.rules?.trim() ||
                    "Belum ada rules khusus yang diatur oleh Admin untuk kelompok ini."}
                </p>
              </section>

              {/* Lokasi Default & Catatan */}
              <section className="vec-card p-5 space-y-3.5">
                <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  <MapPin className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
                  <span>Preferensi Tempat &amp; Catatan</span>
                </div>

                <label className="block space-y-1">
                  <span className="block font-mono text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                    Lokasi Default (Opsional)
                  </span>
                  <input
                    type="text"
                    value={lokasiDefault}
                    onChange={(e) => setLokasiDefault(e.target.value)}
                    placeholder="Mis. Kantin Teknik / Perpus Lt. 2"
                    className="mit-input h-9 w-full px-3 text-xs"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="block font-mono text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                    Link Google Maps (Opsional, HTTPS)
                  </span>
                  <input
                    type="url"
                    value={gmapsUrlDefault}
                    onChange={(e) => {
                      setGmapsUrlDefault(e.target.value);
                      if (gmapsError) setGmapsError(null);
                    }}
                    placeholder="https://maps.google.com/?q=..."
                    className="mit-input h-9 w-full px-3 text-xs"
                  />
                  {gmapsError && (
                    <span className="block text-xs font-semibold text-[var(--alert)]">
                      {gmapsError}
                    </span>
                  )}
                </label>

                <label className="block space-y-1">
                  <span className="block font-mono text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                    Catatan untuk Maba (Opsional)
                  </span>
                  <textarea
                    rows={3}
                    value={catatanKetersediaan}
                    onChange={(e) => setCatatanKetersediaan(e.target.value)}
                    placeholder="Mis. Prefer sore setelah jam 16.00 atau hubungi PIC H-1."
                    className="mit-input w-full px-3 py-2 text-xs"
                  />
                </label>

                <div
                  style={{
                    background: "var(--card-soft-bg)",
                    borderColor: "var(--divider)",
                  }}
                  className="flex items-center justify-between rounded-[11px] border px-3 py-2 text-xs"
                >
                  <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
                    <UserPlus className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
                    <span>Total Warga Siap</span>
                  </span>
                  <strong className="font-mono text-sm font-bold text-[var(--text-primary)] tabular-nums">
                    {combinedWargaIds.length} orang
                  </strong>
                </div>

                <button
                  type="button"
                  disabled={saving || !currentMinggu}
                  onClick={() => void handleSave()}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-[11px] bg-gradient-to-r from-[#4B6982] to-[#73B0D0] px-4 py-2.5 font-mono text-xs font-bold text-white shadow-[0_8px_18px_-6px_rgba(74,141,179,0.5)] transition-all hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-55"
                >
                  {saving ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <>
                      <Save className="h-4 w-4" />
                      <span>Simpan Ketersediaan Minggu Ini</span>
                    </>
                  )}
                </button>
              </section>
            </div>
          </div>
        )}
      </div>
    </FolderPageFrame>
  );
}
