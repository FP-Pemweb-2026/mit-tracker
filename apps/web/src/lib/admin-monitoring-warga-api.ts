import { apiClient } from "@/lib/api-client";
import type {
  KelompokFilterOption,
  MonitoringMingguInfo,
  MonitoringWargaFilterParams,
  MonitoringWargaResponse,
} from "@/types/admin-monitoring-warga";

export const adminMonitoringWargaApi = {
  getMonitoring(
    params?: MonitoringWargaFilterParams,
  ): Promise<MonitoringWargaResponse> {
    const trimmedSearch = params?.search?.trim();
    return apiClient.get<MonitoringWargaResponse>("/admin/monitoring/warga", {
      params: {
        mingguId: params?.mingguId,
        kelompokId: params?.kelompokId,
        status: params?.status,
        search: trimmedSearch ? trimmedSearch : undefined,
      },
    });
  },

  listMinggu(): Promise<MonitoringMingguInfo[]> {
    return apiClient.get<MonitoringMingguInfo[]>("/minggu");
  },

  listKelompok(): Promise<KelompokFilterOption[]> {
    return apiClient.get<KelompokFilterOption[]>("/kelompok-warga");
  },
};
