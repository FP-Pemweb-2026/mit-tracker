import { apiClient, ApiError, getAccessToken, getApiBaseUrl } from "@/lib/api-client";
import type {
  ReportingMabaDetailResponse,
  ReportingMabaFilterParams,
  ReportingMabaResponse,
  ReportingMingguBrief,
} from "@/types/admin-reporting";

function buildReportingQuery(
  params: ReportingMabaFilterParams = {},
  format?: "csv" | "xlsx",
): string {
  const query = new URLSearchParams();
  if (params.mingguId !== undefined) {
    query.set("mingguId", String(params.mingguId));
  }
  if (params.memenuhiMinggu !== undefined) {
    query.set("memenuhiMinggu", String(params.memenuhiMinggu));
  }
  if (params.memenuhiThreshold !== undefined) {
    query.set("memenuhiThreshold", String(params.memenuhiThreshold));
  }
  if (params.search && params.search.trim().length > 0) {
    query.set("search", params.search.trim());
  }
  if (format) {
    query.set("format", format);
  }
  return query.toString();
}

export const adminReportingApi = {
  listMinggu() {
    return apiClient.get<ReportingMingguBrief[]>("/minggu");
  },

  listMaba(params: ReportingMabaFilterParams = {}) {
    const qs = buildReportingQuery(params);
    return apiClient.get<ReportingMabaResponse>(
      qs ? `/admin/reporting/maba?${qs}` : "/admin/reporting/maba",
    );
  },

  getMabaDetail(mabaId: number, mingguId?: number) {
    const qs =
      mingguId !== undefined ? `?mingguId=${encodeURIComponent(String(mingguId))}` : "";
    return apiClient.get<ReportingMabaDetailResponse>(
      `/admin/reporting/maba/${mabaId}${qs}`,
    );
  },

  async exportMaba(
    params: ReportingMabaFilterParams = {},
    format: "csv" | "xlsx" = "csv",
  ): Promise<void> {
    const qs = buildReportingQuery(params, format);
    const url = `${getApiBaseUrl()}/admin/export/maba?${qs}`;
    const token = getAccessToken();
    const res = await fetch(url, {
      method: "GET",
      credentials: "include",
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    if (!res.ok) {
      throw new ApiError({
        message: "Gagal mengunduh file export reporting Maba.",
        status: res.status,
      });
    }
    const blob = await res.blob();
    const objectUrl = window.URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = `reporting-maba${params.mingguId ? `-minggu-${params.mingguId}` : ""}.${format}`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.URL.revokeObjectURL(objectUrl);
  },
};
