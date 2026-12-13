"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRightLeft,
  Check,
  Loader2,
  Search,
  Users,
} from "lucide-react";
import { ModalDialog, ModalDialogContent } from "@/components/ui/dialog";
import { adminKelompokApi } from "@/lib/admin-kelompok-api";
import { isApiError } from "@/lib/api-client";
import type {
  AdminKelompokItem,
  AdminWargaMemberOption,
} from "@/types/admin-kelompok";

interface KelompokMembersModalProps {
  kelompok: AdminKelompokItem;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaveMembers: (kelompokId: number, wargaIds: number[]) => Promise<void>;
}

type MemberFilter = "all" | "current" | "unassigned" | "other";

export function KelompokMembersModal({
  kelompok,
  open,
  onOpenChange,
  onSaveMembers,
}: KelompokMembersModalProps) {
  const [wargaUsers, setWargaUsers] = useState<AdminWargaMemberOption[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(() => new Set());
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterMode, setFilterMode] = useState<MemberFilter>("all");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    adminKelompokApi
      .listWargaUsers()
      .then((users) => {
        if (!active) return;
        const onlyWarga = users.filter((u) => u.role === "WARGA");
        setWargaUsers(onlyWarga);
        setSelectedIds(
          new Set(
            onlyWarga
              .filter((u) => u.kelompokId === kelompok.id)
              .map((u) => u.id),
          ),
        );
        setLoadError(null);
      })
      .catch((error) => {
        if (!active) return;
        const msg = isApiError(error)
          ? error.message
          : "Gagal memuat daftar akun warga.";
        setLoadError(msg);
      })
      .finally(() => {
        if (!active) return;
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [kelompok.id]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return wargaUsers.filter((u) => {
      if (filterMode === "current" && u.kelompokId !== kelompok.id) {
        return false;
      }
      if (filterMode === "unassigned" && u.kelompokId !== null) {
        return false;
      }
      if (
        filterMode === "other" &&
        (u.kelompokId === null || u.kelompokId === kelompok.id)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        u.nama.toLowerCase().includes(q) ||
        u.nimNrp.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.kelompok?.namaKelompok ?? "").toLowerCase().includes(q)
      );
    });
  }, [wargaUsers, searchQuery, filterMode, kelompok.id]);

  const moveFromOtherCount = useMemo(() => {
    let count = 0;
    for (const u of wargaUsers) {
      if (
        selectedIds.has(u.id) &&
        u.kelompokId !== null &&
        u.kelompokId !== kelompok.id
      ) {
        count += 1;
      }
    }
    return count;
  }, [wargaUsers, selectedIds, kelompok.id]);

  function toggleUser(userId: number) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) {
        next.delete(userId);
      } else {
        next.add(userId);
      }
      return next;
    });
    setSubmitError(null);
  }

  async function handleSave() {
    setSubmitting(true);
    setSubmitError(null);
    try {
      await onSaveMembers(kelompok.id, Array.from(selectedIds));
      onOpenChange(false);
    } catch (error) {
      const msg = isApiError(error)
        ? error.message
        : "Gagal menyimpan pemetaan anggota warga.";
      setSubmitError(msg);
    } finally {
      setSubmitting(false);
    }
  }

  const filterTabs: Array<{ key: MemberFilter; label: string }> = [
    { key: "all", label: "Semua" },
    { key: "current", label: "Di Kelompok Ini" },
    { key: "unassigned", label: "Belum Berkelompok" },
    { key: "other", label: "Kelompok Lain" },
  ];

  return (
    <ModalDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!submitting) onOpenChange(nextOpen);
      }}
    >
      <ModalDialogContent
        title={`ATUR ANGGOTA · ${kelompok.namaKelompok}`}
        description="Centang warga untuk menetapkan atau memindahkan ke kelompok ini."
        className="max-w-[580px]"
        bodyClassName="space-y-4"
      >
        {/* Summary & Transfer Notice */}
        <div
          style={{
            background: "var(--card-soft-bg)",
            borderColor: "var(--border-soft)",
          }}
          className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border px-3.5 py-2.5 text-xs"
        >
          <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
            <Users className="h-4 w-4 text-[var(--sky-deep)]" />
            <span className="tabular-nums">
              {selectedIds.size} warga terpilih
            </span>
          </span>
          {moveFromOtherCount > 0 ? (
            <span
              style={{
                background: "var(--pending-soft)",
                color: "var(--pending-text)",
              }}
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10.5px] font-bold"
            >
              <ArrowRightLeft className="h-3 w-3" />
              <span>{moveFromOtherCount} dipindahkan dari kelompok lain</span>
            </span>
          ) : (
            <span className="text-[11px] text-[var(--text-muted)]">
              Uncheck warga untuk melepas dari kelompok ini.
            </span>
          )}
        </div>

        {/* Search & Filter Chips */}
        <div className="space-y-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama warga, NIM/NRP, email, atau kelompok asal..."
              className="mit-input h-10 w-full pr-3 pl-9 text-sm"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {filterTabs.map((tab) => {
              const active = filterMode === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setFilterMode(tab.key)}
                  style={
                    active
                      ? {
                          background: "var(--sky-deep)",
                          color: "#FFFFFF",
                          borderColor: "var(--sky-deep)",
                        }
                      : {
                          background: "var(--pill-bg)",
                          color: "var(--pill-text)",
                          borderColor: "var(--border-soft)",
                        }
                  }
                  className="cursor-pointer rounded-full border px-2.5 py-1 font-mono text-[10.5px] font-bold uppercase tracking-wider transition-colors"
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {submitError && (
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
            <span>{submitError}</span>
          </div>
        )}

        {/* Warga Checklist */}
        {loading ? (
          <div className="space-y-2 py-4">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                style={{ background: "var(--pill-bg)" }}
                className="h-12 w-full animate-pulse rounded-[10px]"
              />
            ))}
          </div>
        ) : loadError ? (
          <div
            role="alert"
            style={{
              background: "var(--alert-soft)",
              borderColor: "var(--alert)",
              color: "var(--alert)",
            }}
            className="rounded-[10px] border p-3.5 text-xs font-medium"
          >
            {loadError}
          </div>
        ) : filteredUsers.length === 0 ? (
          <div
            style={{
              background: "var(--subcard-bg)",
              borderColor: "var(--border-soft)",
            }}
            className="rounded-[12px] border border-dashed py-8 text-center text-xs text-[var(--text-secondary)]"
          >
            Tidak ada akun warga yang cocok dengan filter saat ini.
          </div>
        ) : (
          <div
            style={{ borderColor: "var(--border-soft)" }}
            className="max-h-[280px] divide-y overflow-y-auto rounded-[12px] border"
          >
            {filteredUsers.map((user) => {
              const checked = selectedIds.has(user.id);
              const isFromOtherGroup =
                user.kelompokId !== null && user.kelompokId !== kelompok.id;
              return (
                <label
                  key={user.id}
                  style={{
                    borderColor: "var(--divider)",
                    background: checked
                      ? "var(--todo-nearest-bg)"
                      : "var(--subcard-bg)",
                  }}
                  className="flex cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 transition-colors hover:brightness-98"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={submitting}
                      onChange={() => toggleUser(user.id)}
                      className="h-4 w-4 shrink-0 cursor-pointer accent-[var(--sky-deep)]"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                        {user.nama}
                      </p>
                      <p className="truncate font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                        {user.nimNrp} · {user.email}
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    {user.kelompokId === kelompok.id ? (
                      <span
                        style={{
                          background: "var(--done-soft)",
                          color: "var(--done)",
                        }}
                        className="inline-flex rounded-full px-2 py-0.5 font-mono text-[10px] font-bold uppercase"
                      >
                        Anggota Ini
                      </span>
                    ) : isFromOtherGroup ? (
                      <span
                        style={{
                          background: checked
                            ? "var(--pending-soft)"
                            : "var(--pill-bg)",
                          color: checked
                            ? "var(--pending-text)"
                            : "var(--pill-text)",
                        }}
                        className="inline-flex rounded-full px-2 py-0.5 font-mono text-[10px] font-bold"
                      >
                        {checked
                          ? `Pindah dari ${user.kelompok?.namaKelompok ?? "Kel. lain"}`
                          : user.kelompok?.namaKelompok ?? "Kelompok lain"}
                      </span>
                    ) : (
                      <span
                        style={{
                          background: "var(--pill-bg)",
                          color: "var(--text-muted)",
                        }}
                        className="inline-flex rounded-full px-2 py-0.5 font-mono text-[10px] font-bold uppercase"
                      >
                        Belum Berkelompok
                      </span>
                    )}
                  </div>
                </label>
              );
            })}
          </div>
        )}

        {/* Footer Actions */}
        <div
          style={{ borderColor: "var(--divider)" }}
          className="flex flex-wrap items-center justify-end gap-2 border-t pt-3.5"
        >
          <button
            type="button"
            disabled={submitting}
            onClick={() => onOpenChange(false)}
            className="vec-btn px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider disabled:cursor-not-allowed disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={submitting || loading || Boolean(loadError)}
            onClick={() => void handleSave()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-[11px] bg-gradient-to-r from-[#4B6982] to-[#73B0D0] px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-[0_8px_18px_-6px_rgba(74,141,179,0.5)] transition-all hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Check className="h-3.5 w-3.5" />
            )}
            <span>{submitting ? "Menyimpan..." : "Simpan Anggota"}</span>
          </button>
        </div>
      </ModalDialogContent>
    </ModalDialog>
  );
}
