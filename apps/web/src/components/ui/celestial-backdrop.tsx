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
        preserveAspectRatio="xMidYMid slice"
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
