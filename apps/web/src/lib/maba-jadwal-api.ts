import { apiClient } from "@/lib/api-client";
import type { MingguMitSummary } from "@/types/maba-dashboard";
import type {
  KelompokOption,
  MabaJadwalQueryParams,
  MabaJadwalSlot,
} from "@/types/maba-jadwal";

export const mabaJadwalApi = {
  listJadwal(params: MabaJadwalQueryParams = {}) {
    const query = new URLSearchParams();

    if (params.mingguId !== undefined) {
      query.set("mingguId", String(params.mingguId));
    }
    if (params.kelompokId !== undefined) {
      query.set("kelompokId", String(params.kelompokId));
    }
    if (params.tanggal) {
      query.set("tanggal", params.tanggal);
    }
    if (params.search && params.search.trim().length > 0) {
      query.set("search", params.search.trim());
    }
    if (params.onlyAvailable) {
      query.set("onlyAvailable", "true");
    }
    if (params.sortBy) {
      query.set("sortBy", params.sortBy);
    }
    if (params.sortOrder) {
      query.set("sortOrder", params.sortOrder);
    }
    if (params.page !== undefined) {
      query.set("page", String(params.page));
    }
    if (params.limit !== undefined) {
      query.set("limit", String(params.limit));
    }

    const qs = query.toString();
    return apiClient.get<MabaJadwalSlot[]>(
      qs ? `/maba/jadwal?${qs}` : "/maba/jadwal",
    );
  },

  listKelompok() {
    return apiClient.get<KelompokOption[]>("/kelompok-warga");
  },

  listMinggu() {
    return apiClient.get<MingguMitSummary[]>("/minggu");
  },
};
