export interface AdminKelompokMemberBrief {
  id: number;
  nimNrp: string;
  nama: string;
  angkatan: number | null;
  noKontak: string | null;
}

export interface AdminKelompokItem {
  id: number;
  namaKelompok: string;
  deskripsi: string | null;
  picUserId: number | null;
  kontakPic: string | null;
  rules: string | null;
  pic: AdminKelompokMemberBrief | null;
  anggota: AdminKelompokMemberBrief[];
  jumlahWarga: number;
}

export interface CreateAdminKelompokPayload {
  namaKelompok: string;
  deskripsi?: string | null;
  picUserId?: number | null;
  kontakPic?: string | null;
  rules?: string | null;
}

export interface UpdateAdminKelompokPayload {
  namaKelompok?: string;
  deskripsi?: string | null;
  picUserId?: number | null;
  kontakPic?: string | null;
  rules?: string | null;
}

export interface AdminWargaMemberOption {
  id: number;
  nimNrp: string;
  nama: string;
  email: string;
  role: "WARGA" | "ADMIN" | "MABA";
  angkatan: number | null;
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
    angkatan: number | null;
    noKontak: string | null;
  }>;
}
