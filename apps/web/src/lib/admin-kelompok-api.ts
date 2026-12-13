import { apiClient } from "@/lib/api-client";
import type {
  AdminKelompokItem,
  AdminWargaMemberOption,
  CreateAdminKelompokPayload,
  SetKelompokMembersResult,
  UpdateAdminKelompokPayload,
} from "@/types/admin-kelompok";

export const adminKelompokApi = {
  list(): Promise<AdminKelompokItem[]> {
    return apiClient.get<AdminKelompokItem[]>("/kelompok-warga");
  },

  create(payload: CreateAdminKelompokPayload): Promise<AdminKelompokItem> {
    return apiClient.post<AdminKelompokItem>("/admin/kelompok-warga", payload);
  },

  update(
    id: number,
    payload: UpdateAdminKelompokPayload,
  ): Promise<AdminKelompokItem> {
    return apiClient.patch<AdminKelompokItem>(
      `/admin/kelompok-warga/${id}`,
      payload,
    );
  },

  remove(id: number): Promise<{ id: number }> {
    return apiClient.delete<{ id: number }>(`/admin/kelompok-warga/${id}`);
  },

  listWargaUsers(): Promise<AdminWargaMemberOption[]> {
    return apiClient.get<AdminWargaMemberOption[]>("/admin/users", {
      params: { role: "WARGA" },
    });
  },

  setMembers(
    id: number,
    wargaIds: number[],
  ): Promise<SetKelompokMembersResult> {
    return apiClient.patch<SetKelompokMembersResult>(
      `/admin/kelompok-warga/${id}/members`,
      { wargaIds },
    );
  },
};
