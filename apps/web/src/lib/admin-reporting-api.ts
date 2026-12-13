import { apiClient } from "@/lib/api-client";
import type {
  ReportingMabaDetailResponse,
  ReportingMabaFilterParams,
  ReportingMabaResponse,
  ReportingMingguBrief,
} from "@/types/admin-reporting";

export const adminReportingApi = {
  listMinggu() {
    return apiClient.get<ReportingMingguBrief[]>("/minggu");
  },

  listMaba(params: ReportingMabaFilterParams = {}) {
    const query = new URLSearchParams();
    if (params.mingguId !== undefined) {
      query.set("mingguId", String(params.mingguId));
    }
    if (params.memenuhiMinggu !== undefined) {
      query.set("memenuhiMinggu", String(params.memenuhiMinggu));
    }
    if (params.memenuhiKomposisi !== undefined) {
      query.set("memenuhiKomposisi", String(params.memenuhiKomposisi));
    }
    if (params.search && params.search.trim().length > 0) {
      query.set("search", params.search.trim());
    }
    const qs = query.toString();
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
};
