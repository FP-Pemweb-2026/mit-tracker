import type { InputHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
}

export function Input({ className, hasError = false, ...props }: InputProps) {
  return (
    <input
      aria-invalid={hasError || undefined}
      className={cn(
        "h-10 w-full rounded-[10px] border bg-[var(--subcard-bg)] px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[var(--sky-logo)] disabled:cursor-not-allowed disabled:opacity-55",
        hasError
          ? "border-[var(--alert)] focus-visible:ring-[var(--alert)]/40"
          : "border-[var(--border-strong)] focus-visible:border-[var(--sky-logo)]",
        className,
      )}
      {...props}
    />
  );
}
