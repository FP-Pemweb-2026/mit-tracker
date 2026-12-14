import { apiClient } from "@/lib/api-client";
import type { MingguMitSummary } from "@/types/maba-dashboard";
import type {
  KelompokOption,
  MabaDirectoryItem,
  MabaKetersediaanQueryParams,
  MabaKetersediaanResponse,
} from "@/types/maba-jadwal";

export const mabaJadwalApi = {
  listKetersediaan(params: MabaKetersediaanQueryParams = {}) {
    return apiClient.get<MabaKetersediaanResponse>("/maba/ketersediaan", {
      params: {
        mingguId: params.mingguId,
        angkatan: params.angkatan,
        kelompokId: params.kelompokId,
        search: params.search?.trim() || undefined,
        limit: params.limit,
      },
    });
  },

  searchMabaDirectory(search: string) {
    return apiClient.get<MabaDirectoryItem[]>("/maba/ketersediaan/directory", {
      params: { search: search.trim() || undefined },
    });
  },

  listKelompok() {
    return apiClient.get<KelompokOption[]>("/kelompok-warga");
  },

  listMinggu() {
    return apiClient.get<MingguMitSummary[]>("/minggu");
  },

  getAturan() {
    return apiClient.get<{
      warnMaxMabaPerForum: number;
      warnMaxMabaPerWargaMinggu: number;
      warnJamSelesaiMaks: string;
    }>("/aturan");
  },
};
