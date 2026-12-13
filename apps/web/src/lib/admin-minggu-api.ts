import { apiClient } from "@/lib/api-client";
import type {
  AdminMingguItem,
  CreateAdminMingguPayload,
  UpdateAdminMingguPayload,
} from "@/types/admin-minggu";

export const adminMingguApi = {
  list(): Promise<AdminMingguItem[]> {
    return apiClient.get<AdminMingguItem[]>("/minggu");
  },

  create(payload: CreateAdminMingguPayload): Promise<AdminMingguItem> {
    return apiClient.post<AdminMingguItem>("/admin/minggu", payload);
  },

  update(
    id: number,
    payload: UpdateAdminMingguPayload,
  ): Promise<AdminMingguItem> {
    return apiClient.patch<AdminMingguItem>(`/admin/minggu/${id}`, payload);
  },

  setActive(id: number): Promise<AdminMingguItem> {
    return apiClient.patch<AdminMingguItem>(`/admin/minggu/${id}`, {
      isActive: true,
    });
  },

  remove(id: number): Promise<{ id: number }> {
    return apiClient.delete<{ id: number }>(`/admin/minggu/${id}`);
  },
};
