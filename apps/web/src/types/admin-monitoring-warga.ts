export type WargaStatusMinggu = "OPEN" | "NOT_AVAILABLE" | "NOT_OPENED";

export interface MonitoringMingguInfo {
  id: number;
  nomorMinggu: number;
  tanggalMulai: string;
  tanggalSelesai: string;
  targetMinWarga: number;
  isActive: boolean;
}

export interface KelompokFilterOption {
  id: number;
  namaKelompok: string;
}

export interface MonitoringWargaSummary {
  totalWarga: number;
  sudahBuka: number;
  tidakAvail: number;
  belumBuka: number;
  totalSelesai: number;
  warnMaxMabaPerWargaMinggu: number;
}

export interface MonitoringWargaItem {
  wargaId: number;
  nama: string;
  nimNrp: string;
  angkatan: number | null;
  noKontak: string | null;
  kelompok: {
    id: number;
    namaKelompok: string;
  } | null;
  statusMinggu: WargaStatusMinggu;
  requestMasuk: number;
  totalAcc: number;
  totalSelesai: number;
  warnMaxMabaPerWargaMinggu: number;
  exceedsWeeklyWarning: boolean;
}

export interface MonitoringWargaResponse {
  minggu: MonitoringMingguInfo | null;
  summary: MonitoringWargaSummary;
  items: MonitoringWargaItem[];
}

export interface MonitoringWargaFilters {
  mingguId?: number;
  kelompokId?: number;
  angkatan?: number;
  status?: WargaStatusMinggu | "";
  search?: string;
}
