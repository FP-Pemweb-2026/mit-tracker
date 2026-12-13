import { apiClient } from "@/lib/api-client";
import type {
  UpdateWargaKelompokPayload,
  WargaKelompokDetail,
} from "@/types/warga-kelompok";

export const wargaKelompokApi = {
  getMine() {
    return apiClient.get<WargaKelompokDetail | null>("/kelompok-warga/mine");
  },

  updateMine(payload: UpdateWargaKelompokPayload) {
    return apiClient.patch<WargaKelompokDetail>(
      "/kelompok-warga/mine",
      payload,
    );
  },
};
