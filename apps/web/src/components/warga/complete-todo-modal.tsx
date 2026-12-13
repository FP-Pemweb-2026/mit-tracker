"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Eraser,
  Loader2,
  PenTool,
} from "lucide-react";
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

const CANVAS_WIDTH = 440;
const CANVAS_HEIGHT = 140;

export function CompleteTodoModal({
  item,
  open,
  onOpenChange,
  onConfirmComplete,
}: CompleteTodoModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const [hasStrokes, setHasStrokes] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "#1E2B37";
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
  }, []);

  function getCanvasCoords(event: PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  function handlePointerDown(event: PointerEvent<HTMLCanvasElement>) {
    if (submitting) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    canvas.setPointerCapture(event.pointerId);
    const { x, y } = getCanvasCoords(event);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 0.01, y + 0.01);
    ctx.stroke();
    isDrawingRef.current = true;
    setHasStrokes(true);
  }

  function handlePointerMove(event: PointerEvent<HTMLCanvasElement>) {
    if (!isDrawingRef.current || submitting) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const { x, y } = getCanvasCoords(event);
    ctx.lineTo(x, y);
    ctx.stroke();
  }

  function handlePointerUp(event: PointerEvent<HTMLCanvasElement>) {
    if (!isDrawingRef.current) return;
    const canvas = canvasRef.current;
    if (canvas && canvas.hasPointerCapture(event.pointerId)) {
      canvas.releasePointerCapture(event.pointerId);
    }
    isDrawingRef.current = false;
  }

  function handleClearCanvas() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    setHasStrokes(false);
  }

  async function handleConfirm() {
    setSubmitting(true);
    setErrorMessage(null);

    let ttdDigitalUrl: string | undefined;
    if (hasStrokes && canvasRef.current) {
      ttdDigitalUrl = canvasRef.current.toDataURL("image/png");
    }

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

        {/* Optional Digital Signature Pad */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="warga-ttd-canvas"
              className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
            >
              <PenTool className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
              <span>
                Tanda Tangan Digital{" "}
                <span className="font-normal text-[var(--text-muted)]">
                  (Opsional)
                </span>
              </span>
            </label>

            <button
              type="button"
              disabled={submitting || !hasStrokes}
              onClick={handleClearCanvas}
              className="vec-btn inline-flex items-center gap-1 px-2.5 py-1 font-mono text-[10.5px] font-bold uppercase disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Eraser className="h-3 w-3" />
              <span>Bersihkan</span>
            </button>
          </div>

          <div
            style={{ borderColor: "var(--border-strong)" }}
            className="overflow-hidden rounded-[11px] border bg-white"
          >
            <canvas
              id="warga-ttd-canvas"
              ref={canvasRef}
              width={CANVAS_WIDTH}
              height={CANVAS_HEIGHT}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              style={{ touchAction: "none" }}
              className="block h-[136px] w-full cursor-crosshair bg-white"
            />
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">
            {hasStrokes
              ? "Tanda tangan siap dilampirkan sebagai bukti TTD digital."
              : "Boleh dikosongkan jika hanya ingin konfirmasi selesai tanpa goresan TTD."}
          </p>
        </div>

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
