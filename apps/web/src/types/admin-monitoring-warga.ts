export type WargaStatusMinggu = "OPEN" | "FULL" | "NOT_OPENED";

export interface MonitoringMingguInfo {
  id: number;
  nomorMinggu: number;
  tanggalMulai: string;
  tanggalSelesai: string;
  targetMinWarga: number;
  isActive: boolean;
}

export interface MonitoringWargaSummary {
  totalWarga: number;
  sudahBuka: number;
  belumBuka: number;
  totalSelesai: number;
}

export interface MonitoringWargaKelompokRef {
  id: number;
  namaKelompok: string;
}

export interface MonitoringWargaItem {
  wargaId: number;
  nama: string;
  nimNrp: string;
  noKontak: string | null;
  kelompok: MonitoringWargaKelompokRef | null;
  statusMinggu: WargaStatusMinggu;
  totalSlot: number;
  requestMasuk: number;
  totalAcc: number;
  totalSelesai: number;
}

export interface MonitoringWargaResponse {
  minggu: MonitoringMingguInfo | null;
  summary: MonitoringWargaSummary;
  items: MonitoringWargaItem[];
}

export interface MonitoringWargaFilterParams {
  mingguId?: number;
  kelompokId?: number;
  status?: WargaStatusMinggu;
  search?: string;
}

export interface KelompokFilterOption {
  id: number;
  namaKelompok: string;
}
