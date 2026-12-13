import { apiClient } from "@/lib/api-client";
import type {
  AturanMitConfig,
  CreateThresholdAngkatanPayload,
  ThresholdAngkatanItem,
  ThresholdAngkatanListResponse,
  UpdateAturanMitPayload,
  UpdateThresholdAngkatanPayload,
} from "@/types/admin-aturan";

export const adminAturanApi = {
  getAturan(): Promise<AturanMitConfig> {
    return apiClient.get<AturanMitConfig>("/aturan");
  },

  updateAturan(payload: UpdateAturanMitPayload): Promise<AturanMitConfig> {
    return apiClient.patch<AturanMitConfig>("/admin/aturan", payload);
  },

  listThresholds(): Promise<ThresholdAngkatanListResponse> {
    return apiClient.get<ThresholdAngkatanListResponse>("/threshold-angkatan");
  },

  createThreshold(
    payload: CreateThresholdAngkatanPayload,
  ): Promise<ThresholdAngkatanItem> {
    return apiClient.post<ThresholdAngkatanItem>(
      "/admin/threshold-angkatan",
      payload,
    );
  },

  updateThreshold(
    id: number,
    payload: UpdateThresholdAngkatanPayload,
  ): Promise<ThresholdAngkatanItem> {
    return apiClient.patch<ThresholdAngkatanItem>(
      `/admin/threshold-angkatan/${id}`,
      payload,
    );
  },

  deleteThreshold(id: number): Promise<{ id: number }> {
    return apiClient.delete<{ id: number }>(`/admin/threshold-angkatan/${id}`);
  },
};
