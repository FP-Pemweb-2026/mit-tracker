"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useTheme } from "@/context/theme-context";
import { computeSafePercent } from "@/lib/maba-dashboard-utils";
import type { MabaKomposisiItem } from "@/types/maba-dashboard";

const COLLAPSED_GROUP_LIMIT = 8;

export function CompositionTrackerCard({
  komposisi,
  loading,
}: {
  komposisi: MabaKomposisiItem[];
  loading: boolean;
}) {
  const { isDark } = useTheme();
  const [showAllGroups, setShowAllGroups] = useState(false);

  const doneColor = isDark ? "#55C9A8" : "#3B8C75";
  const skyColor = isDark ? "#8FCCEC" : "#4A8DB3";

  const metGroupCount = komposisi.filter((k) => k.memenuhi && k.target > 0).length;
  const hasOverflowGroups = komposisi.length > COLLAPSED_GROUP_LIMIT;
  const visibleGroups =
    hasOverflowGroups && !showAllGroups
      ? komposisi.slice(0, COLLAPSED_GROUP_LIMIT)
      : komposisi;

  return (
    <section
      style={{ background: "var(--card-soft-bg)" }}
      className="vec-card flex flex-col justify-between p-4 sm:p-5"
    >
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
          KOMPOSISI KELOMPOK
        </span>

        {!loading && komposisi.length > 0 && (
          <span
            style={
              metGroupCount === komposisi.length
                ? { background: "var(--done-soft)", color: doneColor }
                : { background: "var(--sky-pale)", color: skyColor }
            }
            className="rounded-full px-2.5 py-0.5 font-mono text-[10.5px] font-bold tabular-nums"
          >
            {metGroupCount}/{komposisi.length} terpenuhi
          </span>
        )}
      </div>

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              style={{
                background: "var(--subcard-bg)",
                borderColor: "var(--border-soft)",
              }}
              className="h-[92px] animate-pulse rounded-[13px] border p-3"
            />
          ))}
        </div>
      ) : komposisi.length === 0 ? (
        <div
          style={{
            background: "var(--subcard-bg)",
            borderColor: "var(--border-soft)",
          }}
          className="rounded-[13px] border p-4 text-center text-xs text-[var(--text-secondary)]"
        >
          Belum ada target komposisi kelompok yang diatur panitia.
        </div>
      ) : (
        <div className="space-y-3">
          <div
            className={
              showAllGroups
                ? "grid max-h-[340px] grid-cols-2 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-3 lg:grid-cols-4"
                : "grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4"
            }
          >
            {visibleGroups.map((item) => {
              const pct = computeSafePercent(item.tercapai, item.target);
              const done = item.memenuhi && item.target > 0;
              const barGrad = done
                ? `linear-gradient(90deg, ${doneColor} 0%, #83DEC3 100%)`
                : "linear-gradient(90deg, #5295BB 0%, #8FCCEC 100%)";

              return (
                <div
                  key={item.kelompokId}
                  style={{
                    background: "var(--subcard-bg)",
                    borderColor: "var(--border-soft)",
                  }}
                  className="rounded-[13px] border p-3"
                >
                  <div className="flex items-center justify-between gap-1 font-mono text-[11px] font-bold">
                    <span className="truncate text-[var(--text-secondary)]">
                      {item.namaKelompok}
                    </span>
                    <span
                      style={{ color: done ? doneColor : skyColor }}
                      className="shrink-0 tabular-nums"
                    >
                      {done ? "✓" : `${pct}%`}
                    </span>
                  </div>

                  <div className="mt-1.5 flex items-baseline gap-1">
                    <span
                      style={{ color: done ? doneColor : "var(--text-primary)" }}
                      className="text-2xl font-bold leading-none tabular-nums"
                    >
                      {item.tercapai}
                    </span>
                    <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                      /{item.target}
                    </span>
                  </div>

                  <div
                    style={{ background: "var(--track-bg)" }}
                    className="mt-2.5 h-2 overflow-hidden rounded-full"
                  >
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${pct}%`, background: barGrad }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {hasOverflowGroups && (
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <span className="font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
                {showAllGroups
                  ? `Menampilkan semua ${komposisi.length} kelompok`
                  : `Menampilkan ${COLLAPSED_GROUP_LIMIT} dari ${komposisi.length} kelompok`}
              </span>
              <button
                type="button"
                onClick={() => setShowAllGroups((prev) => !prev)}
                className="vec-btn inline-flex items-center gap-1.5 px-3 py-1 font-mono text-[11px] font-bold"
              >
                {showAllGroups ? (
                  <>
                    <span>Ringkas</span>
                    <ChevronUp className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
                  </>
                ) : (
                  <>
                    <span>Lihat semua ({komposisi.length})</span>
                    <ChevronDown className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
