"use client";

import { useId } from "react";
import { useTheme } from "@/context/theme-context";
import { cn } from "@/lib/utils";

export function CelestialBackdrop({
  className,
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  const { orbitAngle } = useTheme();
  const uid = useId().replace(/:/g, "");

  const sunHaloId = `sunHalo-${uid}`;
  const sunCoreId = `sunCore-${uid}`;
  const moonHaloId = `moonHalo-${uid}`;
  const moonCoreId = `moonCore-${uid}`;
  const crescentMaskId = `crescentMask-${uid}`;

  if (compact) {
    return (
      <div
        aria-hidden="true"
        className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}
      >
        <div className="sky-layer-day" />
        <div className="sky-layer-night" />

        {/* Subtle Floating Clouds & Vector Ornaments */}
        <svg
          className="absolute inset-0 h-full w-full z-[1]"
          viewBox="0 0 880 180"
          preserveAspectRatio="xMidYMid slice"
        >
          <g className="vec-float">
            <rect x="44" y="28" width="76" height="22" rx="11" fill="var(--vector-shape)" />
            <circle cx="68" cy="28" r="13" fill="var(--vector-shape)" />
            <circle cx="92" cy="31" r="9.5" fill="var(--vector-shape)" />
          </g>
          <g className="vec-float-alt">
            <path
              d="M286 34 L288.6 40.5 L295 43 L288.6 45.5 L286 52 L283.4 45.5 L277 43 L283.4 40.5 Z"
              fill="var(--sky-logo)"
              opacity="0.52"
            />
            <circle
              cx="230"
              cy="132"
              r="7.5"
              fill="none"
              stroke="var(--sky-logo)"
              strokeWidth="2"
              opacity="0.45"
            />
            <circle cx="256" cy="148" r="3.5" fill="var(--sky-logo)" opacity="0.42" />
            <rect
              x="470"
              y="128"
              width="9"
              height="9"
              rx="2"
              transform="rotate(45 474.5 132.5)"
              fill="var(--sky-logo)"
              opacity="0.42"
            />
          </g>
        </svg>

        {/* Guaranteed-Visible Clockwise Sun Orb <-> Glowing Crescent Moon */}
        <svg
          className="absolute right-4 sm:right-40 top-0 h-full w-[220px] sm:w-[260px] z-[1]"
          viewBox="0 0 280 180"
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            <radialGradient id={sunHaloId} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.92" />
              <stop offset="48%" stopColor="#C6E4F5" stopOpacity="0.42" />
              <stop offset="100%" stopColor="#C6E4F5" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={sunCoreId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#D5EAF7" />
            </linearGradient>
            <radialGradient id={moonHaloId} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.5" />
              <stop offset="45%" stopColor="#C8E4F8" stopOpacity="0.2" />
              <stop offset="100%" stopColor="#C8E4F8" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={moonCoreId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#CBE2F3" />
            </linearGradient>
            <mask id={crescentMaskId}>
              <rect x="0" y="0" width="280" height="420" fill="white" />
              <circle cx="152" cy="289" r="19" fill="black" />
            </mask>
          </defs>

          <g
            className="celestial-wheel"
            style={{
              transformOrigin: "140px 180px",
              transform: `rotate(${orbitAngle}deg)`,
            }}
          >
            {/* Subtle Pearl Sun Orb (Day Mode) */}
            <g className="vec-float-delay">
              <circle cx="140" cy="62" r="56" fill={`url(#${sunHaloId})`} />
              <circle
                cx="140"
                cy="62"
                r="26"
                fill="none"
                stroke="rgba(115, 176, 208, 0.34)"
                strokeWidth="1.4"
              />
              <circle cx="140" cy="62" r="15" fill={`url(#${sunCoreId})`} />
            </g>

            {/* Glowing Crescent Moon + Twinkling Stars (Moonlight Mode) */}
            <g className="vec-float-delay">
              <circle cx="140" cy="298" r="64" fill={`url(#${moonHaloId})`} />
              <circle
                cx="140"
                cy="298"
                r="20"
                fill={`url(#${moonCoreId})`}
                mask={`url(#${crescentMaskId})`}
              />
              <g fill="#EEF7FF">
                <path
                  className="star-twinkle"
                  d="M196 276 L198.2 281.8 L204 284 L198.2 286.2 L196 292 L193.8 286.2 L188 284 L193.8 281.8 Z"
                  opacity="0.9"
                />
                <path
                  className="star-twinkle-2"
                  d="M88 270 L90 274.8 L94.8 276.8 L90 278.8 L88 283.6 L86 278.8 L81.2 276.8 L86 274.8 Z"
                  opacity="0.82"
                />
                <circle className="star-twinkle" cx="106" cy="328" r="2.4" opacity="0.82" />
              </g>
            </g>
          </g>
        </svg>
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}
    >
      <div className="sky-layer-day" />
      <div className="sky-layer-night" />

      <svg
        className="absolute inset-0 h-full w-full z-[1]"
        viewBox="0 0 640 460"
        preserveAspectRatio="xMaxYMin slice"
      >
        <defs>
          <radialGradient id={sunHaloId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.88" />
            <stop offset="48%" stopColor="#C6E4F5" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#C6E4F5" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={sunCoreId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#D5EAF7" />
          </linearGradient>
          <radialGradient id={moonHaloId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.46" />
            <stop offset="45%" stopColor="#C8E4F8" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#C8E4F8" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={moonCoreId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#CBE2F3" />
          </linearGradient>
          <mask id={crescentMaskId}>
            <rect x="0" y="0" width="640" height="760" fill="white" />
            <circle cx="124" cy="627" r="19" fill="black" />
          </mask>
        </defs>

        {/* Cute Floating Vector Clouds */}
        <g className="vec-float">
          <rect x="36" y="72" width="76" height="24" rx="12" fill="var(--vector-shape)" />
          <circle cx="62" cy="72" r="14" fill="var(--vector-shape)" />
          <circle cx="86" cy="75" r="10.5" fill="var(--vector-shape)" />
        </g>

        {!compact && (
          <g className="vec-float-delay">
            <rect x="526" y="236" width="66" height="20" rx="10" fill="var(--vector-shape)" />
            <circle cx="550" cy="236" r="11" fill="var(--vector-shape)" />
            <circle cx="570" cy="239" r="8.5" fill="var(--vector-shape)" />
          </g>
        )}

        {/* Cute Floating Geometric Sparkles, Rings & Charms */}
        <g className="vec-float-alt">
          <path
            d="M58 148 L61 156 L69 159 L61 162 L58 170 L55 162 L47 159 L55 156 Z"
            fill="var(--sky-logo)"
            opacity="0.62"
          />
          <circle
            cx="44"
            cy="242"
            r="8"
            fill="none"
            stroke="var(--sky-logo)"
            strokeWidth="2"
            opacity="0.48"
          />
          <circle cx="72" cy="264" r="4" fill="var(--sky-logo)" opacity="0.45" />
          <g stroke="var(--sky-logo)" strokeWidth="2.2" strokeLinecap="round" opacity="0.48">
            <line x1="168" y1="54" x2="168" y2="66" />
            <line x1="162" y1="60" x2="174" y2="60" />
          </g>
          <rect
            x="572"
            y="156"
            width="10"
            height="10"
            rx="2.5"
            transform="rotate(45 577 161)"
            fill="var(--sky-logo)"
            opacity="0.48"
          />
        </g>

        <g className="vec-float">
          <path
            d="M454 50 L456.4 56 L462.4 58.4 L456.4 60.8 L454 66.8 L451.6 60.8 L445.6 58.4 L451.6 56 Z"
            fill="var(--sky-logo)"
            opacity="0.52"
          />
          <circle cx="596" cy="196" r="3.5" fill="var(--sky-logo)" opacity="0.42" />
        </g>

        {/* Clockwise Rotating Emblem: Subtle Pearl Sun Orb <-> Glowing Crescent Moon */}
        <g className="celestial-wheel" style={{ transform: `rotate(${orbitAngle}deg)` }}>
          <g className="vec-float-delay">
            <circle cx="528" cy="84" r="68" fill={`url(#${sunHaloId})`} />
            <circle
              cx="528"
              cy="84"
              r="28"
              fill="none"
              stroke="rgba(115, 176, 208, 0.28)"
              strokeWidth="1.3"
            />
            <circle cx="528" cy="84" r="15" fill={`url(#${sunCoreId})`} />
          </g>

          <g className="vec-float-delay">
            <circle cx="112" cy="636" r="74" fill={`url(#${moonHaloId})`} />
            <circle
              cx="112"
              cy="636"
              r="20"
              fill={`url(#${moonCoreId})`}
              mask={`url(#${crescentMaskId})`}
            />
            <g fill="#EEF7FF">
              <path
                className="star-twinkle"
                d="M178 624 L180.2 629.8 L186 632 L180.2 634.2 L178 640 L175.8 634.2 L170 632 L175.8 629.8 Z"
                opacity="0.88"
              />
              <path
                className="star-twinkle-2"
                d="M546 626 L548 631 L553 633 L548 635 L546 640 L544 635 L539 633 L544 631 Z"
                opacity="0.78"
              />
              <circle className="star-twinkle" cx="76" cy="596" r="2.3" opacity="0.78" />
            </g>
          </g>
        </g>
      </svg>
    </div>
  );
}
