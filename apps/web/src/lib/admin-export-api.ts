import { ApiError, getAccessToken, getApiBaseUrl } from "@/lib/api-client";
import type { WargaStatusMinggu } from "@/types/admin-monitoring-warga";
import type { ReportingMabaFilterParams } from "@/types/admin-reporting";

export type ExportFormat = "csv" | "xlsx";

export interface ExportWargaFilterParams {
  mingguId?: number;
  kelompokId?: number;
  angkatan?: number;
  status?: WargaStatusMinggu;
  search?: string;
}

function extractFilenameFromHeader(
  headerValue: string | null,
  fallbackName: string,
): string {
  if (!headerValue) return fallbackName;

  const utf8Match = /filename\*=UTF-8''([^;\n]+)/i.exec(headerValue);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].trim());
    } catch {
      return utf8Match[1].trim();
    }
  }

  const asciiMatch = /filename="?([^";\n]+)"?/i.exec(headerValue);
  if (asciiMatch?.[1]) {
    return asciiMatch[1].trim();
  }

  return fallbackName;
}

function triggerBrowserDownload(blob: Blob, filename: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = filename;
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => {
    URL.revokeObjectURL(objectUrl);
  }, 1000);
}

async function downloadAuthenticatedExport(
  pathWithQuery: string,
  fallbackFilename: string,
): Promise<string> {
  const url = `${getApiBaseUrl()}${pathWithQuery}`;
  const headers = new Headers();
  const token = getAccessToken();
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method: "GET",
      credentials: "include",
      headers,
    });
  } catch {
    throw new ApiError({
      message: "Tidak dapat terhubung ke server untuk mengunduh laporan.",
      status: 0,
      isNetworkError: true,
    });
  }

  if (!response.ok) {
    let message = `Gagal mengekspor laporan (HTTP ${response.status}).`;
    try {
      const contentType = response.headers.get("content-type") ?? "";
      if (contentType.includes("application/json")) {
        const body = (await response.json()) as { message?: string };
        if (body?.message) {
          message = body.message;
        }
      }
    } catch {
      // Fallback to default HTTP error message
    }

    throw new ApiError({
      message,
      status: response.status,
    });
  }

  const blob = await response.blob();
  const filename = extractFilenameFromHeader(
    response.headers.get("content-disposition"),
    fallbackFilename,
  );
  triggerBrowserDownload(blob, filename);
  return filename;
}

export const adminExportApi = {
  exportMaba(
    format: ExportFormat,
    filters: ReportingMabaFilterParams = {},
    mingguNomor?: number,
  ) {
    const query = new URLSearchParams();
    query.set("format", format);

    if (filters.mingguId !== undefined) {
      query.set("mingguId", String(filters.mingguId));
    }
    if (filters.memenuhiMinggu !== undefined) {
      query.set("memenuhiMinggu", String(filters.memenuhiMinggu));
    }
    if (filters.memenuhiThreshold !== undefined) {
      query.set("memenuhiThreshold", String(filters.memenuhiThreshold));
    }
    if (filters.search && filters.search.trim().length > 0) {
      query.set("search", filters.search.trim());
    }

    const suffix = mingguNomor !== undefined ? `-minggu-${mingguNomor}` : "";
    const fallbackName = `reporting-maba${suffix}.${format}`;
    return downloadAuthenticatedExport(
      `/admin/export/maba?${query.toString()}`,
      fallbackName,
    );
  },

  exportWarga(
    format: ExportFormat,
    filters: ExportWargaFilterParams = {},
    mingguNomor?: number,
  ) {
    const query = new URLSearchParams();
    query.set("format", format);

    if (filters.mingguId !== undefined) {
      query.set("mingguId", String(filters.mingguId));
    }
    if (filters.kelompokId !== undefined) {
      query.set("kelompokId", String(filters.kelompokId));
    }
    if (filters.angkatan !== undefined) {
      query.set("angkatan", String(filters.angkatan));
    }
    if (filters.status) {
      query.set("status", filters.status);
    }
    if (filters.search && filters.search.trim().length > 0) {
      query.set("search", filters.search.trim());
    }

    const suffix = mingguNomor !== undefined ? `-minggu-${mingguNomor}` : "";
    const fallbackName = `monitoring-warga${suffix}.${format}`;
    return downloadAuthenticatedExport(
      `/admin/export/warga?${query.toString()}`,
      fallbackName,
    );
  },
};
