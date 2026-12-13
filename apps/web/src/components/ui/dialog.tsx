"use client";

import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

export function ModalDialog({
  open,
  onOpenChange,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}) {
  return (
    <BaseDialog.Root open={open} onOpenChange={onOpenChange}>
      {children}
    </BaseDialog.Root>
  );
}

export function ModalDialogContent({
  title,
  description,
  className,
  bodyClassName,
  children,
}: {
  title: string;
  description?: string;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
}) {
  return (
    <BaseDialog.Portal>
      <BaseDialog.Backdrop className="fixed inset-0 z-50 bg-[var(--modal-backdrop)] backdrop-blur-[2px] transition-opacity duration-200 data-[starting-style]:opacity-0 data-[ending-style]:opacity-0" />
      <BaseDialog.Viewport className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <BaseDialog.Popup
          className={cn(
            "vec-card flex max-h-[90vh] w-full max-w-[480px] flex-col overflow-hidden outline-none transition-all duration-200 data-[starting-style]:scale-95 data-[starting-style]:opacity-0 data-[ending-style]:scale-95 data-[ending-style]:opacity-0",
            className,
          )}
        >
          <div
            style={{ background: "var(--topbar-grad)" }}
            className="flex shrink-0 items-center justify-between gap-3 px-4 py-3 text-white sm:px-5"
          >
            <div className="min-w-0">
              <BaseDialog.Title className="truncate font-mono text-xs font-bold uppercase tracking-wider text-white">
                {title}
              </BaseDialog.Title>
              {description ? (
                <BaseDialog.Description className="mt-0.5 truncate text-[11px] text-white/80">
                  {description}
                </BaseDialog.Description>
              ) : (
                <BaseDialog.Description className="sr-only">
                  {title}
                </BaseDialog.Description>
              )}
            </div>
            <BaseDialog.Close
              aria-label="Tutup dialog"
              className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/18 text-white transition-colors hover:bg-white/30"
            >
              <X className="h-4 w-4" />
            </BaseDialog.Close>
          </div>

          <div
            style={{ background: "var(--card-bg)" }}
            className={cn("overflow-y-auto p-4 sm:p-5", bodyClassName)}
          >
            {children}
          </div>
        </BaseDialog.Popup>
      </BaseDialog.Viewport>
    </BaseDialog.Portal>
  );
}

export function ModalDialogClose({
  className,
  ...props
}: ComponentProps<typeof BaseDialog.Close>) {
  return (
    <BaseDialog.Close
      className={cn("vec-btn px-4 py-2.5 font-mono text-xs font-bold", className)}
      {...props}
    />
  );
}
