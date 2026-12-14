"use client";

import { useState, type FormEvent } from "react";
import { AlertTriangle, Loader2, XCircle } from "lucide-react";
import { ModalDialog, ModalDialogContent } from "@/components/ui/dialog";
import { isApiError } from "@/lib/api-client";
import {
  formatMeetingDateLabel,
  formatMeetingTimeRange,
} from "@/lib/todo-date";
import type { CancelTodoPayload } from "@/lib/warga-todo-actions-api";
import type { TodoItem } from "@/types/todo";

interface CancelTodoModalProps {
  item: TodoItem;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirmCancel: (id: number, payload: CancelTodoPayload) => Promise<void>;
}

const QUICK_CANCEL_REASONS = [
  "Ada keperluan mendadak di jam pertemuan.",
  "Jadwal kuliah / praktikum berubah mendadak.",
  "Sedang kurang sehat, silakan ajukan ulang di slot berikutnya.",
] as const;

export function CancelTodoModal({
  item,
  open,
  onOpenChange,
  onConfirmCancel,
}: CancelTodoModalProps) {
  const [alasan, setAlasan] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const trimmedReason = alasan.trim();
  const isSubmitDisabled = submitting || trimmedReason.length === 0;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (trimmedReason.length === 0) {
      setFieldError("Alasan pembatalan wajib diisi.");
      return;
    }

    setSubmitting(true);
    setFieldError(null);
    setFormError(null);

    try {
      await onConfirmCancel(item.id, { alasan: trimmedReason });
      onOpenChange(false);
    } catch (error) {
      if (isApiError(error)) {
        const alasanErr = error.errors.find((e) => e.field === "alasan")?.message;
        if (alasanErr) {
          setFieldError(alasanErr);
        }
        setFormError(error.message);
      } else {
        setFormError("Gagal membatalkan jadwal pertemuan.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  const dateLabel = formatMeetingDateLabel(item);
  const timeRange = formatMeetingTimeRange(item);
  const leadMaba =
    item.pesertaMaba.find((m) => m.isPengaju) ?? item.pesertaMaba[0];
  const mabaSummary = leadMaba
    ? item.pesertaMaba.length > 1
      ? `${leadMaba.nama} (+${item.pesertaMaba.length - 1} Maba lainnya)`
      : leadMaba.nama
    : "peserta Maba";

  return (
    <ModalDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!submitting) onOpenChange(nextOpen);
      }}
    >
      <ModalDialogContent
        title="BATALKAN JADWAL PERTEMUAN"
        description={`Pembatalan pertemuan dengan ${mabaSummary}`}
        className="max-w-[480px]"
        bodyClassName="space-y-4"
      >
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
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
            <div className="space-y-1">
              <p className="text-sm font-bold text-[var(--text-primary)]">
                Batalkan jadwal dengan {mabaSummary}?
              </p>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                Alasan pembatalan wajib diisi agar maba mendapat notifikasi yang
                jelas dan bisa menjadwalkan ulang.
              </p>
            </div>
          </div>

          <div
            style={{
              background: "var(--card-soft-bg)",
              borderColor: "var(--border-soft)",
            }}
            className="space-y-1 rounded-[12px] border p-3 text-xs"
          >
            <p className="font-bold text-[var(--text-primary)]">
              {mabaSummary}{" "}
              {leadMaba && (
                <span className="font-mono font-semibold text-[var(--sky-deep)]">
                  ({leadMaba.nimNrp})
                </span>
              )}
            </p>
            <p className="font-mono text-[11px] font-semibold text-[var(--text-secondary)]">
              {dateLabel} · {timeRange}
            </p>
            {item.lokasiFinal?.trim() && (
              <p className="text-[var(--text-secondary)]">
                Lokasi: {item.lokasiFinal}
              </p>
            )}
          </div>

          {formError && (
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
              <span>{formError}</span>
            </div>
          )}

          {/* Quick reason chips */}
          <div className="space-y-1.5">
            <p className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Pilih Alasan Cepat
            </p>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_CANCEL_REASONS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    setAlasan(preset);
                    setFieldError(null);
                    setFormError(null);
                  }}
                  style={{
                    background: "var(--pill-bg)",
                    color: "var(--pill-text)",
                    borderColor: "var(--border-soft)",
                  }}
                  className="cursor-pointer rounded-full border px-2.5 py-1 text-left text-[11px] font-medium transition-colors hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {/* Mandatory Reason Input */}
          <div className="space-y-1.5">
            <label
              htmlFor="warga-cancel-alasan"
              className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
            >
              Alasan Pembatalan{" "}
              <span style={{ color: "var(--alert)" }}>*</span>
            </label>
            <textarea
              id="warga-cancel-alasan"
              rows={3}
              maxLength={500}
              placeholder="Tuliskan alasan berhalangan sebelum pertemuan..."
              value={alasan}
              onChange={(e) => {
                setAlasan(e.target.value);
                setFieldError(null);
                setFormError(null);
              }}
              style={fieldError ? { borderColor: "var(--alert)" } : undefined}
              className="mit-input w-full px-3 py-2 text-sm"
              required
            />
            {fieldError ? (
              <p
                style={{ color: "var(--alert)" }}
                className="text-xs font-medium"
              >
                {fieldError}
              </p>
            ) : (
              trimmedReason.length === 0 && (
                <p className="text-[11px] text-[var(--text-muted)]">
                  Isi alasan terlebih dahulu untuk mengaktifkan tombol konfirmasi
                  batal.
                </p>
              )
            )}
          </div>

          {/* Footer Buttons */}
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
              Kembali
            </button>
            <button
              type="submit"
              disabled={isSubmitDisabled}
              style={{ background: "var(--alert)", color: "#FFFFFF" }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[11px] px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider transition-all hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {submitting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <XCircle className="h-3.5 w-3.5" />
              )}
              <span>
                {submitting ? "Membatalkan..." : "Konfirmasi Batal"}
              </span>
            </button>
          </div>
        </form>
      </ModalDialogContent>
    </ModalDialog>
  );
}
