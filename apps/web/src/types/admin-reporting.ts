export interface ReportingMingguBrief {
  id: number;
  nomorMinggu: number;
  tanggalMulai: string;
  tanggalSelesai: string;
  targetMinWarga: number;
  isActive: boolean;
}

export interface ReportingThresholdBrief {
  angkatan: number;
  targetMinWarga: number;
}

export interface ReportingThresholdProgressItem {
  angkatan: number;
  tercapai: number;
  target: number;
  memenuhi: boolean;
}

export interface ReportingMabaSummary {
  totalMaba: number;
  memenuhiMingguIni: number;
  belumMemenuhi: number;
  thresholdLengkap: number;
  totalTargetThreshold: number;
}

export interface ReportingMabaRow {
  mabaId: number;
  nama: string;
  nimNrp: string;
  email: string;
  noKontak: string | null;
  totalTtdSah: number;
  totalTargetThreshold: number;
  mingguTercapai: number;
  mingguTarget: number;
  memenuhiMinggu: boolean;
  memenuhiThreshold: boolean;
  thresholdProgress: ReportingThresholdProgressItem[];
}

export interface ReportingMabaResponse {
  minggu: ReportingMingguBrief | null;
  thresholds: ReportingThresholdBrief[];
  summary: ReportingMabaSummary;
  items: ReportingMabaRow[];
}

export interface ReportingMabaFilterParams {
  mingguId?: number;
  memenuhiMinggu?: boolean;
  memenuhiThreshold?: boolean;
  search?: string;
}

export interface ReportingMabaThresholdDetailItem {
  angkatan: number;
  tercapai: number;
  target: number;
  kekurangan: number;
  terpenuhi: boolean;
}

export interface ReportingMabaRiwayatItem {
  id: number;
  pertemuanId: number;
  mingguId: number;
  nomorMinggu: number;
  warga: {
    id: number;
    nimNrp: string;
    nama: string;
    angkatan: number | null;
    kelompok: {
      id: number;
      namaKelompok: string;
    } | null;
  };
  waktuPertemuanFinal: string | null;
  lokasiFinal: string | null;
  gmapsUrlFinal: string | null;
  ttdDigitalUrl: string | null;
  completedAt: string | null;
}

export interface ReportingMabaDetailResponse {
  maba: {
    id: number;
    nimNrp: string;
    nama: string;
    email: string;
    noKontak: string | null;
  };
  minggu: ReportingMingguBrief | null;
  ringkasan: {
    totalTtdSah: number;
    totalTargetThreshold: number;
    mingguTercapai: number;
    mingguTarget: number;
    memenuhiMinggu: boolean;
    memenuhiThreshold: boolean;
  };
  thresholdAngkatan: ReportingMabaThresholdDetailItem[];
  riwayatSelesai: ReportingMabaRiwayatItem[];
}
