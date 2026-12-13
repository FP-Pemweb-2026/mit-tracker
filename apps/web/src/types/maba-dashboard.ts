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

export interface MabaThresholdItem {
  id: number;
  angkatan: number;
  tercapai: number;
  target: number;
  memenuhi: boolean;
}

export interface MabaDashboardData {
  totalTtdSah: number;
  totalTargetThreshold: number;
  mingguAktif: MabaActiveWeekProgress | null;
  thresholdAngkatan: MabaThresholdItem[];
}

export interface MabaRiwayatWarga {
  id: number;
  nama: string;
  nimNrp: string;
  noKontak: string | null;
  angkatan?: number | null;
  kelompok: {
    id: number;
    namaKelompok: string;
  } | null;
}

export interface MabaRiwayatTtdItem {
  id: number;
  pertemuanId?: number;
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
