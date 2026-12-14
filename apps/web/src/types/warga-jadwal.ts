export interface MingguMitItem {
  id: number;
  nomorMinggu: number;
  tanggalMulai: string;
  tanggalSelesai: string;
  targetMinWarga: number;
  isActive: boolean;
}

export interface KetersediaanKelompokInfo {
  id: number;
  namaKelompok: string;
  picUserId: number | null;
  kontakPic: string | null;
  rules: string | null;
}

export interface KetersediaanMeta {
  id: number;
  isAvailable: boolean;
  catatanKetersediaan: string | null;
  lokasiDefault: string | null;
  gmapsUrlDefault: string | null;
  updatedBy: {
    id: number;
    nama: string;
    nimNrp: string;
  } | null;
  updatedAt: string;
}

export interface KetersediaanAnggotaItem {
  id: number;
  nama: string;
  nimNrp: string;
  angkatan: number | null;
  noKontak: string | null;
  isPic: boolean;
  selected: boolean;
}

export interface KetersediaanWargaLuarItem {
  id: number;
  nama: string;
  nimNrp: string;
  angkatan: number | null;
  noKontak: string | null;
  kelompok: {
    id: number;
    namaKelompok: string;
  } | null;
}

export interface WargaKetersediaanResponse {
  minggu: MingguMitItem | null;
  kelompok: KetersediaanKelompokInfo | null;
  ketersediaan: KetersediaanMeta | null;
  anggotaKelompok: KetersediaanAnggotaItem[];
  wargaLuar: KetersediaanWargaLuarItem[];
  selectedWargaIds: number[];
}

export interface SaveWargaKetersediaanPayload {
  mingguId: number;
  isAvailable: boolean;
  catatanKetersediaan?: string | null;
  lokasiDefault?: string | null;
  gmapsUrlDefault?: string | null;
  wargaIds: number[];
}
