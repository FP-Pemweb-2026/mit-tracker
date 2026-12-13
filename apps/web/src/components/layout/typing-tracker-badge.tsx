"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

const WORD = "TRACKER";

export function TypingTrackerBadge({ className }: { className?: string }) {
  const [text, setText] = useState(WORD);

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    let idx = WORD.length;
    let deleting = true;
    let timerId: number | undefined;

    function tick() {
      if (!deleting) {
        idx += 1;
        setText(WORD.slice(0, idx));
        if (idx >= WORD.length) {
          deleting = true;
          timerId = window.setTimeout(tick, 1800);
        } else {
          timerId = window.setTimeout(tick, 130);
        }
      } else {
        idx -= 1;
        setText(WORD.slice(0, idx));
        if (idx <= 0) {
          deleting = false;
          timerId = window.setTimeout(tick, 420);
        } else {
          timerId = window.setTimeout(tick, 85);
        }
      }
    }

    timerId = window.setTimeout(tick, 1500);
    return () => {
      if (timerId !== undefined) {
        window.clearTimeout(timerId);
      }
    };
  }, []);

  return (
    <span
      aria-label="TRACKER"
      className={cn(
        "inline-flex items-center min-w-[80px] h-[24px] px-2.5 rounded-full bg-white/14 border border-white/28 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-white leading-none",
        className,
      )}
    >
      <span>{text}</span>
      <span className="typing-caret" aria-hidden="true" />
    </span>
  );
}
