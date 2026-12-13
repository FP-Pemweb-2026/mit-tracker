import { apiClient } from "@/lib/api-client";
import type {
  AdminUserItem,
  AdminUserKelompokRef,
  AdminUsersFilterParams,
  CreateAdminUserPayload,
  CsvImportResult,
  UpdateAdminUserPayload,
} from "@/types/admin-users";

export const adminUsersApi = {
  list(params?: AdminUsersFilterParams): Promise<AdminUserItem[]> {
    const trimmedSearch = params?.search?.trim();
    return apiClient.get<AdminUserItem[]>("/admin/users", {
      params: {
        role: params?.role,
        kelompokId: params?.kelompokId,
        angkatan: params?.angkatan,
        search: trimmedSearch ? trimmedSearch : undefined,
      },
    });
  },

  create(payload: CreateAdminUserPayload): Promise<AdminUserItem> {
    return apiClient.post<AdminUserItem>("/admin/users", payload);
  },

  update(id: number, payload: UpdateAdminUserPayload): Promise<AdminUserItem> {
    return apiClient.patch<AdminUserItem>(`/admin/users/${id}`, payload);
  },

  remove(id: number, force = false): Promise<{ id: number }> {
    return apiClient.delete<{ id: number }>(`/admin/users/${id}`, {
      params: force ? { force: true } : undefined,
    });
  },

  importCsv(file: File): Promise<CsvImportResult> {
    const formData = new FormData();
    formData.append("file", file);
    return apiClient.post<CsvImportResult>("/admin/users/import", formData);
  },

  listKelompok(): Promise<AdminUserKelompokRef[]> {
    return apiClient.get<AdminUserKelompokRef[]>("/kelompok-warga");
  },
};
