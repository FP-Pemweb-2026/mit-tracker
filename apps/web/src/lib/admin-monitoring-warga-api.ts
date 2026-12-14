import { apiClient } from "@/lib/api-client";
import type {
  KelompokFilterOption,
  MonitoringMingguInfo,
  MonitoringWargaFilters,
  MonitoringWargaResponse,
} from "@/types/admin-monitoring-warga";

export const adminMonitoringWargaApi = {
  listMinggu(): Promise<MonitoringMingguInfo[]> {
    return apiClient.get<MonitoringMingguInfo[]>("/minggu");
  },

  listKelompok(): Promise<KelompokFilterOption[]> {
    return apiClient.get<KelompokFilterOption[]>("/kelompok-warga");
  },

  getMonitoring(
    filters?: MonitoringWargaFilters,
  ): Promise<MonitoringWargaResponse> {
    return apiClient.get<MonitoringWargaResponse>("/admin/monitoring/warga", {
      params: {
        mingguId: filters?.mingguId,
        kelompokId: filters?.kelompokId,
        angkatan: filters?.angkatan,
        status: filters?.status || undefined,
        search: filters?.search?.trim() || undefined,
      },
    });
  },
};
