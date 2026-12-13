export interface ReportingMingguBrief {
  id: number;
  nomorMinggu: number;
  tanggalMulai: string;
  tanggalSelesai: string;
  targetMinWarga: number;
  isActive: boolean;
}

export interface ReportingMabaSummary {
  totalMaba: number;
  memenuhiMingguIni: number;
  belumMemenuhi: number;
  komposisiLengkap: number;
}

export interface ReportingMabaRow {
  mabaId: number;
  nama: string;
  nimNrp: string;
  email: string;
  noKontak: string | null;
  totalTtdSah: number;
  mingguTercapai: number;
  mingguTarget: number;
  memenuhiMinggu: boolean;
  memenuhiKomposisi: boolean;
}

export interface ReportingMabaResponse {
  minggu: ReportingMingguBrief | null;
  summary: ReportingMabaSummary;
  items: ReportingMabaRow[];
}

export interface ReportingMabaFilterParams {
  mingguId?: number;
  memenuhiMinggu?: boolean;
  memenuhiKomposisi?: boolean;
  search?: string;
}

export interface ReportingMabaKomposisiItem {
  kelompokId: number;
  namaKelompok: string;
  tercapai: number;
  target: number;
  kekurangan: number;
  terpenuhi: boolean;
}

export interface ReportingMabaRiwayatItem {
  permintaanId: number;
  mingguId: number;
  nomorMinggu: number;
  warga: {
    id: number;
    nimNrp: string;
    nama: string;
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
    mingguTercapai: number;
    mingguTarget: number;
    memenuhiMinggu: boolean;
    memenuhiKomposisi: boolean;
  };
  komposisi: ReportingMabaKomposisiItem[];
  riwayatSelesai: ReportingMabaRiwayatItem[];
}
