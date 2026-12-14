"use client";

import { useState } from "react";
import { Download, FileSpreadsheet, Loader2 } from "lucide-react";
import { useToast } from "@/context/toast-context";
import {
  adminExportApi,
  type ExportFormat,
  type ExportWargaFilterParams,
} from "@/lib/admin-export-api";
import { isApiError } from "@/lib/api-client";
import type { ReportingMabaFilterParams } from "@/types/admin-reporting";

type AdminExportButtonsProps =
  | {
      target: "maba";
      filters: ReportingMabaFilterParams;
      mingguNomor?: number;
      disabled?: boolean;
    }
  | {
      target: "warga";
      filters: ExportWargaFilterParams;
      mingguNomor?: number;
      disabled?: boolean;
    };

export function AdminExportButtons(props: AdminExportButtonsProps) {
  const { showToast } = useToast();
  const [downloading, setDownloading] = useState<ExportFormat | null>(null);

  const isBusy = downloading !== null;
  const isDisabled = Boolean(props.disabled) || isBusy;

  async function handleExport(format: ExportFormat) {
    if (isDisabled) return;

    setDownloading(format);
    try {
      const filename =
        props.target === "maba"
          ? await adminExportApi.exportMaba(format, props.filters, props.mingguNomor)
          : await adminExportApi.exportWarga(format, props.filters, props.mingguNomor);

      showToast(`Berhasil mengunduh ${filename}`, "success");
    } catch (err) {
      const message = isApiError(err)
        ? err.message
        : "Gagal mengekspor laporan. Coba lagi.";
      showToast(message, "error");
    } finally {
      setDownloading(null);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={isDisabled}
        onClick={() => void handleExport("csv")}
        className="vec-btn inline-flex items-center gap-1.5 px-3 py-2 font-mono text-xs font-bold disabled:cursor-not-allowed disabled:opacity-55"
      >
        {downloading === "csv" ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--sky-deep)]" />
        ) : (
          <Download className="h-3.5 w-3.5 text-[var(--sky-deep)]" />
        )}
        <span>{downloading === "csv" ? "Mengunduh..." : "Export CSV"}</span>
      </button>

      <button
        type="button"
        disabled={isDisabled}
        onClick={() => void handleExport("xlsx")}
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-[11px] bg-gradient-to-r from-[#4B6982] to-[#73B0D0] px-3.5 py-2 font-mono text-xs font-bold text-white shadow-[0_8px_18px_-6px_rgba(74,141,179,0.45)] transition-all hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-55"
      >
        {downloading === "xlsx" ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <FileSpreadsheet className="h-3.5 w-3.5" />
        )}
        <span>{downloading === "xlsx" ? "Mengunduh..." : "Export Excel"}</span>
      </button>
    </div>
  );
}
