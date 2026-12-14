"use client";

import { Layers } from "lucide-react";
import { computeSafePercent } from "@/lib/maba-dashboard-utils";
import type { MabaThresholdItem } from "@/types/maba-dashboard";

export function CompositionTrackerCard({
  thresholds,
  loading,
}: {
  thresholds: MabaThresholdItem[];
  loading: boolean;
}) {
  const met = thresholds.filter((t) => t.memenuhi).length;

  return (
    <section className="vec-card flex flex-col gap-3 p-4 sm:p-5">
      <div className="flex items-center justify-between font-mono text-[11px] font-bold">
        <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
          <Layers className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
          <span>THRESHOLD PER ANGKATAN</span>
        </span>
        {!loading && thresholds.length > 0 && (
          <span
            style={
              met === thresholds.length
                ? { background: "var(--done-soft)", color: "var(--done)" }
                : { background: "var(--sky-pale)", color: "var(--sky-deep)" }
            }
            className="rounded-full px-2 py-0.5 tabular-nums"
          >
            {met}/{thresholds.length} terpenuhi
          </span>
        )}
      </div>

      {loading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-12 animate-pulse rounded-[10px] bg-[var(--track-bg)]" />
          ))}
        </div>
      ) : thresholds.length === 0 ? (
        <p className="text-xs text-[var(--text-secondary)]">
          Belum ada threshold angkatan yang diatur panitia.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {thresholds.map((t) => {
            const pct = computeSafePercent(t.tercapai, t.target);
            return (
              <div
                key={t.id}
                style={{ background: "var(--subcard-bg)", borderColor: "var(--border-soft)" }}
                className="rounded-[12px] border p-3"
              >
                <div className="flex items-baseline justify-between font-mono text-xs font-bold">
                  <span className="text-[var(--text-primary)]">Angkatan {t.angkatan}</span>
                  <span
                    style={{ color: t.memenuhi ? "var(--done)" : "var(--text-primary)" }}
                    className="tabular-nums"
                  >
                    {t.tercapai}/{t.target}
                  </span>
                </div>
                <div style={{ background: "var(--track-bg)" }} className="mt-2 h-2 overflow-hidden rounded-full">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${pct}%`,
                      background: t.memenuhi
                        ? "var(--done)"
                        : "linear-gradient(90deg, #5295BB, #8FCCEC)",
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
