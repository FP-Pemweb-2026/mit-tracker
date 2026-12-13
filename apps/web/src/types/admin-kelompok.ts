export interface AdminKelompokItem {
  id: number;
  namaKelompok: string;
  deskripsi: string | null;
  targetMinKomposisi: number;
  jumlahWarga: number;
}

export interface CreateAdminKelompokPayload {
  namaKelompok: string;
  deskripsi?: string | null;
  targetMinKomposisi: number;
}

export interface UpdateAdminKelompokPayload {
  namaKelompok?: string;
  deskripsi?: string | null;
  targetMinKomposisi?: number;
}

export interface AdminWargaMemberOption {
  id: number;
  nimNrp: string;
  nama: string;
  email: string;
  role: "WARGA" | "ADMIN" | "MABA";
  kelompokId: number | null;
  noKontak: string | null;
  kelompok?: {
    id: number;
    namaKelompok: string;
  } | null;
}

export interface SetKelompokMembersResult {
  id: number;
  namaKelompok: string;
  jumlahWarga: number;
  members: Array<{
    id: number;
    nimNrp: string;
    nama: string;
    email: string;
    noKontak: string | null;
  }>;
}
