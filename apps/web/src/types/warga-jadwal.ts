export type JadwalStatus = "OPEN" | "FULL" | "CLOSED";

export interface MingguMitItem {
  id: number;
  nomorMinggu: number;
  tanggalMulai: string; // YYYY-MM-DD
  tanggalSelesai: string; // YYYY-MM-DD
  targetMinWarga: number;
  isActive: boolean;
}

export interface WargaJadwalSlot {
  id: number;
  mingguId: number;
  tanggal: string; // YYYY-MM-DD
  jamMulai: string; // HH:MM
  jamSelesai: string; // HH:MM
  kuotaMaks: number;
  terisi: number;
  sisaKuota: number;
  lokasiDefault: string | null;
  gmapsUrlDefault: string | null;
  catatanSlot: string | null;
  status: JadwalStatus;
}

export interface CreateWargaJadwalPayload {
  mingguId: number;
  tanggal: string;
  jamMulai: string;
  jamSelesai: string;
  kuotaMaks: number;
  lokasiDefault?: string | null;
  gmapsUrlDefault?: string | null;
  catatanSlot?: string | null;
}

export interface UpdateWargaJadwalPayload {
  mingguId?: number;
  tanggal?: string;
  jamMulai?: string;
  jamSelesai?: string;
  kuotaMaks?: number;
  lokasiDefault?: string | null;
  gmapsUrlDefault?: string | null;
  catatanSlot?: string | null;
  status?: "OPEN" | "CLOSED";
}
