export interface AturanMitConfig {
  id: number;
  warnMaxMabaPerForum: number;
  warnMaxMabaPerWargaMinggu: number;
  warnJamSelesaiMaks: string;
  updatedAt: string;
}

export interface UpdateAturanMitPayload {
  warnMaxMabaPerForum?: number;
  warnMaxMabaPerWargaMinggu?: number;
  warnJamSelesaiMaks?: string;
}

export interface ThresholdAngkatanItem {
  id: number;
  angkatan: number;
  targetMinWarga: number;
  jumlahWargaTerdaftar: number;
  createdAt: string;
  updatedAt: string;
}

export interface ThresholdAngkatanListResponse {
  totalTargetWarga: number;
  items: ThresholdAngkatanItem[];
}

export interface CreateThresholdAngkatanPayload {
  angkatan: number;
  targetMinWarga: number;
}

export interface UpdateThresholdAngkatanPayload {
  angkatan?: number;
  targetMinWarga?: number;
}
