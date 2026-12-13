"use client";

import { useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";
import {
  DigitalSignaturePad,
  type DigitalSignaturePadHandle,
} from "@/components/shared/digital-signature-pad";
import { ModalDialog, ModalDialogContent } from "@/components/ui/dialog";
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
  const signaturePadRef = useRef<DigitalSignaturePadHandle | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleConfirm() {
    setSubmitting(true);
    setErrorMessage(null);

    // Returns undefined when untouched/cleared so we never send a blank white PNG
    const ttdDigitalUrl = signaturePadRef.current?.exportPngDataUrl();

    try {
      await onConfirmComplete(
        item.id,
        ttdDigitalUrl ? { ttdDigitalUrl } : {},
      );
      onOpenChange(false);
    } catch (error) {
      const msg = isApiError(error)
        ? error.message
        : "Gagal mengonfirmasi pertemuan selesai.";
      setErrorMessage(msg);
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
        title="KONFIRMASI SELESAI / TTD SAH"
        description={`Verifikasi kehadiran untuk ${item.maba.nama}`}
        className="max-w-[520px]"
        bodyClassName="space-y-4"
      >
        <div className="flex items-start gap-3">
          <div
            style={{
              background: "var(--done-soft)",
              color: "var(--done)",
            }}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px]"
          >
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-bold text-[var(--text-primary)]">
              Tandai pertemuan dengan {item.maba.nama} selesai?
            </p>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              Pastikan kamu benar-benar sudah bertemu dengan maba ini. Aksi ini
              hanya mengonfirmasi{" "}
              <strong className="text-[var(--text-primary)]">
                1 maba terpilih
              </strong>{" "}
              menjadi{" "}
              <strong style={{ color: "var(--done)" }}>
                Selesai (TTD Sah)
              </strong>
              .
            </p>
          </div>
        </div>

        {/* Target Maba Summary */}
        <div
          style={{
            background: "var(--card-soft-bg)",
            borderColor: "var(--border-soft)",
          }}
          className="space-y-1 rounded-[12px] border p-3 text-xs"
        >
          <p className="font-bold text-[var(--text-primary)]">
            {item.maba.nama}{" "}
            <span className="font-mono font-semibold text-[var(--sky-deep)]">
              ({item.maba.nimNrp})
            </span>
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

        {/* Reusable Optional Digital Signature Pad */}
        <DigitalSignaturePad
          ref={signaturePadRef}
          id={`warga-ttd-canvas-${item.id}`}
          disabled={submitting}
        />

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
            disabled={submitting}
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
