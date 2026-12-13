export interface WargaKelompokMember {
  id: number;
  nimNrp: string;
  nama: string;
  angkatan: number | null;
  noKontak: string | null;
}

export interface WargaKelompokDetail {
  id: number;
  namaKelompok: string;
  deskripsi: string | null;
  picUserId: number | null;
  kontakPic: string | null;
  rules: string | null;
  pic: WargaKelompokMember | null;
  anggota: WargaKelompokMember[];
  jumlahWarga: number;
}

export interface UpdateWargaKelompokPayload {
  deskripsi?: string | null;
  picUserId?: number | null;
  kontakPic?: string | null;
  rules?: string | null;
}
