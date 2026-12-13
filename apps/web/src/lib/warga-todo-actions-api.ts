import { apiClient } from "@/lib/api-client";

export interface CompleteTodoPayload {
  ttdDigitalUrl?: string;
}

export interface CancelTodoPayload {
  alasan: string;
}

export const wargaTodoActionsApi = {
  complete(id: number, payload: CompleteTodoPayload = {}): Promise<unknown> {
    return apiClient.patch<unknown>(
      `/warga/permintaan/${id}/complete`,
      payload,
    );
  },

  cancel(id: number, payload: CancelTodoPayload): Promise<unknown> {
    return apiClient.patch<unknown>(
      `/warga/permintaan/${id}/cancel`,
      payload,
    );
  },

  refetchPermintaan(): Promise<unknown> {
    return apiClient.get<unknown>("/warga/permintaan");
  },
};
