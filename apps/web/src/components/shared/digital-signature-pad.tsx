"use client";

import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type PointerEvent,
  type Ref,
} from "react";
import { Eraser, PenTool } from "lucide-react";

export interface DigitalSignaturePadHandle {
  clear: () => void;
  hasStrokes: () => boolean;
  /**
   * Returns a PNG data URL when the user has drawn at least one stroke.
   * Returns undefined if the canvas is untouched/cleared so callers never send a blank white image.
   */
  exportPngDataUrl: () => string | undefined;
}

interface DigitalSignaturePadProps {
  ref?: Ref<DigitalSignaturePadHandle>;
  id?: string;
  width?: number;
  height?: number;
  disabled?: boolean;
  label?: string;
  optionalTag?: string;
  onHasStrokesChange?: (hasStrokes: boolean) => void;
}

const DEFAULT_WIDTH = 440;
const DEFAULT_HEIGHT = 144;

export function DigitalSignaturePad({
  ref,
  id = "digital-signature-canvas",
  width = DEFAULT_WIDTH,
  height = DEFAULT_HEIGHT,
  disabled = false,
  label = "Tanda Tangan Digital",
  optionalTag = "(Opsional)",
  onHasStrokesChange,
}: DigitalSignaturePadProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const strokeCountRef = useRef(0);
  const [hasStrokes, setHasStrokes] = useState(false);

  function initializeCanvasBackground(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "#1E2B37";
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
  }

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    initializeCanvasBackground(canvas);
  }, [width, height]);

  function clearCanvas() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    initializeCanvasBackground(canvas);
    strokeCountRef.current = 0;
    isDrawingRef.current = false;
    setHasStrokes(false);
    onHasStrokesChange?.(false);
  }

  useImperativeHandle(ref, () => ({
    clear: clearCanvas,
    hasStrokes: () => strokeCountRef.current > 0,
    exportPngDataUrl: () => {
      if (strokeCountRef.current <= 0 || !canvasRef.current) {
        return undefined;
      }
      return canvasRef.current.toDataURL("image/png");
    },
  }));

  function getCanvasCoords(event: PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = rect.width > 0 ? canvas.width / rect.width : 1;
    const scaleY = rect.height > 0 ? canvas.height / rect.height : 1;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  function handlePointerDown(event: PointerEvent<HTMLCanvasElement>) {
    if (disabled) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    event.preventDefault();
    canvas.setPointerCapture(event.pointerId);

    const { x, y } = getCanvasCoords(event);
    ctx.strokeStyle = "#1E2B37";
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 0.01, y + 0.01);
    ctx.stroke();

    isDrawingRef.current = true;
    strokeCountRef.current += 1;
    if (!hasStrokes) {
      setHasStrokes(true);
      onHasStrokesChange?.(true);
    }
  }

  function handlePointerMove(event: PointerEvent<HTMLCanvasElement>) {
    if (!isDrawingRef.current || disabled) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;

    event.preventDefault();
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

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
        >
          <PenTool className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
          <span>
            {label}{" "}
            {optionalTag && (
              <span className="font-normal text-[var(--text-muted)]">
                {optionalTag}
              </span>
            )}
          </span>
        </label>

        <button
          type="button"
          disabled={disabled || !hasStrokes}
          onClick={clearCanvas}
          className="vec-btn inline-flex items-center gap-1 px-2.5 py-1 font-mono text-[10.5px] font-bold uppercase disabled:cursor-not-allowed disabled:opacity-45"
        >
          <Eraser className="h-3 w-3" />
          <span>Bersihkan</span>
        </button>
      </div>

      <div
        style={{ borderColor: "var(--border-strong)" }}
        className="relative overflow-hidden rounded-[11px] border bg-white"
      >
        <canvas
          id={id}
          ref={canvasRef}
          width={width}
          height={height}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={{ touchAction: "none" }}
          className="block h-[140px] w-full cursor-crosshair select-none bg-white"
        />

        {!hasStrokes && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1 text-[#7C8E9F]">
            <span className="font-mono text-[11px] font-semibold">
              Goreskan tanda tangan di area ini
            </span>
            <span className="text-[10px]">
              Mendukung mouse, stylus, dan layar sentuh HP/tablet
            </span>
          </div>
        )}
      </div>

      <p className="text-[11px] text-[var(--text-muted)]">
        {hasStrokes
          ? "Tanda tangan siap diekspor sebagai PNG dan dilampirkan ke bukti TTD."
          : "Boleh dikosongkan — jika tidak digores, tidak ada gambar blank yang dikirim."}
      </p>
    </div>
  );
}
