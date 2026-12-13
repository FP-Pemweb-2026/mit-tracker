import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function FolderPageFrame({
  title,
  children,
  className,
  bodyClassName,
}: {
  title: string;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <div className={cn("folder-shell w-full", className)}>
      <div className="folder-tab-row">
        <div className="folder-tab-shape">
          <span className="text-[13px] sm:text-sm font-bold uppercase tracking-[0.08em] leading-none">
            {title}
          </span>
          <span className="folder-tab-seam" aria-hidden="true" />
        </div>
        <svg
          className="folder-tab-slope"
          viewBox="0 0 34 40"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M 0 0 L 4 0 Q 11 0 16 8 L 28 32 Q 31 39 34 40 L 0 40 Z"
            style={{ fill: "var(--folder-tab-fill)" }}
          />
          <path
            d="M 0 0.5 L 4 0.5 Q 11 0.5 16 8 L 28 32 Q 31 39 34 39.5"
            fill="none"
            style={{ stroke: "var(--folder-border)" }}
            strokeWidth="1"
          />
        </svg>
      </div>

      <div className={cn("folder-body p-3.5 sm:p-5 space-y-5", bodyClassName)}>
        {children}
      </div>
    </div>
  );
}
