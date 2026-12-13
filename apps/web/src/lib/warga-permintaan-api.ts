import { apiClient } from "@/lib/api-client";
import type {
  ApprovePermintaanPayload,
  ApprovePermintaanResult,
  PermintaanStatus,
  RejectPermintaanPayload,
  WargaPermintaanItem,
} from "@/types/warga-permintaan";

export function fetchWargaPermintaan(
  status: PermintaanStatus = "PENDING",
): Promise<WargaPermintaanItem[]> {
  return apiClient.get<WargaPermintaanItem[]>("/warga/permintaan", {
    params: { status },
  });
}

export function approveWargaPermintaan(
  id: number,
  payload: ApprovePermintaanPayload,
): Promise<ApprovePermintaanResult> {
  return apiClient.patch<ApprovePermintaanResult>(
    `/warga/permintaan/${id}/approve`,
    payload,
  );
}

export function rejectWargaPermintaan(
  id: number,
  payload: RejectPermintaanPayload,
): Promise<WargaPermintaanItem> {
  return apiClient.patch<WargaPermintaanItem>(
    `/warga/permintaan/${id}/reject`,
    payload,
  );
}
