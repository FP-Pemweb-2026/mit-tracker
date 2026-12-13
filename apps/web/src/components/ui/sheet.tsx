"use client";

import { Dialog } from "@base-ui/react/dialog";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Sheet({
  open,
  onOpenChange,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      {children}
    </Dialog.Root>
  );
}

export function SheetContent({
  side = "left",
  className,
  children,
  ...props
}: ComponentProps<typeof Dialog.Popup> & {
  side?: "left" | "right";
}) {
  return (
    <Dialog.Portal>
      <Dialog.Backdrop
        className="fixed inset-0 z-50 bg-[var(--modal-backdrop)] backdrop-blur-[2px] transition-opacity duration-200 data-[starting-style]:opacity-0 data-[ending-style]:opacity-0"
      />
      <Dialog.Popup
        className={cn(
          "fixed top-0 bottom-0 z-50 flex w-[272px] max-w-[85vw] flex-col border-[var(--border-soft)] bg-[var(--folder-surface)] text-[var(--text-primary)] shadow-2xl outline-none transition-transform duration-200 ease-out",
          side === "left"
            ? "left-0 border-r data-[starting-style]:-translate-x-full data-[ending-style]:-translate-x-full"
            : "right-0 border-l data-[starting-style]:translate-x-full data-[ending-style]:translate-x-full",
          className,
        )}
        {...props}
      >
        {children}
      </Dialog.Popup>
    </Dialog.Portal>
  );
}

export function SheetTitle({
  className,
  ...props
}: ComponentProps<typeof Dialog.Title>) {
  return (
    <Dialog.Title
      className={cn("font-mono text-xs font-bold uppercase tracking-wider", className)}
      {...props}
    />
  );
}

export function SheetDescription({
  className,
  ...props
}: ComponentProps<typeof Dialog.Description>) {
  return (
    <Dialog.Description
      className={cn("text-xs text-[var(--text-secondary)]", className)}
      {...props}
    />
  );
}

export function SheetClose({
  className,
  ...props
}: ComponentProps<typeof Dialog.Close>) {
  return (
    <Dialog.Close
      className={cn(
        "inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-soft)] bg-[var(--btn-bg)] text-[var(--text-secondary)] hover:bg-[var(--btn-hover)] hover:text-[var(--text-primary)] cursor-pointer transition-colors",
        className,
      )}
      {...props}
    />
  );
}
