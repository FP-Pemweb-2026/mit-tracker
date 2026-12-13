"use client";

import { CheckCircle2 } from "lucide-react";
import { computeSafePercent } from "@/lib/maba-dashboard-utils";

export function TotalTtdCard({
  totalTtdSah,
  targetTotal = 100,
  loading,
}: {
  totalTtdSah: number;
  targetTotal?: number;
  loading: boolean;
}) {
  const safeTarget = Math.max(1, targetTotal);
  const pct = computeSafePercent(totalTtdSah, safeTarget);
  const filledBlocks = Math.round(pct / 10);
  const isComplete = totalTtdSah >= safeTarget;

  return (
    <section
      style={{ background: "var(--card-total-bg)" }}
      className="vec-card relative flex flex-col justify-between overflow-hidden p-4 sm:p-5"
    >
      {/* Gentle Floating Vector Orbs */}
      <svg
        className="pointer-events-none absolute -right-4 -bottom-4 h-28 w-28 opacity-85"
        viewBox="0 0 120 120"
        aria-hidden="true"
      >
        <circle className="vec-float" cx="84" cy="84" r="44" fill="var(--vector-shape)" />
        <circle className="vec-float-alt" cx="96" cy="96" r="22" fill="var(--vector-shape-2)" />
      </svg>

      <div className="relative z-10">
        <div className="flex items-center justify-between font-mono text-[11px] font-bold">
          <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
            <CheckCircle2 className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
            <span>TOTAL TTD SAH</span>
          </span>
          <span
            style={
              isComplete
                ? { background: "var(--done-soft)", color: "var(--done)" }
                : { background: "var(--sky-pale)", color: "var(--sky-deep)" }
            }
            className="rounded-full px-2 py-0.5 tabular-nums"
          >
            {loading ? "..." : `${pct}%`}
          </span>
        </div>

        {loading ? (
          <div className="mt-3 space-y-3">
            <div className="h-11 w-28 animate-pulse rounded-lg bg-[var(--track-bg)]" />
            <div className="h-7 w-full animate-pulse rounded-[10px] bg-[var(--track-bg)]" />
          </div>
        ) : (
          <>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-4xl sm:text-5xl font-bold leading-none tracking-tight text-[var(--text-primary)] tabular-nums">
                {totalTtdSah}
              </span>
              <span className="font-mono text-xs font-bold text-[var(--text-secondary)] tabular-nums">
                / {safeTarget} TTD MIN.
              </span>
            </div>

            <div
              style={{
                background: "var(--seg-bg)",
                borderColor: "var(--border-soft)",
              }}
              className="mt-3.5 grid grid-cols-10 gap-1.5 rounded-[10px] border p-1.5"
              aria-label={`Progres total ${pct} persen`}
            >
              {Array.from({ length: 10 }, (_, idx) => (
                <div
                  key={idx}
                  className="h-3 rounded-[4px] transition-all duration-300"
                  style={{
                    background:
                      idx < filledBlocks
                        ? isComplete
                          ? "linear-gradient(0deg, var(--done) 0%, #83DEC3 100%)"
                          : "linear-gradient(0deg, #5194BA 0%, #8FCCEC 100%)"
                        : "var(--seg-empty)",
                  }}
                />
              ))}
            </div>
          </>
        )}
      </div>

      <p className="relative z-10 mt-3 font-mono text-[11px] text-[var(--text-secondary)]">
        {isComplete
          ? "Target minimum tanda tangan sah sudah terpenuhi!"
          : `Butuh ${Math.max(0, safeTarget - totalTtdSah)} TTD sah lagi untuk target ${safeTarget}`}
      </p>
    </section>
  );
}
