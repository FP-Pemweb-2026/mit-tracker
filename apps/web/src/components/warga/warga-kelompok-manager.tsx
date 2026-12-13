"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  Loader2,
  Lock,
  Save,
  Users,
} from "lucide-react";
import { FolderPageFrame } from "@/components/ui/folder-page-frame";
import { useToast } from "@/context/toast-context";
import { isApiError } from "@/lib/api-client";
import { wargaKelompokApi } from "@/lib/warga-kelompok-api";
import type { WargaKelompokDetail } from "@/types/warga-kelompok";

export function WargaKelompokManager() {
  const { showToast } = useToast();

  const [kelompok, setKelompok] = useState<WargaKelompokDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [picUserId, setPicUserId] = useState<string>("");
  const [kontakPic, setKontakPic] = useState("");
  const [rules, setRules] = useState("");
  const [deskripsi, setDeskripsi] = useState("");

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const data = await wargaKelompokApi.getMine();
        if (!active) return;
        setKelompok(data);
        if (data) {
          setPicUserId(data.picUserId ? String(data.picUserId) : "");
          setKontakPic(data.kontakPic ?? "");
          setRules(data.rules ?? "");
          setDeskripsi(data.deskripsi ?? "");
        }
        setErrorMessage(null);
      } catch (error) {
        if (!active) return;
        setErrorMessage(
          isApiError(error)
            ? error.message
            : "Gagal memuat detail kelompok warga.",
        );
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  async function handleSave() {
    if (saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      const updated = await wargaKelompokApi.updateMine({
        picUserId: picUserId.trim() === "" ? null : Number(picUserId),
        kontakPic: kontakPic.trim() === "" ? null : kontakPic.trim(),
        rules: rules.trim() === "" ? null : rules.trim(),
        deskripsi: deskripsi.trim() === "" ? null : deskripsi.trim(),
      });
      setKelompok(updated);
      setPicUserId(updated.picUserId ? String(updated.picUserId) : "");
      setKontakPic(updated.kontakPic ?? "");
      setRules(updated.rules ?? "");
      setDeskripsi(updated.deskripsi ?? "");
      showToast("Detail kelompok berhasil diperbarui.", "success");
    } catch (error) {
      setSaveError(
        isApiError(error)
          ? error.message
          : "Gagal menyimpan detail kelompok. Coba lagi.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <FolderPageFrame title="KELOMPOK SAYA">
      {loading ? (
        <section className="vec-card space-y-3 p-5">
          <div className="h-6 w-48 animate-pulse rounded bg-[var(--track-bg)]" />
          <div className="h-10 w-full animate-pulse rounded-[10px] bg-[var(--track-bg)]" />
          <div className="h-24 w-full animate-pulse rounded-[10px] bg-[var(--track-bg)]" />
        </section>
      ) : errorMessage ? (
        <section className="vec-card flex flex-col items-center justify-center gap-3 p-8 text-center">
          <div
            style={{ background: "var(--alert-soft)", color: "var(--alert)" }}
            className="flex h-11 w-11 items-center justify-center rounded-full"
          >
            <AlertCircle className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Gagal memuat kelompok
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">{errorMessage}</p>
          </div>
        </section>
      ) : !kelompok ? (
        <section className="vec-card flex flex-col items-center justify-center gap-3 p-10 text-center">
          <div
            style={{
              background: "var(--sky-pale)",
              color: "var(--sky-deep)",
              borderColor: "var(--badge-border)",
            }}
            className="flex h-12 w-12 items-center justify-center rounded-2xl border"
          >
            <Users className="h-5 w-5" />
          </div>
          <div className="max-w-sm space-y-1">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Belum tergabung dalam kelompok
            </h2>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              Akun Anda belum dipetakan ke kelompok warga mana pun. Hubungi
              admin/panitia untuk pengaturan kelompok.
            </p>
          </div>
        </section>
      ) : (
        <section className="vec-card overflow-hidden">
          <div
            style={{
              background: "var(--card-soft-bg)",
              borderColor: "var(--divider)",
            }}
            className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3 sm:px-5"
          >
            <div className="min-w-0">
              <span className="vec-badge font-mono text-[11px] font-bold uppercase tracking-wider">
                <Users className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
                <span>{kelompok.namaKelompok}</span>
              </span>
              <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                {kelompok.jumlahWarga} warga terdaftar
              </p>
            </div>
            <span
              style={{ background: "var(--pill-bg)", color: "var(--text-secondary)" }}
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-mono text-[10px] font-bold uppercase"
            >
              <Lock className="h-3 w-3" />
              Nama kelompok hanya admin
            </span>
          </div>

          <div className="space-y-4 p-4 sm:p-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="block font-mono text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  PIC Kelompok
                </span>
                <select
                  value={picUserId}
                  onChange={(e) => setPicUserId(e.target.value)}
                  disabled={saving}
                  className="mit-input h-10 w-full cursor-pointer px-3 text-sm"
                >
                  <option value="">— Tanpa PIC —</option>
                  {kelompok.anggota.map((m) => (
                    <option key={m.id} value={String(m.id)}>
                      {m.nama}
                      {m.angkatan ? ` (${m.angkatan})` : ""}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="block font-mono text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  Kontak PIC
                </span>
                <input
                  type="text"
                  maxLength={120}
                  value={kontakPic}
                  onChange={(e) => setKontakPic(e.target.value)}
                  disabled={saving}
                  placeholder="Mis. WA 08xxxx / wa.me/..."
                  className="mit-input h-10 w-full px-3 text-sm"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="block font-mono text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Deskripsi Kelompok
              </span>
              <textarea
                rows={2}
                maxLength={500}
                value={deskripsi}
                onChange={(e) => setDeskripsi(e.target.value)}
                disabled={saving}
                placeholder="Deskripsi singkat kelompok (opsional)"
                className="mit-input w-full resize-none px-3 py-2 text-sm"
              />
            </label>

            <label className="block space-y-1">
              <span className="block font-mono text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Rules Kelompok
              </span>
              <textarea
                rows={5}
                maxLength={3000}
                value={rules}
                onChange={(e) => setRules(e.target.value)}
                disabled={saving}
                placeholder="Aturan/ketentuan MIT kelompok untuk maba..."
                className="mit-input w-full resize-y px-3 py-2 text-sm"
              />
            </label>

            {saveError && (
              <div
                role="alert"
                style={{
                  background: "var(--alert-soft)",
                  borderColor: "var(--alert)",
                  color: "var(--alert)",
                }}
                className="flex items-start gap-2 rounded-[11px] border px-3 py-2.5 text-xs font-medium"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{saveError}</span>
              </div>
            )}

            <div
              style={{ borderColor: "var(--divider)" }}
              className="flex items-center justify-end border-t pt-3.5"
            >
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-[11px] bg-gradient-to-r from-[#4B6982] to-[#73B0D0] px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-[0_8px_18px_-6px_rgba(74,141,179,0.5)] disabled:opacity-55"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                <span>{saving ? "Menyimpan..." : "Simpan Perubahan"}</span>
              </button>
            </div>
          </div>
        </section>
      )}
    </FolderPageFrame>
  );
}
