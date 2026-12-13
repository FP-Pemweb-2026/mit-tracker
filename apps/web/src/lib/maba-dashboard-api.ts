import { apiClient } from "@/lib/api-client";
import type {
  MabaDashboardData,
  MabaRiwayatTtdItem,
  MingguMitSummary,
} from "@/types/maba-dashboard";

export const mabaDashboardApi = {
  getDashboard() {
    return apiClient.get<MabaDashboardData>("/maba/dashboard");
  },

  getRiwayatTtd() {
    return apiClient.get<MabaRiwayatTtdItem[]>("/maba/riwayat-ttd");
  },

  getMingguList() {
    return apiClient.get<MingguMitSummary[]>("/minggu");
  },
};
