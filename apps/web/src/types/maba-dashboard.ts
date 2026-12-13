export interface MingguMitSummary {
  id: number;
  nomorMinggu: number;
  tanggalMulai: string;
  tanggalSelesai: string;
  targetMinWarga: number;
  isActive: boolean;
}

export interface MabaActiveWeekProgress {
  id: number;
  nomorMinggu: number;
  tanggalMulai: string;
  tanggalSelesai: string;
  tercapai: number;
  target: number;
  memenuhi: boolean;
}

export interface MabaKomposisiItem {
  kelompokId: number;
  namaKelompok: string;
  tercapai: number;
  target: number;
  memenuhi: boolean;
}

export interface MabaDashboardData {
  totalTtdSah: number;
  mingguAktif: MabaActiveWeekProgress | null;
  komposisi: MabaKomposisiItem[];
}

export interface MabaRiwayatWarga {
  id: number;
  nama: string;
  nimNrp: string;
  noKontak: string | null;
  kelompok: {
    id: number;
    namaKelompok: string;
  } | null;
}

export interface MabaRiwayatTtdItem {
  id: number;
  mingguId: number;
  nomorMinggu: number;
  waktuPertemuanFinal: string | null;
  lokasiFinal: string | null;
  gmapsUrlFinal: string | null;
  completedAt: string | null;
  ttdDigitalUrl: string | null;
  warga: MabaRiwayatWarga;
}

export interface CassetteWeekView {
  id: number;
  nomorMinggu: number;
  tanggalMulai: string;
  tanggalSelesai: string;
  tercapai: number;
  pending: number;
  target: number;
  isActive: boolean;
}

export interface AngkatanThresholdItem {
  code: "IT22" | "IT23" | "IT24";
  tercapai: number;
  target: number;
  memenuhi: boolean;
}
