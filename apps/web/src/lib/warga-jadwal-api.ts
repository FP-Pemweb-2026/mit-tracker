import { apiClient } from "@/lib/api-client";
import type {
  KetersediaanWargaLuarItem,
  MingguMitItem,
  SaveWargaKetersediaanPayload,
  WargaKetersediaanResponse,
} from "@/types/warga-jadwal";

export const wargaJadwalApi = {
  listMinggu(): Promise<MingguMitItem[]> {
    return apiClient.get<MingguMitItem[]>("/minggu");
  },

  getKetersediaan(mingguId?: number): Promise<WargaKetersediaanResponse> {
    return apiClient.get<WargaKetersediaanResponse>("/warga/ketersediaan", {
      params: mingguId !== undefined ? { mingguId } : undefined,
    });
  },

  saveKetersediaan(
    payload: SaveWargaKetersediaanPayload,
  ): Promise<WargaKetersediaanResponse> {
    return apiClient.put<WargaKetersediaanResponse>(
      "/warga/ketersediaan",
      payload,
    );
  },

  searchDirectory(search: string): Promise<KetersediaanWargaLuarItem[]> {
    return apiClient.get<KetersediaanWargaLuarItem[]>(
      "/warga/ketersediaan/directory",
      {
        params: {
          excludeOwnGroup: true,
          search: search.trim() || undefined,
        },
      },
    );
  },
};
