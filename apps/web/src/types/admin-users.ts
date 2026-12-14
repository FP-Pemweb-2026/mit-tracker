export type AdminUserRole = "ADMIN" | "WARGA" | "MABA";

export interface AdminUserKelompokRef {
  id: number;
  namaKelompok: string;
}

export interface AdminUserItem {
  id: number;
  nimNrp: string;
  nama: string;
  email: string;
  role: AdminUserRole;
  angkatan: number | null;
  kelompokId: number | null;
  noKontak: string | null;
  createdAt: string;
  kelompok: AdminUserKelompokRef | null;
}

export interface AdminUsersFilterParams {
  role?: AdminUserRole;
  kelompokId?: number;
  angkatan?: number;
  search?: string;
}

export interface CreateAdminUserPayload {
  nimNrp: string;
  nama: string;
  email: string;
  password: string;
  role: AdminUserRole;
  angkatan?: number | null;
  kelompokId?: number | null;
  noKontak?: string | null;
}

export interface UpdateAdminUserPayload {
  nimNrp?: string;
  nama?: string;
  email?: string;
  password?: string;
  role?: AdminUserRole;
  angkatan?: number | null;
  kelompokId?: number | null;
  noKontak?: string | null;
}

export interface CsvImportErrorItem {
  row: number;
  reason: string;
}

export interface CsvImportResult {
  imported: number;
  failed: number;
  errors: CsvImportErrorItem[];
}
