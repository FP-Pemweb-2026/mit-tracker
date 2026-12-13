"use client";

import { useId, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { CelestialBackdrop } from "@/components/ui/celestial-backdrop";
import { useTheme } from "@/context/theme-context";
import {
  formatCassetteDateRange,
  padTwo,
} from "@/lib/maba-dashboard-utils";
import type { CassetteWeekView } from "@/types/maba-dashboard";

export function CassetteProgressCard({
  weeks,
  nimNrp,
  loading,
}: {
  weeks: CassetteWeekView[];
  nimNrp?: string | null;
  loading: boolean;
}) {
  const nrpSerial = (() => {
    const cleaned = nimNrp?.replace(/\s+/g, "") ?? "";
    if (cleaned.length >= 3) return cleaned.slice(-3);
    return cleaned.padStart(3, "0");
  })();
  const { isDark } = useTheme();
  const uid = useId().replace(/:/g, "");

  const defaultIdx = (() => {
    const activeIdx = weeks.findIndex((w) => w.isActive);
    return activeIdx >= 0 ? activeIdx : Math.max(0, weeks.length - 1);
  })();

  const [selectedWeekId, setSelectedWeekId] = useState<number | null>(null);
  const [slideDir, setSlideDir] = useState<"left" | "right" | null>(null);

  const currentIdx = (() => {
    if (weeks.length === 0) return -1;
    if (selectedWeekId !== null) {
      const found = weeks.findIndex((w) => w.id === selectedWeekId);
      if (found >= 0) return found;
    }
    return defaultIdx;
  })();

  const week = currentIdx >= 0 ? weeks[currentIdx] : null;
  const hasPrev = currentIdx > 0;
  const hasNext = currentIdx >= 0 && currentIdx < weeks.length - 1;

  function goPrev() {
    if (!hasPrev) return;
    setSlideDir("left");
    setSelectedWeekId(weeks[currentIdx - 1]!.id);
  }

  function goNext() {
    if (!hasNext) return;
    setSlideDir("right");
    setSelectedWeekId(weeks[currentIdx + 1]!.id);
  }

  const gradIds = {
    shell: `casShell-${uid}`,
    highlight: `casHi-${uid}`,
    strip: `casStrip-${uid}`,
    window: `casWin-${uid}`,
    trap: `casTrap-${uid}`,
    screw: `casScrew-${uid}`,
    reel: `casReel-${uid}`,
  };

  const stops = isDark
    ? {
        shell: ["#4A5A6B", "#364452", "#27323E"],
        highlightOpacity: 0.2,
        strip: ["#5591B4", "#6DAAD0", "#89C3E3"],
        window: ["#182029", "#24303D"],
        trap: ["#2D3844", "#1E2630"],
        screw: ["#B8C8D6", "#637586"],
        reel: ["#465768", "#313E4C", "#212B35"],
      }
    : {
        shell: ["#9AD0EA", "#73B0D0", "#4E8EB3"],
        highlightOpacity: 0.48,
        strip: ["#E3EBF2", "#CEE2F0", "#B2D5EA"],
        window: ["#293846", "#3F5365"],
        trap: ["#6B7B8B", "#4B5B6B"],
        screw: ["#F3F7FA", "#B6C3CF"],
        reel: ["#677B8E", "#4B5F72", "#364758"],
      };

  const doneColor = isDark ? "#55C9A8" : "#3B8C75";
  const skyFlat = isDark ? "#8FCCEC" : "#4A8DB3";
  const pendingColor = isDark ? "#ECC064" : "#DDA94B";

  if (loading) {
    return (
      <section className="vec-card relative flex flex-col justify-between gap-4 overflow-hidden p-4 sm:p-5 min-h-[420px]">
        <CelestialBackdrop />
        <div className="relative z-10 flex items-center justify-between">
          <div className="h-7 w-40 animate-pulse rounded-full bg-[var(--track-bg)]" />
          <div className="h-7 w-28 animate-pulse rounded-full bg-[var(--track-bg)]" />
        </div>
        <div className="relative z-10 mx-auto w-full max-w-[440px] aspect-[640/366] animate-pulse rounded-[22px] bg-[var(--track-bg)]/70" />
        <div className="relative z-10 h-24 w-full animate-pulse rounded-[14px] bg-[var(--track-bg)]/70" />
      </section>
    );
  }

  if (!week) {
    return (
      <section className="vec-card relative flex flex-col justify-between gap-4 overflow-hidden p-5 sm:p-6 min-h-[340px]">
        <CelestialBackdrop />
        <div className="relative z-10 flex items-center justify-between">
          <span className="vec-badge font-mono text-[11px] font-bold uppercase tracking-wider">
            <span>PROGRES MINGGUAN</span>
          </span>
        </div>
        <div className="relative z-10 my-auto space-y-2 py-6">
          <h2 className="text-xl font-bold text-[var(--text-primary)]">
            Belum ada periode minggu aktif
          </h2>
          <p className="max-w-md text-sm text-[var(--text-secondary)]">
            Progres mingguan dan meteran target akan otomatis muncul setelah panitia mengaktifkan periode minggu MIT.
          </p>
        </div>
      </section>
    );
  }

  const targetWeek = Math.max(1, week.target);
  const verifiedWeek = Math.max(0, week.tercapai);
  const pendingWeek = Math.max(0, week.pending);
  const isExceeded = verifiedWeek > targetWeek;
  const isMet = verifiedWeek >= targetWeek;
  const remaining = Math.max(0, targetWeek - verifiedWeek);

  const progressRatio = Math.min(1, verifiedWeek / targetWeek);
  const reelLeftR = Math.round(22 + 12 * (1 - progressRatio));
  const reelRightR = Math.min(39, Math.round(22 + 17 * progressRatio));

  const maxScale = Math.max(
    targetWeek,
    verifiedWeek + (verifiedWeek >= targetWeek ? 2 : 0),
    verifiedWeek + pendingWeek > targetWeek ? verifiedWeek + pendingWeek : targetWeek,
  );
  const pendingPos = Math.min(maxScale, verifiedWeek + pendingWeek);
  const vPct = (verifiedWeek / maxScale) * 100;
  const pPct = (pendingPos / maxScale) * 100;
  const tPct = (targetWeek / maxScale) * 100;

  const activeBarGrad = isExceeded
    ? `linear-gradient(90deg, ${doneColor} 0%, #83DEC3 100%)`
    : "linear-gradient(90deg, #5295BB 0%, #8FCCEC 100%)";
  const activeFlat = isExceeded ? doneColor : skyFlat;
  const subStepCount = maxScale > 10 ? 1 : 3;

  const prevLabel = hasPrev
    ? `WK${padTwo(weeks[currentIdx - 1]!.nomorMinggu)}`
    : `WK${padTwo(Math.max(0, week.nomorMinggu - 1))}`;
  const nextLabel = hasNext
    ? `WK${padTwo(weeks[currentIdx + 1]!.nomorMinggu)}`
    : `WK${padTwo(week.nomorMinggu + 1)}`;

  const statusChipLabel = isExceeded
    ? `${padTwo(verifiedWeek)}/${padTwo(targetWeek)} (+${verifiedWeek - targetWeek}) ✓`
    : isMet
      ? `${padTwo(verifiedWeek)} / ${padTwo(targetWeek)} ✓`
      : `${padTwo(verifiedWeek)} / ${padTwo(targetWeek)} WARGA`;

  const sideStatusLabel = week.isActive
    ? "SIDE A · AKTIF"
    : isMet
      ? "SIDE A · SELESAI"
      : "SIDE A · ARSIP";

  const dateRangeText = formatCassetteDateRange(
    week.tanggalMulai,
    week.tanggalSelesai,
  );

  const slideClass =
    slideDir === "right"
      ? "slide-from-right"
      : slideDir === "left"
        ? "slide-from-left"
        : "";

  return (
    <section className="vec-card relative flex flex-col justify-between gap-4 overflow-hidden p-4 sm:p-5">
      <CelestialBackdrop />

      {/* Top Label Row */}
      <div className="relative z-10 flex flex-nowrap items-center justify-between gap-2">
        <span className="vec-badge shrink-0 whitespace-nowrap font-mono text-[11px] sm:text-xs font-bold uppercase tracking-wider">
          <svg
            width="13"
            height="13"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
          >
            <rect x="1.5" y="5" width="2.4" height="6" rx="1.2" fill="var(--sky-deep)" />
            <rect x="6.8" y="2" width="2.4" height="12" rx="1.2" fill="var(--sky-logo)" />
            <rect x="12.1" y="4" width="2.4" height="8" rx="1.2" fill="var(--sky-deep)" />
          </svg>
          <span>PROGRES MINGGU {week.nomorMinggu}</span>
        </span>

        <span
          className={
            isMet
              ? "shrink-0 whitespace-nowrap rounded-full bg-gradient-to-r from-[#3B8C75] to-[#56B398] px-3 py-1 font-mono text-[11px] sm:text-xs font-bold text-white shadow-xs tabular-nums"
              : "shrink-0 whitespace-nowrap rounded-full bg-gradient-to-r from-[#455B6E] to-[#5E829E] px-3 py-1 font-mono text-[11px] sm:text-xs font-bold text-white shadow-xs tabular-nums"
          }
        >
          {statusChipLabel}
        </span>
      </div>

      {/* Cassette Carousel Row */}
      <div className="relative z-10 flex w-full items-center justify-between gap-2 sm:gap-3">
        <button
          type="button"
          disabled={!hasPrev}
          onClick={goPrev}
          aria-label="Minggu sebelumnya"
          className="vec-btn flex shrink-0 flex-col items-center justify-center gap-1 px-2.5 sm:px-3 py-3 font-mono text-[11px] font-bold disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
          <span className="leading-none tabular-nums">{prevLabel}</span>
        </button>

        <div className="flex min-w-0 flex-1 justify-center overflow-hidden py-1.5">
          <div
            key={`${week.id}-${slideDir ?? "init"}`}
            className={`w-full max-w-[450px] ${slideClass}`}
          >
            <svg
              viewBox="0 0 640 366"
              className="block h-auto w-full"
              style={{
                filter: "var(--cas-shadow)",
                transition: "filter 350ms ease",
              }}
              role="img"
              aria-label={`Kaset progres Minggu ${week.nomorMinggu}: ${verifiedWeek} dari ${targetWeek} warga`}
            >
              <defs>
                <linearGradient id={gradIds.shell} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor={stops.shell[0]} />
                  <stop offset="50%" stopColor={stops.shell[1]} />
                  <stop offset="100%" stopColor={stops.shell[2]} />
                </linearGradient>
                <linearGradient id={gradIds.highlight} x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#FFFFFF" stopOpacity={stops.highlightOpacity} />
                  <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                </linearGradient>
                <linearGradient id={gradIds.strip} x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor={stops.strip[0]} />
                  <stop offset="55%" stopColor={stops.strip[1]} />
                  <stop offset="100%" stopColor={stops.strip[2]} />
                </linearGradient>
                <linearGradient id={gradIds.window} x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor={stops.window[0]} />
                  <stop offset="100%" stopColor={stops.window[1]} />
                </linearGradient>
                <linearGradient id={gradIds.trap} x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor={stops.trap[0]} />
                  <stop offset="100%" stopColor={stops.trap[1]} />
                </linearGradient>
                <linearGradient id={gradIds.screw} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor={stops.screw[0]} />
                  <stop offset="100%" stopColor={stops.screw[1]} />
                </linearGradient>
                <radialGradient id={gradIds.reel} cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor={stops.reel[0]} />
                  <stop offset="70%" stopColor={stops.reel[1]} />
                  <stop offset="100%" stopColor={stops.reel[2]} />
                </radialGradient>
              </defs>

              {/* Outer Shell + Soft Gloss */}
              <rect
                x="10"
                y="10"
                width="620"
                height="346"
                rx="24"
                fill={`url(#${gradIds.shell})`}
                style={{ stroke: "var(--cas-shell-stroke)" }}
                strokeWidth="1.6"
              />
              <rect
                x="12"
                y="12"
                width="616"
                height="114"
                rx="22"
                fill={`url(#${gradIds.highlight})`}
              />

              {/* 4 Corner Screws */}
              <g
                style={{ stroke: "var(--cas-screw-stroke)" }}
                strokeWidth="1.8"
                fill={`url(#${gradIds.screw})`}
              >
                <circle cx="38" cy="38" r="8" />
                <line x1="34" y1="34" x2="42" y2="42" />
                <circle cx="602" cy="38" r="8" />
                <line x1="598" y1="42" x2="606" y2="34" />
                <circle cx="38" cy="328" r="8" />
                <line x1="34" y1="332" x2="42" y2="324" />
                <circle cx="602" cy="328" r="8" />
                <line x1="598" y1="324" x2="606" y2="332" />
              </g>

              {/* Sticker Label + Accent Top Strip */}
              <rect
                x="52"
                y="38"
                width="536"
                height="202"
                rx="13"
                style={{
                  fill: "var(--cas-label-bg)",
                  stroke: "var(--cas-label-stroke)",
                }}
                strokeWidth="1.5"
              />
              <path
                d="M52 51 Q52 38 65 38 H575 Q588 38 588 51 V74 H52 Z"
                fill={`url(#${gradIds.strip})`}
              />
              <line
                x1="52"
                y1="74"
                x2="588"
                y2="74"
                style={{ stroke: "var(--cas-strip-line)" }}
                strokeWidth="1.2"
              />

              <text
                x="70"
                y="61"
                style={{ fill: "var(--cas-strip-text)" }}
                fontSize="13.5"
                fontWeight="700"
                className="font-mono"
              >
                {sideStatusLabel}
              </text>
              <text
                x="570"
                y="61"
                textAnchor="end"
                style={{ fill: "var(--cas-strip-text)" }}
                fontSize="13.5"
                fontWeight="700"
                className="font-mono"
              >
                {dateRangeText}
              </text>

              {/* Young Serif STRICTLY on WEEK 0X, X/8, and 0XX */}
              <text
                x="70"
                y="128"
                style={{ fill: "var(--cas-ink)" }}
                fontSize="48"
                fontWeight="400"
                className="font-serif"
              >
                WEEK {padTwo(week.nomorMinggu)}
              </text>

              <circle
                cx="76"
                cy="170"
                r="5.5"
                fill={week.isActive ? "#D85B52" : "#3B8C75"}
              />
              <text
                x="89"
                y="175"
                style={{ fill: "var(--cas-ink-mid)" }}
                fontSize="13"
                fontWeight="700"
                className="font-mono"
              >
                {week.isActive ? "REC" : "OK"}
              </text>
              <text
                x="70"
                y="197"
                style={{ fill: "var(--cas-ink-muted)" }}
                fontSize="12"
                fontWeight="700"
                className="font-mono"
              >
                TTD
              </text>
              <text
                x="70"
                y="224"
                style={{ fill: "var(--cas-ink)" }}
                fontSize="25"
                fontWeight="400"
                className="font-serif"
              >
                {verifiedWeek}/{targetWeek}
              </text>

              <text
                x="570"
                y="198"
                textAnchor="end"
                style={{ fill: "var(--cas-ink)" }}
                fontSize="28"
                fontWeight="400"
                className="font-serif"
              >
                {nrpSerial}
              </text>
              <text
                x="570"
                y="220"
                textAnchor="end"
                style={{ fill: "var(--cas-ink-muted)" }}
                fontSize="12"
                fontWeight="700"
                className="font-mono"
              >
                MIT &apos;26
              </text>

              {/* Center Tape Window & Dynamic Reels */}
              <rect
                x="150"
                y="148"
                width="340"
                height="80"
                rx="15"
                fill={`url(#${gradIds.window})`}
              />
              <line
                x1="226"
                y1="219"
                x2="414"
                y2="219"
                style={{ stroke: "var(--cas-tape-line)" }}
                strokeWidth="3.5"
                opacity="0.65"
              />

              <circle cx="226" cy="188" r={reelLeftR} fill={`url(#${gradIds.reel})`} />
              <circle cx="226" cy="188" r="15.5" style={{ fill: "var(--cas-hub-fill)" }} />
              <circle cx="226" cy="188" r="6" style={{ fill: "var(--cas-hub-core)" }} />

              <circle cx="414" cy="188" r={reelRightR} fill={`url(#${gradIds.reel})`} />
              <circle cx="414" cy="188" r="15.5" style={{ fill: "var(--cas-hub-fill)" }} />
              <circle cx="414" cy="188" r="6" style={{ fill: "var(--cas-hub-core)" }} />

              {/* Bottom Trapezoid Mechanical Base */}
              <path
                d="M126 356 L154 270 Q158 264 166 264 H474 Q482 264 486 270 L514 356 Z"
                fill={`url(#${gradIds.trap})`}
              />
              <circle cx="212" cy="318" r="12" style={{ fill: "var(--cas-hole-fill)" }} />
              <circle cx="428" cy="318" r="12" style={{ fill: "var(--cas-hole-fill)" }} />
              <rect
                x="292"
                y="308"
                width="56"
                height="16"
                rx="8"
                style={{ fill: "var(--cas-bar-fill)" }}
                opacity="0.58"
              />
              <rect
                x="256"
                y="324"
                width="12"
                height="12"
                rx="3"
                style={{ fill: "var(--cas-slot-fill)" }}
              />
              <rect
                x="372"
                y="324"
                width="12"
                height="12"
                rx="3"
                style={{ fill: "var(--cas-slot-fill)" }}
              />
            </svg>
          </div>
        </div>

        <button
          type="button"
          disabled={!hasNext}
          onClick={goNext}
          aria-label="Minggu berikutnya"
          className="vec-btn flex shrink-0 flex-col items-center justify-center gap-1 px-2.5 sm:px-3 py-3 font-mono text-[11px] font-bold disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronRight className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
          <span className="leading-none tabular-nums">{nextLabel}</span>
        </button>
      </div>

      {/* Fluid Shrinkable Tick-Mark Ruler (supports > 8 overflow cleanly) */}
      <div
        style={{
          background: "var(--ruler-box-bg)",
          borderColor: "var(--border-soft)",
          boxShadow: "var(--shadow-ruler)",
        }}
        className="relative z-10 rounded-[14px] border px-3.5 sm:px-4 pt-3 pb-3 backdrop-blur-md"
      >
        <div
          style={{ borderColor: "var(--divider)" }}
          className="mb-2 flex flex-wrap items-center gap-x-3.5 sm:gap-x-4 gap-y-1.5 border-b pb-2.5 text-[11px] sm:text-xs font-semibold"
        >
          <span className="inline-flex items-center gap-1.5 text-[var(--text-primary)]">
            <span
              style={{
                background: isExceeded
                  ? `linear-gradient(135deg, ${doneColor}, #83DEC3)`
                  : "linear-gradient(135deg, #86C8EA, #4A8DB3)",
              }}
              className="inline-block h-2.5 w-2.5 sm:h-3 sm:w-3 rounded-full"
            />
            <span>
              <b className="font-mono tabular-nums">{verifiedWeek}</b> Terverifikasi
            </span>
          </span>

          <span className="inline-flex items-center gap-1.5 text-[var(--text-primary)]">
            <span
              style={{ background: "var(--pending)" }}
              className="inline-block h-2.5 w-2.5 sm:h-3 sm:w-3 rounded-full"
            />
            <span>
              <b className="font-mono tabular-nums">{pendingWeek}</b> Menunggu TTD
            </span>
          </span>

          {isExceeded ? (
            <span
              style={{ color: doneColor }}
              className="inline-flex items-center gap-1.5 font-bold"
            >
              <span
                style={{ background: doneColor }}
                className="inline-block h-2.5 w-2.5 sm:h-3 sm:w-3 rounded-full"
              />
              <span className="font-mono tabular-nums">
                +{verifiedWeek - targetWeek} Ekstra
              </span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
              <span
                style={{
                  background: "var(--track-bg)",
                  borderColor: "var(--text-muted)",
                }}
                className="inline-block h-2.5 w-2.5 sm:h-3 sm:w-3 rounded-full border"
              />
              <span>
                <b className="font-mono text-[var(--text-primary)] tabular-nums">
                  {remaining}
                </b>{" "}
                Sisa min.
              </span>
            </span>
          )}
        </div>

        <div className="relative w-full select-none pt-4 pb-5">
          <div className="relative mx-2.5 sm:mx-3.5 h-[54px]">
            {/* Base Rail */}
            <div
              style={{ background: "var(--track-bg)" }}
              className="absolute inset-x-0 top-[24px] h-[3px] rounded-full"
            />

            {/* Extra Zone Beyond Target */}
            {maxScale > targetWeek && (
              <div
                style={{
                  left: `${tPct}%`,
                  width: `${100 - tPct}%`,
                  background: "var(--done-soft)",
                }}
                className="absolute top-[22px] h-[7px] rounded-r-full"
              />
            )}

            {/* Verified Progress Fill */}
            <div
              style={{
                left: 0,
                width: `${vPct}%`,
                background: activeBarGrad,
              }}
              className="absolute top-[22px] h-[7px] rounded-full transition-all duration-300"
            />

            {/* Major & Sub Ticks */}
            {Array.from({ length: maxScale + 1 }, (_, i) => {
              const leftPct = (i / maxScale) * 100;
              const isTarget = i === targetWeek;
              const isBonus = i > targetWeek;
              const tickColor = isBonus
                ? doneColor
                : i <= verifiedWeek
                  ? isDark
                    ? "#DDEAF5"
                    : "#3B5063"
                  : isDark
                    ? "#536273"
                    : "#B0BECB";
              const numColor = isBonus
                ? doneColor
                : isTarget
                  ? skyFlat
                  : "var(--text-secondary)";
              const minLabelAlign =
                isTarget && i === maxScale
                  ? "right-0"
                  : "left-1/2 -translate-x-1/2";

              return (
                <div key={i}>
                  <div
                    style={{
                      left: `${leftPct}%`,
                      transform: "translateX(-50%)",
                    }}
                    className="absolute top-4 flex flex-col items-center"
                  >
                    {isTarget && (
                      <span
                        className={`absolute -top-4 ${minLabelAlign} whitespace-nowrap rounded-full bg-gradient-to-r from-[#4B667D] to-[#6CA8CA] px-1.5 font-mono text-[9px] font-bold text-white`}
                      >
                        MIN {targetWeek}
                      </span>
                    )}
                    <div
                      style={{
                        width: isTarget ? 2.5 : 1.8,
                        height: isTarget ? 22 : 15,
                        background: tickColor,
                        borderRadius: 2,
                      }}
                    />
                    <span
                      style={{ color: numColor }}
                      className="mt-1 font-mono text-[10px] sm:text-[11px] font-bold tabular-nums"
                    >
                      {i}
                    </span>
                  </div>

                  {i < maxScale &&
                    Array.from({ length: subStepCount }, (_, sIdx) => {
                      const frac = (sIdx + 1) / (subStepCount + 1);
                      return (
                        <div
                          key={`${i}-sub-${sIdx}`}
                          style={{
                            left: `${((i + frac) / maxScale) * 100}%`,
                            transform: "translateX(-50%)",
                            background: isDark
                              ? "rgba(214,235,252,0.22)"
                              : "rgba(149,166,182,0.45)",
                          }}
                          className="absolute top-[20px] h-[7px] w-[1px]"
                        />
                      );
                    })}
                </div>
              );
            })}

            {/* Verified Triangle Marker */}
            <div
              style={{
                left: `${vPct}%`,
                transform: "translateX(-50%)",
              }}
              className="absolute top-[48px] transition-all duration-300"
              title={`${verifiedWeek} terverifikasi`}
            >
              <svg width="13" height="10" viewBox="0 0 14 11" aria-hidden="true">
                <polygon points="7,0 14,11 0,11" fill={activeFlat} />
              </svg>
            </div>

            {/* Pending TTD Triangle Marker */}
            {pendingPos > verifiedWeek && (
              <div
                style={{
                  left: `${pPct}%`,
                  transform: "translateX(-50%)",
                }}
                className="absolute top-[48px] transition-all duration-300"
                title={`+${pendingWeek} jadwal disetujui menunggu TTD`}
              >
                <svg width="11" height="9" viewBox="0 0 12 10" aria-hidden="true">
                  <polygon points="6,1 11,9 1,9" fill={pendingColor} />
                </svg>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
