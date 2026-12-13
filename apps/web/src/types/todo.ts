export interface TodoKelompokBrief {
  id: number;
  namaKelompok: string;
  kontakPic?: string | null;
  rules?: string | null;
  pic?: {
    id: number;
    nama: string;
    nimNrp: string;
    noKontak: string | null;
  } | null;
}

export interface TodoPesertaWarga {
  id: number;
  nama: string;
  nimNrp: string;
  angkatan: number | null;
  noKontak: string | null;
  kelompok: { id: number; namaKelompok: string } | null;
  isFromKelompok: boolean;
  mingguLoad?: number;
}

export interface TodoPesertaMaba {
  id: number;
  nama: string;
  nimNrp: string;
  noKontak: string | null;
  isPengaju: boolean;
}

export interface TodoTtdItem {
  id: number;
  mabaId: number;
  wargaId: number;
  ttdDigitalUrl: string | null;
  signedAt: string;
}

export interface TodoMinggu {
  id: number;
  nomorMinggu: number;
  tanggalMulai?: string;
  tanggalSelesai?: string;
}

export interface TodoItem {
  id: number;
  ketersediaanId: number;
  mingguId: number;
  diajukanOlehId: number;
  tanggalUsulan: string;
  jamMulaiUsulan: string;
  jamSelesaiUsulan: string;
  lokasiUsulan: string | null;
  catatanMaba: string | null;
  status: "APPROVED" | "COMPLETED" | "PENDING" | "REJECTED" | "CANCELLED";
  alasanTolakAtauBatal: string | null;
  waktuPertemuanFinal: string | null;
  lokasiFinal: string | null;
  gmapsUrlFinal: string | null;
  catatanWarga: string | null;
  approvedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  isOverdue: boolean;
  minggu: TodoMinggu;
  kelompok: TodoKelompokBrief | null;
  ketersediaanInfo: {
    id: number;
    catatanKetersediaan: string | null;
    lokasiDefault: string | null;
    gmapsUrlDefault: string | null;
  } | null;
  pesertaMaba: TodoPesertaMaba[];
  pesertaWarga: TodoPesertaWarga[];
  ttdList: TodoTtdItem[];
  signedMabaIds?: number[];
  pendingMabaIds?: number[];
  signedWargaIds?: number[];
  pendingWargaIds?: number[];
}
