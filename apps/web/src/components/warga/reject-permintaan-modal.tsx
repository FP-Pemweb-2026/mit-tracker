"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AlertTriangle, Loader2, Users, X } from "lucide-react";
import { isApiError } from "@/lib/api-client";
import {
  formatSlotTanggal,
  validateRejectReason,
  type PermintaanGroupInfo,
} from "@/lib/warga-permintaan-validation";
import type {
  RejectPermintaanPayload,
  WargaPermintaanItem,
} from "@/types/warga-permintaan";

interface RejectPermintaanModalProps {
  item: WargaPermintaanItem;
  isSlotFull: boolean;
  groupInfo?: PermintaanGroupInfo;
  onClose: () => void;
  onSubmitReject: (
    id: number,
    payload: RejectPermintaanPayload,
  ) => Promise<void>;
}

const QUICK_REASONS = [
  "Kuota slot sudah penuh, silakan pilih slot lain.",
  "Jadwal bentrok dengan kegiatan lain.",
  "Ada keperluan mendadak di jam tersebut.",
] as const;

export function RejectPermintaanModal({
  item,
  isSlotFull,
  groupInfo,
  onClose,
  onSubmitReject,
}: RejectPermintaanModalProps) {
  const [alasan, setAlasan] = useState(() =>
    isSlotFull ? QUICK_REASONS[0] : "",
  );
  const [fieldError, setFieldError] = useState<string | undefined>(undefined);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isSubmitDisabled = submitting || alasan.trim().length === 0;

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
      <div className="vec-card flex max-h-[90vh] w-full max-w-[460px] flex-col overflow-hidden">
        {/* Header */}
        <div
          className="flex shrink-0 items-center justify-between border-b px-5 py-3.5"
          style={{
            background: "var(--topbar-grad)",
            borderColor: "var(--border-soft)",
            color: "#ffffff",
          }}
        >
          <h2
            id="reject-permintaan-title"
            className="font-mono text-xs font-bold uppercase tracking-wider"
          >
            Tolak Permintaan MIT
          </h2>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Tutup modal tolak permintaan"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-[8px] border border-white/25 text-white hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex-1 space-y-4 overflow-y-auto p-5"
        >
          <div className="flex items-start gap-3">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px]"
              style={{
                background: "var(--alert-soft)",
                color: "var(--alert)",
              }}
            >
              <AlertTriangle className="h-4 w-4" />
            </div>
            <div className="space-y-1">
              <p
                className="text-base font-bold"
                style={{ color: "var(--text-primary)" }}
              >
                Tolak permintaan MIT ini?
              </p>
              <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                Alasan penolakan akan dikirimkan ke Maba agar dapat mengajukan
                ulang di slot lain.
              </p>
            </div>
          </div>

          <div
            className="space-y-1 rounded-[12px] border p-3 text-xs"
            style={{
              background: "var(--subcard-bg)",
              borderColor: "var(--border-soft)",
            }}
          >
            <p className="font-bold" style={{ color: "var(--text-primary)" }}>
              {item.maba.nama}{" "}
              <span
                className="font-mono tabular-nums"
                style={{ color: "var(--sky-deep)" }}
              >
                ({item.maba.nimNrp})
              </span>
            </p>
            <p
              className="font-mono text-[11px] font-bold tabular-nums"
              style={{ color: "var(--text-secondary)" }}
            >
              {formatSlotTanggal(item.jadwal.tanggal)} · {item.jadwal.jamMulai}{" "}
              – {item.jadwal.jamSelesai} WIB
            </p>
          </div>

          {groupInfo && groupInfo.members.length > 1 && (
            <div
              className="flex items-start gap-2 rounded-[10px] border px-3 py-2 text-xs"
              style={{
                background: "var(--sky-pale)",
                borderColor: "var(--badge-border)",
                color: "var(--text-secondary)",
              }}
            >
              <Users
                className="mt-0.5 h-3.5 w-3.5 shrink-0"
                style={{ color: "var(--sky-deep)" }}
              />
              <span>
                Permintaan ini bagian dari Grup{" "}
                <strong style={{ color: "var(--text-primary)" }}>
                  {groupInfo.kodeGrup}
                </strong>
                . Penolakan ini hanya berlaku untuk{" "}
                <strong style={{ color: "var(--text-primary)" }}>
                  {item.maba.nama}
                </strong>
                .
              </span>
            </div>
          )}

          {formError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-[12px] border px-3 py-2 text-xs font-medium"
              style={{
                background: "var(--alert-soft)",
                borderColor: "var(--alert)",
                color: "var(--alert)",
              }}
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {/* Quick reason chips */}
          <div className="space-y-1.5">
            <p
              className="font-mono text-[10px] font-bold uppercase tracking-wider"
              style={{ color: "var(--text-muted)" }}
            >
              Pilih Alasan Cepat
            </p>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_REASONS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    setAlasan(preset);
                    setFieldError(undefined);
                    setFormError(null);
                  }}
                  className="cursor-pointer rounded-full border px-2.5 py-1 text-left text-[11px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                  style={{
                    background: "var(--pill-bg)",
                    borderColor: "var(--border-soft)",
                    color: "var(--pill-text)",
                  }}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {/* Alasan textarea */}
          <div className="space-y-1">
            <label
              htmlFor="reject-alasan"
              className="block font-mono text-[11px] font-bold uppercase tracking-wider"
              style={{ color: "var(--text-secondary)" }}
            >
              Alasan Penolakan <span style={{ color: "var(--alert)" }}>*</span>
            </label>
            <textarea
              id="reject-alasan"
              rows={3}
              maxLength={500}
              placeholder="Tuliskan alasan singkat penolakan..."
              value={alasan}
              onChange={(e) => {
                setAlasan(e.target.value);
                setFieldError(undefined);
                setFormError(null);
              }}
              className="mit-input w-full px-3 py-2 text-sm"
              style={
                fieldError ? { borderColor: "var(--alert)" } : undefined
              }
              required
            />
            {fieldError && (
              <p
                className="text-xs font-medium"
                style={{ color: "var(--alert)" }}
              >
                {fieldError}
              </p>
            )}
          </div>

          <div
            className="flex items-center justify-end gap-2.5 border-t pt-4"
            style={{ borderColor: "var(--divider)" }}
          >
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="vec-btn px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider disabled:cursor-not-allowed disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitDisabled}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[11px] px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              style={{ background: "var(--alert)" }}
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{submitting ? "Menolak..." : "Ya, Tolak Permintaan"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
