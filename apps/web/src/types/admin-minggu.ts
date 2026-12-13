export interface AdminMingguItem {
  id: number;
  nomorMinggu: number;
  tanggalMulai: string; // YYYY-MM-DD
  tanggalSelesai: string; // YYYY-MM-DD
  targetMinWarga: number;
  isActive: boolean;
}

export interface CreateAdminMingguPayload {
  nomorMinggu: number;
  tanggalMulai: string;
  tanggalSelesai: string;
  targetMinWarga: number;
  isActive: boolean;
}

export interface UpdateAdminMingguPayload {
  nomorMinggu?: number;
  tanggalMulai?: string;
  tanggalSelesai?: string;
  targetMinWarga?: number;
  isActive?: boolean;
}
