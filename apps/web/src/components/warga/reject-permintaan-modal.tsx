"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AlertTriangle, Loader2, X } from "lucide-react";
import { isApiError } from "@/lib/api-client";
import {
  formatSlotTanggal,
  validateRejectReason,
} from "@/lib/warga-permintaan-validation";
import type {
  RejectPermintaanPayload,
  WargaPermintaanItem,
} from "@/types/warga-permintaan";

interface RejectPermintaanModalProps {
  item: WargaPermintaanItem;
  onClose: () => void;
  onSubmitReject: (
    id: number,
    payload: RejectPermintaanPayload,
  ) => Promise<void>;
}

const QUICK_REASONS = [
  "Jadwal kelompok pada jam tersebut sedang bentrok.",
  "Ada agenda mendadak, silakan ajukan waktu lain.",
  "Mohon ajukan ulang dengan tanggal atau jam yang berbeda.",
] as const;

export function RejectPermintaanModal({
  item,
  onClose,
  onSubmitReject,
}: RejectPermintaanModalProps) {
  const [alasan, setAlasan] = useState("");
  const [fieldError, setFieldError] = useState<string | undefined>(undefined);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isSubmitDisabled = submitting || alasan.trim().length === 0;
  const leadMaba =
    item.pesertaMaba.find((m) => m.isPengaju) ?? item.pesertaMaba[0];

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !submitting) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [submitting, onClose]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const validationError = validateRejectReason(alasan);
    if (validationError) {
      setFieldError(validationError);
      return;
    }

    setSubmitting(true);
    setFieldError(undefined);
    setFormError(null);

    try {
      await onSubmitReject(item.id, { alasan: alasan.trim() });
      onClose();
    } catch (error) {
      if (isApiError(error)) {
        const alasanApiError = error.errors.find(
          (err) => err.field === "alasan",
        )?.message;
        if (alasanApiError) {
          setFieldError(alasanApiError);
        }
        setFormError(error.message);
      } else {
        setFormError("Terjadi kesalahan saat menolak permintaan MIT.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="reject-permintaan-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "var(--modal-backdrop)" }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !submitting) {
          onClose();
        }
      }}
    >
      <div className="vec-card flex max-h-[90vh] w-full max-w-[500px] flex-col overflow-hidden">
        <div
          style={{
            background: "var(--card-soft-bg)",
            borderColor: "var(--divider)",
          }}
          className="flex shrink-0 items-center justify-between border-b px-5 py-4"
        >
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--alert)]">
              TOLAK PERMINTAAN MIT
            </p>
            <h2
              id="reject-permintaan-title"
              className="text-base font-bold text-[var(--text-primary)]"
            >
              Konfirmasi Penolakan
            </h2>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Tutup modal tolak"
            className="vec-btn flex h-8 w-8 items-center justify-center"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="space-y-4 overflow-y-auto px-5 py-4"
        >
          <div
            style={{
              background: "var(--subcard-bg)",
              borderColor: "var(--border-soft)",
            }}
            className="space-y-1 rounded-[12px] border p-3 text-xs"
          >
            <p className="font-bold text-[var(--text-primary)]">
              {leadMaba
                ? item.pesertaMaba.length > 1
                  ? `${leadMaba.nama} (+${item.pesertaMaba.length - 1} Maba)`
                  : leadMaba.nama
                : "Permintaan Maba"}
            </p>
            <p className="font-mono text-[11px] text-[var(--text-secondary)]">
              {formatSlotTanggal(item.tanggalUsulan)} ·{" "}
              {item.jamMulaiUsulan.slice(0, 5)}–
              {item.jamSelesaiUsulan.slice(0, 5)} WIB
            </p>
          </div>

          <div className="space-y-1.5">
            <span className="block font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Pilih Alasan Cepat
            </span>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_REASONS.map((reason) => (
                <button
                  key={reason}
                  type="button"
                  onClick={() => {
                    setAlasan(reason);
                    setFieldError(undefined);
                  }}
                  className="vec-btn px-2.5 py-1 text-left text-[11px]"
                >
                  {reason}
                </button>
              ))}
            </div>
          </div>

          <label className="block space-y-1">
            <span className="block font-mono text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Alasan Penolakan *
            </span>
            <textarea
              rows={3}
              value={alasan}
              onChange={(e) => {
                setAlasan(e.target.value);
                if (fieldError) setFieldError(undefined);
              }}
              placeholder="Tuliskan alasan penolakan yang jelas untuk Maba..."
              className="mit-input w-full px-3 py-2 text-xs"
            />
            {fieldError && (
              <span className="block text-xs font-semibold text-[var(--alert)]">
                {fieldError}
              </span>
            )}
          </label>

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

          <div
            style={{ borderColor: "var(--divider)" }}
            className="flex flex-wrap items-center justify-end gap-2 border-t pt-3.5"
          >
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="vec-btn px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitDisabled}
              style={{ background: "var(--alert)", color: "#FFFFFF" }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[11px] px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider disabled:opacity-55"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{submitting ? "Menolak..." : "Tolak Permintaan"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
