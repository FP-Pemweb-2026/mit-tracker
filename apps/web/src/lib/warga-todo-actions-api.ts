import { apiClient } from "@/lib/api-client";

export interface CompleteTodoPayload {
  mabaIds?: number[];
  useSavedSignature?: boolean;
  ttdDigitalUrl?: string | null;
  saveAsDefault?: boolean;
}

export interface CompleteTodoResponse {
  id: number;
  signedCount: number;
  savedTtdUrl: string | null;
}

export interface CancelTodoPayload {
  alasan: string;
}

export const wargaTodoActionsApi = {
  complete(
    id: number,
    payload: CompleteTodoPayload = {},
  ): Promise<CompleteTodoResponse> {
    return apiClient.patch<CompleteTodoResponse>(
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
