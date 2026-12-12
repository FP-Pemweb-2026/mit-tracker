import { apiClient } from "@/lib/api-client";
import type {
  CreateWargaJadwalPayload,
  MingguMitItem,
  UpdateWargaJadwalPayload,
  WargaJadwalSlot,
} from "@/types/warga-jadwal";

export function fetchMingguList(): Promise<MingguMitItem[]> {
  return apiClient.get<MingguMitItem[]>("/minggu");
}

export function fetchWargaJadwal(mingguId?: number): Promise<WargaJadwalSlot[]> {
  return apiClient.get<WargaJadwalSlot[]>("/warga/jadwal", {
    params: mingguId !== undefined ? { mingguId } : undefined,
  });
}

export function createWargaJadwal(
  payload: CreateWargaJadwalPayload,
): Promise<WargaJadwalSlot> {
  return apiClient.post<WargaJadwalSlot>("/warga/jadwal", payload);
}

export function updateWargaJadwal(
  id: number,
  payload: UpdateWargaJadwalPayload,
): Promise<WargaJadwalSlot> {
  return apiClient.patch<WargaJadwalSlot>(`/warga/jadwal/${id}`, payload);
}

export function toggleWargaJadwalStatus(
  id: number,
  status: "OPEN" | "CLOSED",
): Promise<WargaJadwalSlot> {
  return apiClient.patch<WargaJadwalSlot>(`/warga/jadwal/${id}`, { status });
}

export function deleteWargaJadwal(id: number): Promise<{ id: number }> {
  return apiClient.delete<{ id: number }>(`/warga/jadwal/${id}`);
}
