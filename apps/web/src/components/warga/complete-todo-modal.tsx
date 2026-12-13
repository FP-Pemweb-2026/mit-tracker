"use client";

import { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileSignature,
  Loader2,
  PenLine,
  Users,
} from "lucide-react";
import {
  DigitalSignaturePad,
  type DigitalSignaturePadHandle,
} from "@/components/shared/digital-signature-pad";
import { ModalDialog, ModalDialogContent } from "@/components/ui/dialog";
import { useAuth } from "@/context/auth-context";
import { isApiError } from "@/lib/api-client";
import {
  formatMeetingDateLabel,
  formatMeetingTimeRange,
} from "@/lib/todo-date";
import type { CompleteTodoPayload } from "@/lib/warga-todo-actions-api";
import type { TodoItem } from "@/types/todo";

interface CompleteTodoModalProps {
  item: TodoItem;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirmComplete: (
    id: number,
    payload: CompleteTodoPayload,
  ) => Promise<void>;
}

export function CompleteTodoModal({
  item,
  open,
  onOpenChange,
  onConfirmComplete,
}: CompleteTodoModalProps) {
  const { user } = useAuth();
  const signaturePadRef = useRef<DigitalSignaturePadHandle | null>(null);

  const hasSavedSig = Boolean(user?.savedTtdUrl);
  const pendingMabaList = useMemo(() => {
    const pendingIds = new Set(item.pendingMabaIds ?? []);
    if (pendingIds.size === 0) return item.pesertaMaba;
    return item.pesertaMaba.filter((m) => pendingIds.has(m.id));
  }, [item.pendingMabaIds, item.pesertaMaba]);

  const [selectedMabaIds, setSelectedMabaIds] = useState<number[]>(() =>
    pendingMabaList.map((m) => m.id),
  );
  const [signatureMode, setSignatureMode] = useState<"saved" | "draw">(
    hasSavedSig ? "saved" : "draw",
  );
  const [saveAsDefault, setSaveAsDefault] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  function toggleMaba(mabaId: number) {
    setSelectedMabaIds((prev) =>
      prev.includes(mabaId)
        ? prev.filter((id) => id !== mabaId)
        : [...prev, mabaId],
    );
  }

  async function handleConfirm() {
    if (selectedMabaIds.length === 0) {
      setErrorMessage("Pilih minimal 1 Maba yang akan diberi TTD sah.");
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);

    try {
      let payload: CompleteTodoPayload = {
        mabaIds: selectedMabaIds,
      };

      if (signatureMode === "saved" && hasSavedSig) {
        payload = {
          mabaIds: selectedMabaIds,
          useSavedSignature: true,
        };
      } else {
        const exported = signaturePadRef.current?.exportPngDataUrl() ?? null;
        payload = {
          mabaIds: selectedMabaIds,
          useSavedSignature: false,
          ttdDigitalUrl: exported,
          saveAsDefault: exported ? saveAsDefault : false,
        };
      }

      await onConfirmComplete(item.id, payload);
      onOpenChange(false);
    } catch (error) {
      setErrorMessage(
        isApiError(error)
          ? error.message
          : "Gagal mengonfirmasi pertemuan selesai.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  const dateLabel = formatMeetingDateLabel(item);
  const timeRange = formatMeetingTimeRange(item);

  return (
    <ModalDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!submitting) onOpenChange(nextOpen);
      }}
    >
      <ModalDialogContent
        title="KONFIRMASI SELESAI & TTD SAH"
        description={`Minggu ${item.minggu.nomorMinggu} · ${dateLabel}`}
        className="max-w-[540px]"
        bodyClassName="space-y-4"
      >
        <div
          style={{
            background: "var(--card-soft-bg)",
            borderColor: "var(--border-soft)",
          }}
          className="space-y-1.5 rounded-[12px] border p-3.5 text-xs"
        >
          <p className="font-semibold text-[var(--text-primary)]">
            {dateLabel} · {timeRange}
          </p>
          {(item.lokasiFinal?.trim() || item.lokasiUsulan?.trim()) && (
            <p className="text-[var(--text-secondary)]">
              Lokasi: {item.lokasiFinal?.trim() || item.lokasiUsulan?.trim()}
            </p>
          )}
        </div>

        {/* Pilih Maba yang diberi TTD */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              <Users className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
              <span>
                Pilih Maba Diberi TTD ({selectedMabaIds.length}/
                {pendingMabaList.length})
              </span>
            </span>

            {pendingMabaList.length > 1 && (
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setSelectedMabaIds(pendingMabaList.map((m) => m.id))
                  }
                  className="vec-btn px-2 py-0.5 font-mono text-[10px] font-bold"
                >
                  Semua
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedMabaIds([])}
                  className="vec-btn px-2 py-0.5 font-mono text-[10px] font-bold"
                >
                  Kosongkan
                </button>
              </div>
            )}
          </div>

          <div className="grid max-h-36 grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2">
            {pendingMabaList.map((m) => {
              const checked = selectedMabaIds.includes(m.id);
              return (
                <label
                  key={m.id}
                  style={{
                    background: checked
                      ? "var(--done-soft)"
                      : "var(--subcard-bg)",
                    borderColor: checked
                      ? "var(--done)"
                      : "var(--border-soft)",
                  }}
                  className="flex cursor-pointer items-center gap-2 rounded-[10px] border px-2.5 py-2 text-xs"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={submitting}
                    onChange={() => toggleMaba(m.id)}
                    className="h-4 w-4 accent-[var(--done)]"
                  />
                  <div className="min-w-0">
                    <p className="truncate font-bold text-[var(--text-primary)]">
                      {m.nama}
                    </p>
                    <p className="font-mono text-[10px] text-[var(--text-secondary)]">
                      {m.nimNrp}
                    </p>
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        {/* Mode TTD Digital (Auto-save / Pakai Tersimpan) */}
        <div className="space-y-2.5">
          {hasSavedSig && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setSignatureMode("saved")}
                style={
                  signatureMode === "saved"
                    ? {
                        background: "var(--sky-pale)",
                        borderColor: "var(--sky-deep)",
                        color: "var(--sky-deep)",
                      }
                    : {
                        background: "var(--subcard-bg)",
                        borderColor: "var(--border-soft)",
                        color: "var(--text-secondary)",
                      }
                }
                className="flex cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border-2 px-3 py-2 font-mono text-xs font-bold"
              >
                <FileSignature className="h-3.5 w-3.5" />
                <span>Pakai TTD Tersimpan</span>
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={() => setSignatureMode("draw")}
                style={
                  signatureMode === "draw"
                    ? {
                        background: "var(--sky-pale)",
                        borderColor: "var(--sky-deep)",
                        color: "var(--sky-deep)",
                      }
                    : {
                        background: "var(--subcard-bg)",
                        borderColor: "var(--border-soft)",
                        color: "var(--text-secondary)",
                      }
                }
                className="flex cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border-2 px-3 py-2 font-mono text-xs font-bold"
              >
                <PenLine className="h-3.5 w-3.5" />
                <span>Gambar TTD Baru</span>
              </button>
            </div>
          )}

          {signatureMode === "saved" && user?.savedTtdUrl ? (
            <div
              style={{
                background: "#FFFFFF",
                borderColor: "var(--border-soft)",
              }}
              className="flex flex-col items-center justify-center gap-2 rounded-[12px] border p-3"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={user.savedTtdUrl}
                alt="Tanda tangan digital tersimpan"
                className="max-h-28 w-auto object-contain"
              />
              <span className="font-mono text-[10.5px] font-semibold text-[var(--done)]">
                Siap pakai TTD tersimpan · 1 klik selesai
              </span>
            </div>
          ) : (
            <div className="space-y-2">
              <DigitalSignaturePad
                ref={signaturePadRef}
                id={`warga-ttd-canvas-${item.id}`}
                disabled={submitting}
              />
              <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--text-secondary)]">
                <input
                  type="checkbox"
                  checked={saveAsDefault}
                  disabled={submitting}
                  onChange={(e) => setSaveAsDefault(e.target.checked)}
                  className="h-4 w-4 accent-[var(--sky-deep)]"
                />
                <span>
                  Simpan TTD ini ke profil agar pertemuan berikutnya otomatis 1
                  klik
                </span>
              </label>
            </div>
          )}
        </div>

        {errorMessage && (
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
            <span>{errorMessage}</span>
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
            disabled={submitting || selectedMabaIds.length === 0}
            onClick={() => void handleConfirm()}
            style={{ background: "var(--done)", color: "#FFFFFF" }}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-[11px] px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider shadow-[0_8px_18px_-6px_rgba(59,140,117,0.5)] transition-all hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-55"
          >
            {submitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5" />
            )}
            <span>
              {submitting ? "Menyimpan..." : "Ya, Konfirmasi Selesai"}
            </span>
          </button>
        </div>
      </ModalDialogContent>
    </ModalDialog>
  );
}
