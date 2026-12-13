import { apiClient } from "@/lib/api-client";
import type {
  ListMabaPermintaanParams,
  MabaPermintaanItem,
} from "@/types/maba-permintaan";

export const mabaPermintaanApi = {
  list(params: ListMabaPermintaanParams = {}) {
    const query = new URLSearchParams();
    if (params.status) {
      query.set("status", params.status);
    }
    if (params.mingguId !== undefined) {
      query.set("mingguId", String(params.mingguId));
    }
    const qs = query.toString();
    return apiClient.get<MabaPermintaanItem[]>(
      qs ? `/maba/permintaan?${qs}` : "/maba/permintaan",
    );
  },

  create(payload: { jadwalId: number; catatanMaba?: string | null }) {
    return apiClient.post<MabaPermintaanItem>("/maba/permintaan", payload);
  },

  cancel(id: number, payload: { alasan?: string | null } = {}) {
    return apiClient.patch<MabaPermintaanItem>(
      `/maba/permintaan/${id}/cancel`,
      payload,
    );
  },
};
