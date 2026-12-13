"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";

export interface MitLogoProps {
  size?: number;
  variant?: "badge" | "glass";
  className?: string;
}

export function MitLogo({
  size = 32,
  variant = "badge",
  className,
}: MitLogoProps) {
  const uid = useId();
  const bgId = `mit-bg-${uid}`;
  const glowId = `mit-glow-${uid}`;
  const arcId = `mit-arc-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn("shrink-0 select-none", className)}
    >
      <defs>
        <linearGradient id={bgId} x1="4" y1="4" x2="60" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#293E51" />
          <stop offset="52%" stopColor="#4A8DB3" />
          <stop offset="100%" stopColor="#73B0D0" />
        </linearGradient>
        <radialGradient id={glowId} cx="78%" cy="18%" r="58%">
          <stop offset="0%" stopColor="#EBF5FA" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#EBF5FA" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={arcId} x1="12" y1="22" x2="40" y2="11" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#EBF5FA" stopOpacity="0.22" />
          <stop offset="55%" stopColor="#EBF5FA" stopOpacity="0.52" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.85" />
        </linearGradient>
      </defs>

      {variant === "badge" ? (
        <>
          <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${bgId})`} />
          <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${glowId})`} />
          <rect
            x="2.75"
            y="2.75"
            width="58.5"
            height="58.5"
            rx="15.25"
            stroke="#FFFFFF"
            strokeOpacity="0.26"
            strokeWidth="1.5"
          />
        </>
      ) : (
        <>
          <rect x="2" y="2" width="60" height="60" rx="16" fill="#FFFFFF" fillOpacity="0.16" />
          <rect
            x="2.75"
            y="2.75"
            width="58.5"
            height="58.5"
            rx="15.25"
            stroke="#FFFFFF"
            strokeOpacity="0.34"
            strokeWidth="1.5"
          />
        </>
      )}

      {/* Orbital tracker arc */}
      <path
        d="M 12 22.5 A 22.5 22.5 0 0 1 39.5 11.5"
        stroke={`url(#${arcId})`}
        strokeWidth="2.6"
        strokeLinecap="round"
      />

      {/* Geometric M monogram */}
      <path
        d="M 16 47 V 25 L 30.5 37.5 L 45 25 V 47"
        stroke="#FFFFFF"
        strokeWidth="5.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Tracker progress node */}
      <circle cx="30.5" cy="47.5" r="2.8" fill="#C7E4F3" />

      {/* Celestial 4-point sparkle */}
      <path
        d="M 49.5 9.5 C 49.5 14 51 15.5 55.5 15.5 C 51 15.5 49.5 17 49.5 21.5 C 49.5 17 48 15.5 43.5 15.5 C 48 15.5 49.5 14 49.5 9.5 Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}
