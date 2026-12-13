import type { JadwalStatus } from "@/types/warga-jadwal";

export type PermintaanStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "CANCELLED"
  | "COMPLETED";

export interface WargaPermintaanMaba {
  id: number;
  nama: string;
  nimNrp: string;
  email?: string;
  noKontak?: string | null;
}

export interface WargaPermintaanJadwal {
  id: number;
  mingguId?: number;
  tanggal: string; // YYYY-MM-DD or ISO string
  jamMulai: string; // HH:MM
  jamSelesai: string; // HH:MM
  kuotaMaks: number;
  terisi?: number;
  sisaKuota?: number;
  lokasiDefault: string | null;
  gmapsUrlDefault: string | null;
  catatanSlot?: string | null;
  status: JadwalStatus;
}

export interface WargaPermintaanMinggu {
  id: number;
  nomorMinggu: number;
  tanggalMulai?: string;
  tanggalSelesai?: string;
}

export interface WargaPermintaanItem {
  id: number;
  jadwalId: number;
  mabaId: number;
  wargaId: number;
  mingguId: number;
  status: PermintaanStatus;
  catatanMaba: string | null;
  kodeGrup?: string | null;
  diajukanOlehId?: number | null;
  diajukanOleh?: WargaPermintaanMaba | null;
  waktuPertemuanFinal?: string | null;
  lokasiFinal?: string | null;
  gmapsUrlFinal?: string | null;
  catatanWarga?: string | null;
  alasanTolakAtauBatal?: string | null;
  ttdDigitalUrl?: string | null;
  approvedAt?: string | null;
  completedAt?: string | null;
  createdAt: string;
  updatedAt?: string;
  maba: WargaPermintaanMaba;
  jadwal: WargaPermintaanJadwal;
  minggu?: WargaPermintaanMinggu;
}

export interface ApprovePermintaanPayload {
  waktuPertemuanFinal: string;
  lokasiFinal: string;
  gmapsUrlFinal?: string | null;
  catatanWarga?: string | null;
}

export interface RejectPermintaanPayload {
  alasan: string;
}
