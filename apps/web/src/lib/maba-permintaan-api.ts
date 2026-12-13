import { apiClient } from "@/lib/api-client";
import type {
  CreateMabaPermintaanPayload,
  ListMabaPermintaanParams,
  MabaPermintaanItem,
} from "@/types/maba-permintaan";

export const mabaPermintaanApi = {
  list(params: ListMabaPermintaanParams = {}) {
    return apiClient.get<MabaPermintaanItem[]>("/maba/permintaan", {
      params: { status: params.status, mingguId: params.mingguId },
    });
  },

  create(payload: CreateMabaPermintaanPayload) {
    return apiClient.post<MabaPermintaanItem & { warnings: string[] }>(
      "/maba/permintaan",
      payload,
    );
  },

  cancel(id: number, payload: { alasan?: string | null } = {}) {
    return apiClient.patch<MabaPermintaanItem>(
      `/maba/permintaan/${id}/cancel`,
      payload,
    );
  },
};
