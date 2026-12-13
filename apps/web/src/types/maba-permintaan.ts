export type PermintaanStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "CANCELLED"
  | "COMPLETED";

export interface MabaPermintaanWarga {
  id: number;
  nama: string;
  nimNrp: string;
  noKontak: string | null;
  kelompok: {
    id: number;
    namaKelompok: string;
  } | null;
}

export interface MabaPermintaanJadwal {
  id: number;
  tanggal: string; // YYYY-MM-DD
  jamMulai: string;
  jamSelesai: string;
  kuotaMaks: number;
  lokasiDefault: string | null;
  gmapsUrlDefault: string | null;
  catatanSlot: string | null;
  status: "OPEN" | "FULL" | "CLOSED";
}

export interface MabaPermintaanItem {
  id: number;
  jadwalId: number;
  mabaId: number;
  wargaId: number;
  mingguId: number;
  status: PermintaanStatus;
  catatanMaba: string | null;
  alasanTolakAtauBatal: string | null;
  waktuPertemuanFinal: string | null;
  lokasiFinal: string | null;
  gmapsUrlFinal: string | null;
  catatanWarga: string | null;
  ttdDigitalUrl: string | null;
  approvedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  warga: MabaPermintaanWarga;
  jadwal: MabaPermintaanJadwal;
  minggu: {
    id: number;
    nomorMinggu: number;
  };
}

export interface ListMabaPermintaanParams {
  status?: PermintaanStatus;
  mingguId?: number;
}
