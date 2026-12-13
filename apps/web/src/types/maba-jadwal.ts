export interface KelompokOption {
  id: number;
  namaKelompok: string;
  deskripsi: string | null;
}

export interface MabaKetersediaanWarga {
  id: number;
  nama: string;
  nimNrp: string;
  angkatan: number | null;
  noKontak: string | null;
  kelompok: { id: number; namaKelompok: string } | null;
  isFromKelompok: boolean;
  sudahTtdSah: boolean;
}

export interface MabaKetersediaanItem {
  id: number;
  mingguId: number;
  minggu: {
    id: number;
    nomorMinggu: number;
    tanggalMulai: string;
    tanggalSelesai: string;
  };
  kelompok: {
    id: number;
    namaKelompok: string;
    kontakPic: string | null;
    rules: string | null;
    deskripsi: string | null;
    pic: { id: number; nama: string; nimNrp: string; noKontak: string | null } | null;
  };
  catatanKetersediaan: string | null;
  lokasiDefault: string | null;
  gmapsUrlDefault: string | null;
  wargaAvail: MabaKetersediaanWarga[];
  angkatanSummary: Array<{ angkatan: number; count: number }>;
  allWargaMet: boolean;
  hasPendingRequest: boolean;
  hasApprovedMeeting: boolean;
}

export interface MabaKetersediaanResponse {
  minggu: {
    id: number;
    nomorMinggu: number;
    tanggalMulai: string;
    tanggalSelesai: string;
    targetMinWarga: number;
    isActive: boolean;
  } | null;
  items: MabaKetersediaanItem[];
}

export interface MabaKetersediaanQueryParams {
  mingguId?: number;
  angkatan?: number;
  kelompokId?: number;
  search?: string;
  limit?: number;
}

export interface MabaDirectoryItem {
  id: number;
  nama: string;
  nimNrp: string;
  noKontak: string | null;
}
