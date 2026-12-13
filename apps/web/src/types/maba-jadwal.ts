export type MabaSlotStatus =
  | "AVAILABLE"
  | "FULL"
  | "ALREADY_REQUESTED"
  | "ALREADY_MET";

export type MabaJadwalSortBy = "tanggal" | "kuotaMaks" | "sisaKuota";
export type SortOrder = "asc" | "desc";

export interface KelompokOption {
  id: number;
  namaKelompok: string;
  deskripsi: string | null;
  targetMinKomposisi: number;
  jumlahWarga: number;
}

export interface MabaJadwalWarga {
  id: number;
  nama: string;
  nimNrp: string;
  kelompok: {
    id: number;
    namaKelompok: string;
  } | null;
}

export interface MabaJadwalSlot {
  id: number;
  mingguId: number;
  tanggal: string; // YYYY-MM-DD
  jamMulai: string; // HH:mm
  jamSelesai: string; // HH:mm
  kuotaMaks: number;
  terisi: number;
  sisaKuota: number;
  lokasiDefault: string | null;
  catatanSlot: string | null;
  status: "OPEN" | "FULL" | "CLOSED";
  warga: MabaJadwalWarga;
  mabaStatus: MabaSlotStatus;
}

export interface MabaJadwalQueryParams {
  mingguId?: number;
  kelompokId?: number;
  tanggal?: string;
  search?: string;
  onlyAvailable?: boolean;
  sortBy?: MabaJadwalSortBy;
  sortOrder?: SortOrder;
  page?: number;
  limit?: number;
}
